import { NextRequest, NextResponse } from "next/server";
import { requireAuth, authError } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Runner } from "@/lib/runner";
import { composeSubmissionCode, parseJudgeConfig } from "@/lib/exams/judge";

// POST /api/exams/[examId]/submit — submit code for a problem (runs against ALL test cases)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ examId: string }> }
) {
  try {
    const user = await requireAuth();
    const { examId } = await params;
    const body = await request.json();
    const { problemId, code, language } = body;

    if (!problemId || !code || !language) {
      return NextResponse.json(
        { error: "problemId, code, and language are required" },
        { status: 400 }
      );
    }

    // Verify active attempt
    const attempt = await prisma.examAttempt.findUnique({
      where: { examId_userId: { examId, userId: user.id } },
    });

    if (!attempt || attempt.completedAt) {
      return NextResponse.json(
        { error: "No active exam attempt" },
        { status: 403 }
      );
    }

    // Check deadline
    if (new Date() > attempt.deadline) {
      return NextResponse.json(
        { error: "Exam time has expired" },
        { status: 403 }
      );
    }

    // Get problem and ALL test cases
    const problem = await prisma.examProblem.findUnique({
      where: { id: problemId },
      include: { testCases: true },
    });

    if (!problem || problem.examId !== examId) {
      return NextResponse.json({ error: "Problem not found" }, { status: 404 });
    }

    if (problem.supportedLangs.length > 0 && !problem.supportedLangs.includes(language)) {
      return NextResponse.json(
        { error: `Language "${language}" is not supported for this problem` },
        { status: 400 }
      );
    }

    // Function-mode problems get a hidden harness around the candidate's code.
    const judgeConfig = parseJudgeConfig(problem.judgeConfig);
    const sourceCode = composeSubmissionCode(code, language, judgeConfig);

    // Compile once, then run all test cases in parallel.
    const testResults = await Runner.executeBatch(
      language,
      sourceCode,
      problem.testCases.map((tc) => tc.input),
    );

    let passedTests = 0;
    const totalTests = problem.testCases.length;
    let finalVerdict = "Accepted";
    let lastOutput = "";
    let lastError = "";

    problem.testCases.forEach((tc, index) => {
      const result = testResults[index];
      const actualOutput = (result.stdout || "").trim();
      const expectedOutput = tc.output.trim();

      let verdict = "Accepted";
      if (!result.success) {
        if (result.timedOut) {
          verdict = "Time Limit Exceeded";
        } else if (result.stderr?.toLowerCase().includes("error")) {
          verdict = "Compilation Error";
        } else {
          verdict = "Runtime Error";
        }
      } else if (actualOutput !== expectedOutput) {
        verdict = "Wrong Answer";
      }

      if (verdict === "Accepted") {
        passedTests++;
      } else if (finalVerdict === "Accepted") {
        // Report the first failing verdict (hidden later failures still counted).
        finalVerdict = verdict;
        lastOutput = actualOutput;
        lastError = result.stderr || "";
      }
    });

    if (passedTests === totalTests) {
      finalVerdict = "Accepted";
    }

    const score = finalVerdict === "Accepted" ? problem.points : 0;

    // Upsert submission (keep best score per problem)
    const existingSubmission = await prisma.examSubmission.findFirst({
      where: {
        attemptId: attempt.id,
        problemId,
      },
      orderBy: { score: "desc" },
    });

    const submission = await prisma.examSubmission.create({
      data: {
        attemptId: attempt.id,
        problemId,
        userId: user.id,
        code,
        language,
        verdict: finalVerdict,
        passedTests,
        totalTests,
        score,
        output: lastOutput || null,
        error: lastError || null,
      },
    });

    // Update total score on attempt (sum of best scores per problem)
    const allSubmissions = await prisma.examSubmission.findMany({
      where: { attemptId: attempt.id },
      orderBy: { score: "desc" },
    });

    // Get best score per problem
    const bestScores: Record<string, number> = {};
    for (const s of allSubmissions) {
      if (!bestScores[s.problemId] || s.score > bestScores[s.problemId]) {
        bestScores[s.problemId] = s.score;
      }
    }

    const totalScore = Object.values(bestScores).reduce((sum, s) => sum + s, 0);

    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: { totalScore },
    });

    return NextResponse.json({
      submission: {
        id: submission.id,
        verdict: finalVerdict,
        passedTests,
        totalTests,
        score,
        output: lastOutput,
        error: lastError,
      },
      totalScore,
      previousBest: existingSubmission?.score || 0,
    });
  } catch (err) {
    const { status, message } = authError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
