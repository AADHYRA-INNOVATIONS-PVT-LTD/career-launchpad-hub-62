import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser, shuffleArray } from "../_shared/supabase.ts";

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
    const { application_id, round } = await req.json();

    if (!application_id || !["mcq", "coding"].includes(round)) {
      return jsonResponse({ error: "Invalid application_id or round" }, 400);
    }

    // Load application + role
    const { data: app, error: appErr } = await serviceClient
      .from("career_applications")
      .select("*, career_roles(*)")
      .eq("id", application_id)
      .eq("user_id", user.id)
      .single();

    if (appErr || !app) {
      return jsonResponse({ error: "Application not found" }, 404);
    }

    if (app.overall_status === "disqualified") {
      return jsonResponse({
        error: "Application has been terminated due to proctoring violation.",
        disqualified: true,
        reason: app.disqualification_reason,
      }, 403);
    }

    const role = app.career_roles;
    if (!role) {
      return jsonResponse({ error: "Career role not found" }, 404);
    }

    if (round === "coding") {
      if (!role.requires_coding) {
        return jsonResponse({ error: "Coding round is not required for this role" }, 400);
      }
      if (!app.mcq_passed) {
        return jsonResponse({ error: "You must pass the MCQ round before starting the Coding round" }, 403);
      }
    }

    // Check existing attempt
    const RETAKE_COOLDOWN_DAYS = 30;
    const RETAKE_COOLDOWN_MS = RETAKE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

    const { data: existingAttempt } = await serviceClient
      .from("career_round_attempts")
      .select("*")
      .eq("application_id", application_id)
      .eq("round", round)
      .maybeSingle();

    if (existingAttempt) {
      if (existingAttempt.status === "disqualified") {
        return jsonResponse({
          error: "Attempt was terminated due to a proctoring violation.",
          disqualified: true,
          reason: existingAttempt.termination_reason,
        }, 403);
      }

      if (existingAttempt.status === "completed") {
        if (existingAttempt.passed === false) {
          const completedAtIso = existingAttempt.completed_at || existingAttempt.started_at;
          const unlockAtMs = new Date(completedAtIso).getTime() + RETAKE_COOLDOWN_MS;
          const nowMs = Date.now();

          if (nowMs < unlockAtMs) {
            const daysRemaining = Math.max(1, Math.ceil((unlockAtMs - nowMs) / (24 * 60 * 60 * 1000)));
            const unlockDate = new Date(unlockAtMs).toISOString().slice(0, 10);
            return jsonResponse({
              error: `You can retake this round after the 30-day cooldown (${daysRemaining} day(s) remaining, unlocks ${unlockDate}).`,
              cooldown: true,
              retry_available_at: new Date(unlockAtMs).toISOString(),
            }, 403);
          }

          // 30-day cooldown elapsed on a failed round: delete old attempt (cascades keys/responses/submissions)
          // and reset that round's summary fields so candidate gets a fresh attempt without "Round already completed".
          const { error: deleteOldErr } = await serviceClient
            .from("career_round_attempts")
            .delete()
            .eq("id", existingAttempt.id);

          if (deleteOldErr) {
            throw new Error(deleteOldErr.message || "Failed resetting previous failed attempt for retake");
          }

          const resetFields =
            round === "mcq"
              ? { mcq_score: null, mcq_max_score: null, mcq_passed: null }
              : { coding_score: null, coding_max_score: null, coding_passed: null };

          await serviceClient
            .from("career_applications")
            .update(resetFields)
            .eq("id", application_id);
        } else {
          return jsonResponse({ error: "Round already completed", completed: true, attempt: existingAttempt }, 409);
        }
      }

      if (existingAttempt.status === "in_progress") {
        const nowMs = Date.now();
        const expiresMs = new Date(existingAttempt.expires_at).getTime();
        if (nowMs < expiresMs) {
          return jsonResponse({
            attempt_id: existingAttempt.id,
            round,
            started_at: existingAttempt.started_at,
            expires_at: existingAttempt.expires_at,
            time_limit_minutes: round === "mcq" ? role.mcq_time_minutes : role.coding_time_minutes,
            warning_count: existingAttempt.warning_count,
            questions: round === "mcq" ? existingAttempt.question_snapshot : undefined,
            problems: round === "coding" ? existingAttempt.question_snapshot : undefined,
          });
        }

        // Expired in_progress attempt: remove old row so fresh attempt starts cleanly
        await serviceClient
          .from("career_round_attempts")
          .delete()
          .eq("id", existingAttempt.id);
      }
    }

    if (round === "mcq") {
      // Load role-specific questions + generic category fallback (career_role_id IS NULL only)
      const { data: bank, error: bankErr } = await serviceClient
        .from("career_mcq_bank")
        .select("id, career_role_id, category, topic, difficulty, question_text, options, points")
        .eq("is_active", true)
        .or(`career_role_id.eq.${role.id},and(career_role_id.is.null,category.eq.${role.category})`);

      if (bankErr || !bank || bank.length === 0) {
        return jsonResponse({ error: "No MCQ questions configured for this role yet" }, 500);
      }

      const roleSpecific = shuffleArray(bank.filter((q) => q.career_role_id === role.id));
      const categoryGeneral = shuffleArray(bank.filter((q) => q.career_role_id === null));
      const desiredCount = Math.min(role.mcq_count || 15, bank.length);

      const seenText = new Set<string>();
      const selected: typeof bank = [];
      const pushUnique = (list: typeof bank) => {
        for (const q of list) {
          if (selected.length >= desiredCount) break;
          const key = String(q.question_text || "").trim().toLowerCase();
          if (!seenText.has(key)) {
            seenText.add(key);
            selected.push(q);
          }
        }
      };

      pushUnique(roleSpecific);
      if (selected.length < desiredCount) {
        pushUnique(categoryGeneral);
      }

      const randomizedOrder = shuffleArray(selected);

      const optionPermutations: Record<string, number[]> = {};
      const sanitizedQuestions = randomizedOrder.map((q) => {
        const opts = Array.isArray(q.options) ? q.options : [];
        const indices = opts.map((_, idx) => idx);
        const perm = shuffleArray(indices);
        optionPermutations[q.id] = perm;
        return {
          id: q.id,
          topic: q.topic,
          difficulty: q.difficulty,
          points: q.points,
          question_text: q.question_text,
          options: perm.map((origIdx) => opts[origIdx]),
        };
      });

      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + (role.mcq_time_minutes || 20) * 60_000);
      const maxScore = sanitizedQuestions.reduce((acc, q) => acc + (q.points || 1), 0);

      const { data: attempt, error: insertErr } = await serviceClient
        .from("career_round_attempts")
        .upsert({
          application_id,
          user_id: user.id,
          round: "mcq",
          assigned_question_ids: sanitizedQuestions.map((q) => q.id),
          question_snapshot: sanitizedQuestions,
          answers_snapshot: {},
          score: 0,
          max_score: maxScore,
          percentage: 0,
          passed: null,
          status: "in_progress",
          termination_reason: null,
          warning_count: 0,
          started_at: startedAt.toISOString(),
          expires_at: expiresAt.toISOString(),
          completed_at: null,
        }, { onConflict: "application_id,round" })
        .select("*")
        .single();

      if (insertErr || !attempt) {
        throw new Error(insertErr?.message || "Failed to initialize MCQ attempt");
      }

      await serviceClient
        .from("career_attempt_keys")
        .upsert({
          attempt_id: attempt.id,
          option_permutations: optionPermutations,
        }, { onConflict: "attempt_id" });

      await serviceClient
        .from("career_applications")
        .update({ overall_status: "mcq_in_progress", current_step: 3 })
        .eq("id", application_id);

      return jsonResponse({
        attempt_id: attempt.id,
        round: "mcq",
        started_at: attempt.started_at,
        expires_at: attempt.expires_at,
        time_limit_minutes: role.mcq_time_minutes || 20,
        warning_count: attempt.warning_count,
        questions: sanitizedQuestions,
      });
    }

    // Coding round
    const { data: problemsPool, error: probErr } = await serviceClient
      .from("career_coding_problems")
      .select("id, slug, title, description, examples, constraints, starter_code, difficulty, time_limit_ms, memory_limit_kb, career_role_id, category")
      .eq("is_active", true);

    if (probErr || !problemsPool || problemsPool.length === 0) {
      return jsonResponse({ error: "No coding problems configured yet" }, 500);
    }

    const matching = problemsPool.filter(
      (p) => p.career_role_id === role.id || p.category === role.category || p.category === "IT",
    );
    const chosen = shuffleArray(matching).slice(0, Math.min(role.coding_count || 2, matching.length));

    if (chosen.length === 0) {
      return jsonResponse({ error: "No matching coding problems configured for this role" }, 500);
    }

    // Fetch ONLY sample test cases for client preview
    const chosenIds = chosen.map((p) => p.id);
    const { data: sampleCases } = await serviceClient
      .from("career_coding_test_cases")
      .select("id, problem_id, stdin, expected_stdout, order_index")
      .in("problem_id", chosenIds)
      .eq("is_sample", true)
      .order("order_index", { ascending: true });

    const sanitizedProblems = chosen.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      examples: p.examples,
      constraints: p.constraints,
      starter_code: p.starter_code,
      difficulty: p.difficulty,
      sampleCases: (sampleCases || [])
        .filter((tc) => tc.problem_id === p.id)
        .map((tc) => ({ id: tc.id, stdin: tc.stdin, expected_stdout: tc.expected_stdout })),
    }));

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + (role.coding_time_minutes || 45) * 60_000);

    const { data: attempt, error: insertErr } = await serviceClient
      .from("career_round_attempts")
      .upsert({
        application_id,
        user_id: user.id,
        round: "coding",
        assigned_question_ids: chosenIds,
        question_snapshot: sanitizedProblems,
        answers_snapshot: {},
        score: 0,
        max_score: chosenIds.length,
        percentage: 0,
        passed: null,
        status: "in_progress",
        termination_reason: null,
        warning_count: 0,
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        completed_at: null,
      }, { onConflict: "application_id,round" })
      .select("*")
      .single();

    if (insertErr || !attempt) {
      throw new Error(insertErr?.message || "Failed to initialize coding attempt");
    }

    await serviceClient
      .from("career_applications")
      .update({ overall_status: "coding_in_progress", current_step: 4 })
      .eq("id", application_id);

    return jsonResponse({
      attempt_id: attempt.id,
      round: "coding",
      started_at: attempt.started_at,
      expires_at: attempt.expires_at,
      time_limit_minutes: role.coding_time_minutes || 45,
      warning_count: attempt.warning_count,
      problems: sanitizedProblems,
    });
  } catch (err) {
    console.error("career-start-round error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : "Failed to start round" }, 500);
  }
});
