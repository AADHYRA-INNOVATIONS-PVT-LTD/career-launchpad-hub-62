import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

interface AnswerPayload {
  selectedIndex?: number | null;
  timeSpent?: number;
  flagged?: boolean;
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
    const { attempt_id, answers = {} } = (await req.json()) as {
      attempt_id: string;
      answers: Record<string, AnswerPayload>;
    };

    if (!attempt_id) {
      return jsonResponse({ error: "attempt_id is required" }, 400);
    }

    const { data: attempt, error: attErr } = await serviceClient
      .from("career_round_attempts")
      .select("*")
      .eq("id", attempt_id)
      .eq("user_id", user.id)
      .eq("round", "mcq")
      .single();

    if (attErr || !attempt) {
      return jsonResponse({ error: "MCQ attempt not found" }, 404);
    }

    if (attempt.status !== "in_progress") {
      return jsonResponse({
        error: `Attempt is already ${attempt.status}`,
        status: attempt.status,
      }, 409);
    }

    // Enforce server-side timer with a 30-second network submission grace buffer
    const nowMs = Date.now();
    const expiresMs = new Date(attempt.expires_at).getTime() + 30_000;
    const timedOut = nowMs > expiresMs;

    const { data: keyRow } = await serviceClient
      .from("career_attempt_keys")
      .select("option_permutations")
      .eq("attempt_id", attempt_id)
      .single();

    const permutations = (keyRow?.option_permutations || {}) as Record<string, number[]>;
    const questionIds = (attempt.assigned_question_ids || []) as string[];

    const { data: bankQuestions, error: bankErr } = await serviceClient
      .from("career_mcq_bank")
      .select("id, options, correct_option_index, points")
      .in("id", questionIds);

    if (bankErr || !bankQuestions) {
      throw new Error("Failed to load MCQ answer key");
    }

    const bankMap = new Map(bankQuestions.map((q) => [q.id, q]));

    let earnedScore = 0;
    let maxScore = 0;
    let correctCount = 0;

    const responseRows = questionIds.map((qId) => {
      const bankQ = bankMap.get(qId);
      const ans = answers[qId] || {};
      const displayedIdx = typeof ans.selectedIndex === "number" ? ans.selectedIndex : null;
      const perm = permutations[qId] || [0, 1, 2, 3];
      const canonicalIdx =
        displayedIdx !== null && displayedIdx >= 0 && displayedIdx < perm.length
          ? perm[displayedIdx]
          : null;

      const pts = bankQ?.points || 1;
      maxScore += pts;

      const isCorrect = canonicalIdx !== null && bankQ ? canonicalIdx === bankQ.correct_option_index : false;
      const pointsAwarded = isCorrect ? pts : 0;
      if (isCorrect) {
        earnedScore += pts;
        correctCount += 1;
      }

      const opts = Array.isArray(bankQ?.options) ? bankQ.options : [];
      const selectedText = canonicalIdx !== null ? String(opts[canonicalIdx] ?? "") : null;

      return {
        attempt_id,
        application_id: attempt.application_id,
        user_id: user.id,
        question_id: qId,
        selected_option_index: canonicalIdx,
        selected_option_text: selectedText,
        is_correct: isCorrect,
        points_awarded: pointsAwarded,
        time_spent_seconds: Math.max(0, Math.min(3600, Math.round(ans.timeSpent || 0))),
        flagged: Boolean(ans.flagged),
      };
    });

    const percentage = maxScore > 0 ? Number(((earnedScore / maxScore) * 100).toFixed(2)) : 0;
    const passed = percentage >= 60;

    // Persist per-question responses
    const { error: respErr } = await serviceClient
      .from("career_mcq_responses")
      .upsert(responseRows, { onConflict: "attempt_id,question_id" });

    if (respErr) {
      console.error("Failed saving MCQ responses:", respErr);
    }

    await serviceClient
      .from("career_round_attempts")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        score: earnedScore,
        max_score: maxScore,
        percentage,
        passed,
        answers_snapshot: answers,
        termination_reason: timedOut ? "timer_expired" : null,
      })
      .eq("id", attempt_id);

    // Load role to decide next step (Coding for IT/Data Science, HR for Non-IT)
    const { data: app } = await serviceClient
      .from("career_applications")
      .select("id, career_roles(requires_coding, title, slug)")
      .eq("id", attempt.application_id)
      .single();

    const roleInfo = app?.career_roles as unknown as {
      requires_coding: boolean;
      title: string;
      slug: string;
    } | null;

    const requiresCoding = Boolean(roleInfo?.requires_coding);
    const nextStep = passed ? (requiresCoding ? 4 : 5) : 3;
    const nextStatus = passed
      ? (requiresCoding ? "mcq_passed" : "hr_pending")
      : "mcq_failed";

    await serviceClient
      .from("career_applications")
      .update({
        mcq_score: earnedScore,
        mcq_max_score: maxScore,
        mcq_passed: passed,
        current_step: nextStep,
        overall_status: nextStatus,
      })
      .eq("id", attempt.application_id);

    await serviceClient.from("notifications").insert({
      user_id: user.id,
      type: passed ? "career_mcq_passed" : "career_mcq_failed",
      title: passed ? "MCQ Round Passed!" : "MCQ Round Completed",
      body: passed
        ? `You scored ${earnedScore}/${maxScore} (${percentage}%) for ${roleInfo?.title || "your role"}. Proceed to ${requiresCoding ? "Step 4: Coding Round" : "Step 5: HR Interview"}.`
        : `You scored ${earnedScore}/${maxScore} (${percentage}%). Minimum 60% is required to advance.`,
      link: roleInfo?.slug ? `/career/apply/${roleInfo.slug}` : "/dashboard/interview",
    });

    return jsonResponse({
      score: earnedScore,
      maxScore,
      correctCount,
      totalQuestions: questionIds.length,
      percentage,
      passed,
      requiresCoding,
      nextStep,
      overallStatus: nextStatus,
      timedOut,
    });
  } catch (err) {
    console.error("career-submit-mcq error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : "Failed to submit MCQ" }, 500);
  }
});
