import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

// Judge0 CE Language IDs
const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  javascript: 63, // Node.js 12/18
  python: 71,     // Python 3
  java: 62,       // OpenJDK
  cpp: 54,        // GCC C++17
};

function normalizeOutput(val: string | null | undefined): string {
  return (val ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();
}

async function executeWithJudge0(
  language: string,
  sourceCode: string,
  stdin: string,
  timeLimitMs: number,
) {
  const judgeUrl = Deno.env.get("JUDGE0_API_URL") || "https://judge0-ce.p.rapidapi.com";
  const judgeKey = Deno.env.get("JUDGE0_API_KEY");
  const judgeHost = Deno.env.get("JUDGE0_RAPIDAPI_HOST") || "judge0-ce.p.rapidapi.com";

  if (!judgeKey && judgeUrl.includes("rapidapi.com")) {
    throw new Error(
      "SANDBOX_NOT_CONFIGURED: Set JUDGE0_API_KEY (and optional JUDGE0_API_URL) in Supabase Edge Function Secrets to execute code.",
    );
  }

  const languageId = JUDGE0_LANGUAGE_IDS[language];
  if (!languageId) {
    throw new Error(`Unsupported language: ${language}`);
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (judgeKey) {
    if (judgeUrl.includes("rapidapi.com")) {
      headers["X-RapidAPI-Key"] = judgeKey;
      headers["X-RapidAPI-Host"] = judgeHost;
    } else {
      headers["X-Auth-Token"] = judgeKey;
    }
  }

  const res = await fetch(`${judgeUrl.replace(/\/$/, "")}/submissions?base64_encoded=false&wait=true`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      source_code: sourceCode,
      language_id: languageId,
      stdin,
      cpu_time_limit: Math.max(1, Math.min(5, timeLimitMs / 1000)),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sandbox execution error (${res.status}): ${errText}`);
  }

  return await res.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const auth = await requireAuthenticatedUser(req);
    if (auth.error || !auth.user || !auth.serviceClient) {
      return jsonResponse({ error: auth.error }, auth.status);
    }

    const { user, serviceClient } = auth;
    const body = await req.json();
    const {
      attempt_id,
      mode = "sample",
      problem_id,
      language,
      code,
      solutions,
    } = body as {
      attempt_id: string;
      mode: "sample" | "submit";
      problem_id?: string;
      language?: string;
      code?: string;
      solutions?: Record<string, { language: string; code: string }>;
    };

    if (!attempt_id) {
      return jsonResponse({ error: "attempt_id is required" }, 400);
    }

    const { data: attempt, error: attErr } = await serviceClient
      .from("career_round_attempts")
      .select("*")
      .eq("id", attempt_id)
      .eq("user_id", user.id)
      .eq("round", "coding")
      .single();

    if (attErr || !attempt) {
      return jsonResponse({ error: "Coding attempt not found" }, 404);
    }

    if (attempt.status !== "in_progress") {
      return jsonResponse({ error: `Attempt is already ${attempt.status}` }, 409);
    }

    const nowMs = Date.now();
    const expiresMs = new Date(attempt.expires_at).getTime() + 30_000;
    if (nowMs > expiresMs && mode === "sample") {
      return jsonResponse({ error: "Time limit expired. Please submit your solution." }, 403);
    }

    const assignedIds = (attempt.assigned_question_ids || []) as string[];

    const evaluateProblem = async (
      probId: string,
      lang: string,
      srcCode: string,
      includeHidden: boolean,
    ) => {
      if (!assignedIds.includes(probId)) {
        throw new Error("Problem is not part of this attempt");
      }

      const { data: prob } = await serviceClient
        .from("career_coding_problems")
        .select("id, title, time_limit_ms")
        .eq("id", probId)
        .single();

      let casesQuery = serviceClient
        .from("career_coding_test_cases")
        .select("id, stdin, expected_stdout, is_sample, order_index")
        .eq("problem_id", probId)
        .order("order_index", { ascending: true });

      if (!includeHidden) {
        casesQuery = casesQuery.eq("is_sample", true);
      }

      const { data: testCases } = await casesQuery;
      const cases = testCases || [];
      if (cases.length === 0) {
        throw new Error("No test cases configured for problem");
      }

      const caseResults = [];
      let passedCount = 0;
      let maxTimeMs = 0;
      let maxMemKb = 0;

      for (let i = 0; i < cases.length; i++) {
        const tc = cases[i];
        const exec = await executeWithJudge0(
          lang,
          srcCode,
          tc.stdin,
          prob?.time_limit_ms || 2000,
        );

        const actual = normalizeOutput(exec.stdout);
        const expected = normalizeOutput(tc.expected_stdout);
        const statusDesc = exec.status?.description || "Unknown";
        const isAccepted = exec.status?.id === 3 && actual === expected;

        if (isAccepted) passedCount++;
        const timeMs = exec.time ? Math.round(Number(exec.time) * 1000) : 0;
        const memKb = exec.memory ? Number(exec.memory) : 0;
        if (timeMs > maxTimeMs) maxTimeMs = timeMs;
        if (memKb > maxMemKb) maxMemKb = memKb;

        caseResults.push({
          caseNumber: i + 1,
          isSample: tc.is_sample,
          passed: isAccepted,
          status: statusDesc,
          input: tc.is_sample ? tc.stdin : "[Hidden Test Case]",
          expected: tc.is_sample ? expected : "[Hidden]",
          actual: tc.is_sample ? actual : (isAccepted ? "Matched" : "Mismatch"),
          stderr: exec.stderr || "",
          compileOutput: exec.compile_output || "",
          timeMs,
          memoryKb: memKb,
        });
      }

      const passedAll = passedCount === cases.length;

      await serviceClient.from("career_coding_submissions").insert({
        attempt_id,
        application_id: attempt.application_id,
        user_id: user.id,
        problem_id: probId,
        language: lang,
        source_code: srcCode,
        submission_mode: includeHidden ? "submit" : "sample",
        passed_cases: passedCount,
        total_cases: cases.length,
        passed: passedAll,
        execution_time_ms: maxTimeMs,
        memory_kb: maxMemKb,
        test_results: caseResults,
      });

      return {
        problemId: probId,
        title: prob?.title || "Problem",
        passedCases: passedCount,
        totalCases: cases.length,
        passed: passedAll,
        executionTimeMs: maxTimeMs,
        memoryKb: maxMemKb,
        results: caseResults,
      };
    };

    if (mode === "sample") {
      if (!problem_id || !language || typeof code !== "string") {
        return jsonResponse({ error: "problem_id, language, and code are required" }, 400);
      }

      const evaluation = await evaluateProblem(problem_id, language, code, false);
      return jsonResponse({ mode: "sample", ...evaluation });
    }

    // Final Submit All problems
    const submittedMap = solutions || {};
    const problemSummaries = [];
    let totalPassedCases = 0;
    let totalAllCases = 0;
    let problemsFullyPassed = 0;

    for (const probId of assignedIds) {
      const entry = submittedMap[probId] || { language: "python", code: "" };
      if (!entry.code.trim()) {
        problemSummaries.push({
          problemId: probId,
          passedCases: 0,
          totalCases: 1,
          passed: false,
          results: [],
        });
        totalAllCases += 1;
        continue;
      }

      const evalRes = await evaluateProblem(probId, entry.language, entry.code, true);
      totalPassedCases += evalRes.passedCases;
      totalAllCases += evalRes.totalCases;
      if (evalRes.passed) problemsFullyPassed += 1;
      problemSummaries.push(evalRes);
    }

    const percentage = totalAllCases > 0 ? Number(((totalPassedCases / totalAllCases) * 100).toFixed(2)) : 0;
    const passed = percentage >= 50;

    await serviceClient
      .from("career_round_attempts")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        score: totalPassedCases,
        max_score: totalAllCases,
        percentage,
        passed,
        answers_snapshot: submittedMap,
      })
      .eq("id", attempt_id);

    const nextStep = passed ? 5 : 4;
    const nextStatus = passed ? "hr_pending" : "coding_failed";

    await serviceClient
      .from("career_applications")
      .update({
        coding_score: totalPassedCases,
        coding_max_score: totalAllCases,
        coding_passed: passed,
        current_step: nextStep,
        overall_status: nextStatus,
      })
      .eq("id", attempt.application_id);

    const { data: app } = await serviceClient
      .from("career_applications")
      .select("career_roles(title, slug)")
      .eq("id", attempt.application_id)
      .single();

    const roleInfo = app?.career_roles as unknown as { title?: string; slug?: string } | null;

    await serviceClient.from("notifications").insert({
      user_id: user.id,
      type: passed ? "career_coding_passed" : "career_coding_failed",
      title: passed ? "Coding Round Passed!" : "Coding Round Completed",
      body: passed
        ? `You passed ${totalPassedCases}/${totalAllCases} test cases (${percentage}%) for ${roleInfo?.title || "your role"}. Step 5 (HR Interview Scheduling) is now unlocked.`
        : `You passed ${totalPassedCases}/${totalAllCases} test cases (${percentage}%). Minimum 50% required to proceed.`,
      link: roleInfo?.slug ? `/career/apply/${roleInfo.slug}` : "/dashboard/interview",
    });

    return jsonResponse({
      mode: "submit",
      score: totalPassedCases,
      maxScore: totalAllCases,
      problemsFullyPassed,
      totalProblems: assignedIds.length,
      percentage,
      passed,
      nextStep,
      overallStatus: nextStatus,
      problems: problemSummaries,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Code execution failed";
    const status = msg.startsWith("SANDBOX_NOT_CONFIGURED") ? 503 : 500;
    console.error("career-run-code error:", err);
    return jsonResponse({ error: msg }, status);
  }
});
