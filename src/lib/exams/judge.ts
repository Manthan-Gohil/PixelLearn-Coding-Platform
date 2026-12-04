// ─── Exam Judge Configuration ────────────────────────────────────────────────
// Some exam problems are authored LeetCode-style: the candidate writes only a
// function/class method, and the platform runs it through a hidden harness that
// reads stdin, calls the function, and prints the answer.
//
// A problem opts into this via ExamProblem.judgeConfig:
//   {
//     "mode": "function",
//     "functionName": "twoSum",
//     "templates": { "cpp": "class Solution { ... }", "c": "...", ... },
//     "prefixes":  { "cpp": "#include <bits/stdc++.h>\nusing namespace std;\n" },
//     "suffixes":  { "cpp": "int main() { ... }" }
//   }
//
// `templates` is what the candidate sees in the editor. `prefixes` and
// `suffixes` are never shown; they are prepended/appended before execution.

export type JudgeLanguage = "cpp" | "c" | "java" | "python" | "javascript";

export interface JudgeConfig {
  mode: "stdin" | "function";
  functionName?: string;
  templates?: Record<string, string>;
  prefixes?: Record<string, string>;
  suffixes?: Record<string, string>;
}

function asStringMap(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * Safely converts the Prisma Json value into a typed JudgeConfig.
 * Returns null when the problem runs as a plain stdin program.
 */
export function parseJudgeConfig(value: unknown): JudgeConfig | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const raw = value as Record<string, unknown>;
  if (raw.mode !== "function" && raw.mode !== "stdin") return null;
  if (raw.mode === "stdin") return null;

  return {
    mode: "function",
    functionName: typeof raw.functionName === "string" ? raw.functionName : undefined,
    templates: asStringMap(raw.templates),
    prefixes: asStringMap(raw.prefixes),
    suffixes: asStringMap(raw.suffixes),
  };
}

/** Starter code the candidate should see for a given language. */
export function getProblemTemplate(
  config: JudgeConfig | null,
  language: string,
  fallback = "",
): string {
  if (config?.mode === "function") {
    const template = config.templates?.[language];
    if (typeof template === "string" && template.length > 0) return template;
  }
  return fallback;
}

/**
 * Builds the full program sent to the runner. For stdin-mode problems the
 * candidate's code is used as-is. For function-mode problems the hidden
 * prefix/suffix harness is added around the candidate's code.
 */
export function composeSubmissionCode(
  code: string,
  language: string,
  config: JudgeConfig | null,
): string {
  if (!config || config.mode !== "function") return code;

  const prefix = config.prefixes?.[language];
  const suffix = config.suffixes?.[language];
  if (!prefix && !suffix) return code;

  const head = prefix ? (prefix.endsWith("\n") ? prefix : `${prefix}\n`) : "";
  const tail = suffix ? `\n${suffix}` : "";

  return `${head}${code}${tail}`;
}

/** True when the problem has a function-mode harness for this language. */
export function isFunctionMode(config: JudgeConfig | null, language: string): boolean {
  if (!config || config.mode !== "function") return false;
  return Boolean(config.suffixes?.[language] || config.prefixes?.[language]);
}
