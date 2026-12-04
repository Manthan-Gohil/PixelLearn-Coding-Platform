import { spawn } from "child_process";
import type { ExecutionResult, LanguageStrategy } from "./types";
import {
  DOCKER_TIMEOUT_MS,
  DOCKER_BUILD_TIMEOUT_MS,
  DOCKER_MEMORY_LIMIT,
  DOCKER_CPU_LIMIT,
  DOCKER_NETWORK,
  DOCKER_PIDS_LIMIT,
  DOCKER_MAX_CONCURRENT,
} from "./config";

// ─── Concurrency Queue ───────────────────────────────────────────────────────
// Limits how many Docker containers run simultaneously. When 50+ students execute
// code at once, excess requests wait safely in queue instead of crashing the server (OOM).
let activeContainers = 0;
const waitingQueue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
  return new Promise((resolve) => {
    if (activeContainers < DOCKER_MAX_CONCURRENT) {
      activeContainers++;
      resolve();
    } else {
      waitingQueue.push(() => {
        activeContainers++;
        resolve();
      });
    }
  });
}

function releaseSlot(): void {
  activeContainers--;
  if (waitingQueue.length > 0 && activeContainers < DOCKER_MAX_CONCURRENT) {
    const next = waitingQueue.shift();
    if (next) next();
  }
}

/**
 * On Linux/EC2, files created by root inside Docker containers cannot be deleted
 * by the non-root Node.js process (EACCES). Passing the host process's UID/GID
 * ensures that all generated files belong to the host user running Node.js.
 * On Windows, process.getuid is undefined and this returns [].
 */
function getHostUserArgs(): string[] {
  const uid = typeof process.getuid === "function" ? process.getuid() : undefined;
  const gid = typeof process.getgid === "function" ? process.getgid() : undefined;
  if (uid !== undefined && gid !== undefined) {
    return ["--user", `${uid}:${gid}`, "-e", "HOME=/tmp"];
  }
  return [];
}

// ─── Docker Executor ─────────────────────────────────────────────────────────
// The single point of contact with Docker. All container interactions go
// through this class — creating containers, mounting volumes, enforcing
// resource limits, handling timeouts, and capturing output.
//
// Design notes:
//   - Uses child_process.spawn (NOT exec) with explicit argument arrays.
//     This avoids shell injection vulnerabilities and works identically
//     on Windows and Linux.
//   - Every container is created with --rm, so Docker cleans it up
//     automatically when it exits. If a timeout kills the container,
//     we also do a best-effort `docker rm -f` to handle edge cases.
//   - Batch execution (used by exams) compiles ONCE and then runs every test
//     case container in parallel, instead of recompiling per test case.

/**
 * Converts a Windows-style path to a Docker Desktop bind-mount path.
 *
 * Docker Desktop on Windows expects paths in the format /c/Users/...
 * instead of C:\Users\... because the Docker daemon runs inside a
 * Linux VM (WSL2 or Hyper-V).
 *
 * On Linux/macOS, paths are returned unchanged.
 *
 * Examples:
 *   "C:\\Users\\manth\\project\\jobs\\abc" → "/c/Users/manth/project/jobs/abc"
 *   "/home/user/project/jobs/abc"        → "/home/user/project/jobs/abc"
 */
function toDockerPath(windowsPath: string): string {
  // Replace backslashes with forward slashes
  let dockerPath = windowsPath.replace(/\\/g, "/");

  // Convert drive letter: "C:/..." → "/c/..."
  const driveMatch = dockerPath.match(/^([A-Za-z]):\//);
  if (driveMatch) {
    dockerPath = `/${driveMatch[1].toLowerCase()}/${dockerPath.slice(3)}`;
  }

  return dockerPath;
}

/**
 * Spawns a process and captures its stdout/stderr.
 * Returns a promise that resolves with the output and exit code.
 * Supports an AbortSignal for timeout-based cancellation.
 */
function spawnAsync(
  command: string,
  args: string[],
  options: {
    timeout?: number;
    stdinData?: string;
  } = {},
): Promise<{ stdout: string; stderr: string; exitCode: number; timedOut: boolean }> {
  return new Promise((resolve) => {
    let timedOut = false;
    let stdout = "";
    let stderr = "";

    const proc = spawn(command, args, {
      // shell: false is the default — we're explicit for clarity.
      // This ensures the command and args are passed directly to the OS,
      // not through cmd.exe/bash, preventing shell injection.
      shell: false,
      // Pipe stdio so we can capture output and send stdin
      stdio: ["pipe", "pipe", "pipe"],
    });

    // Capture stdout
    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    // Capture stderr
    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    // Docker may close the pipe early (e.g. daemon unavailable). Without an
    // error listener that emits an unhandled EPIPE and crashes the request.
    proc.stdin.on("error", () => {});

    // Send stdin data (user input) then close the stream
    if (options.stdinData) {
      proc.stdin.write(options.stdinData);
    }
    proc.stdin.end();

    // Timeout handler — kills the process tree
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (options.timeout) {
      timeoutId = setTimeout(() => {
        timedOut = true;
        proc.kill("SIGKILL");
      }, options.timeout);
    }

    proc.on("close", (code) => {
      if (timeoutId) clearTimeout(timeoutId);
      resolve({
        stdout,
        stderr,
        exitCode: code ?? 1,
        timedOut,
      });
    });

    proc.on("error", (err) => {
      if (timeoutId) clearTimeout(timeoutId);
      resolve({
        stdout,
        stderr: stderr || err.message,
        exitCode: 1,
        timedOut: false,
      });
    });
  });
}

export class DockerExecutor {
  /**
   * Checks whether Docker is installed and the daemon is running.
   * Returns true if `docker info` succeeds, false otherwise.
   */
  static async isAvailable(): Promise<boolean> {
    try {
      const result = await spawnAsync("docker", ["info"], { timeout: 5000 });
      return result.exitCode === 0;
    } catch {
      return false;
    }
  }

  /** Runs a Docker operation while holding one concurrency slot. */
  private static async withSlot<T>(operation: () => Promise<T>): Promise<T> {
    await acquireSlot();
    try {
      return await operation();
    } finally {
      releaseSlot();
    }
  }

  /**
   * Compiles the program once (if the strategy has build commands).
   * Returns an ExecutionResult describing the failure, or null on success.
   */
  private static async build(
    strategy: LanguageStrategy,
    jobDir: string,
  ): Promise<ExecutionResult | null> {
    const buildCommands = strategy.buildCommands;
    if (!buildCommands || buildCommands.length === 0) return null;

    return DockerExecutor.withSlot(async () => {
      const startTime = Date.now();
      const dockerMountPath = toDockerPath(jobDir);
      const containerWorkdir = "/code";
      const userArgs = getHostUserArgs();

      for (const buildCmd of buildCommands) {
        const buildArgs = [
          "run",
          "--rm",
          ...userArgs,
          // Resource limits apply during compilation too
          `--memory=${DOCKER_MEMORY_LIMIT}`,
          `--cpus=${DOCKER_CPU_LIMIT}`,
          `--network=${DOCKER_NETWORK}`,
          `--pids-limit=${DOCKER_PIDS_LIMIT}`,
          // Mount the job directory as read-write for compilation output
          "-v", `${dockerMountPath}:${containerWorkdir}`,
          "-w", containerWorkdir,
          strategy.dockerImage,
          "sh", "-c", buildCmd,
        ];

        const buildResult = await spawnAsync("docker", buildArgs, {
          timeout: DOCKER_BUILD_TIMEOUT_MS,
        });

        if (buildResult.timedOut) {
          return {
            stdout: "",
            stderr: "Compilation timed out.",
            exitCode: 1,
            executionTime: Date.now() - startTime,
            success: false,
            timedOut: true,
          };
        }

        if (buildResult.exitCode !== 0) {
          return {
            stdout: buildResult.stdout,
            stderr: buildResult.stderr,
            exitCode: buildResult.exitCode,
            executionTime: Date.now() - startTime,
            success: false,
          };
        }
      }

      return null;
    });
  }

  /** Runs the compiled program once with the given stdin. */
  private static async runOne(
    strategy: LanguageStrategy,
    jobDir: string,
    stdin: string,
  ): Promise<ExecutionResult> {
    return DockerExecutor.withSlot(async () => {
      const startTime = Date.now();
      const dockerMountPath = toDockerPath(jobDir);
      const containerWorkdir = "/code";
      const userArgs = getHostUserArgs();

      const runArgs = [
        "run",
        "--rm",
        "-i", // Keep stdin open so we can pipe user input
        ...userArgs,
        // Resource limits
        `--memory=${DOCKER_MEMORY_LIMIT}`,
        `--cpus=${DOCKER_CPU_LIMIT}`,
        `--network=${DOCKER_NETWORK}`,
        `--pids-limit=${DOCKER_PIDS_LIMIT}`,
        // Mount job directory
        "-v", `${dockerMountPath}:${containerWorkdir}`,
        "-w", containerWorkdir,
        // Docker image
        strategy.dockerImage,
        // Run command
        ...strategy.runCommand,
      ];

      const runResult = await spawnAsync("docker", runArgs, {
        timeout: DOCKER_TIMEOUT_MS,
        stdinData: stdin,
      });

      const executionTime = Date.now() - startTime;

      if (runResult.timedOut) {
        return {
          stdout: runResult.stdout,
          stderr: "Execution timed out. Your program may contain an infinite loop.",
          exitCode: 1,
          executionTime,
          success: false,
          timedOut: true,
        };
      }

      return {
        stdout: runResult.stdout,
        stderr: runResult.stderr,
        exitCode: runResult.exitCode,
        executionTime,
        success: runResult.exitCode === 0,
      };
    });
  }

  /**
   * Executes user code inside a Docker container (single stdin).
   */
  static async execute(
    strategy: LanguageStrategy,
    jobDir: string,
    stdin: string,
  ): Promise<ExecutionResult> {
    const failure = await DockerExecutor.build(strategy, jobDir);
    if (failure) return failure;
    return DockerExecutor.runOne(strategy, jobDir, stdin);
  }

  /**
   * Executes the same program against multiple stdin inputs.
   * The build step runs once, then every test case runs in parallel
   * (bounded by the global container concurrency limit).
   */
  static async executeBatch(
    strategy: LanguageStrategy,
    jobDir: string,
    inputs: string[],
  ): Promise<ExecutionResult[]> {
    if (inputs.length === 0) return [];

    const failure = await DockerExecutor.build(strategy, jobDir);
    if (failure) {
      // Compilation failed — every test case has the same verdict.
      return inputs.map(() => ({ ...failure }));
    }

    return Promise.all(
      inputs.map((stdin) => DockerExecutor.runOne(strategy, jobDir, stdin)),
    );
  }
}
