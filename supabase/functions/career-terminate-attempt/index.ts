import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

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
    const {
      attempt_id,
      event_type,
      action = "terminate",
      warning_number = 0,
      details = {},
    } = await req.json();

    if (!attempt_id || !event_type) {
      return jsonResponse({ error: "attempt_id and event_type are required" }, 400);
    }

    const { data: attempt, error: attErr } = await serviceClient
      .from("career_round_attempts")
      .select("id, application_id, user_id, round, status, warning_count")
      .eq("id", attempt_id)
      .eq("user_id", user.id)
      .single();

    if (attErr || !attempt) {
      return jsonResponse({ error: "Attempt not found" }, 404);
    }

    // Log proctoring event even if just a warning
    await serviceClient.from("career_proctoring_events").insert({
      attempt_id: attempt.id,
      application_id: attempt.application_id,
      user_id: user.id,
      event_type,
      action_taken: action === "warning" ? "warning" : "terminated",
      warning_number,
      details,
    });

    if (action === "warning") {
      await serviceClient
        .from("career_round_attempts")
        .update({ warning_count: Math.max(attempt.warning_count + 1, warning_number) })
        .eq("id", attempt.id);

      return jsonResponse({ recorded: true, terminated: false });
    }

    // Idempotent termination if already finalized
    if (attempt.status === "completed") {
      return jsonResponse({ recorded: true, terminated: false, alreadyCompleted: true });
    }

    const nowIso = new Date().toISOString();

    await serviceClient
      .from("career_round_attempts")
      .update({
        status: "disqualified",
        passed: false,
        termination_reason: event_type,
        warning_count: Math.max(attempt.warning_count, warning_number),
        completed_at: nowIso,
      })
      .eq("id", attempt.id);

    const appUpdate: Record<string, unknown> = {
      overall_status: "disqualified",
      disqualification_reason: event_type,
      disqualified_stage: attempt.round,
      disqualified_at: nowIso,
    };
    if (attempt.round === "mcq") {
      appUpdate.mcq_passed = false;
    } else if (attempt.round === "coding") {
      appUpdate.coding_passed = false;
    }

    await serviceClient
      .from("career_applications")
      .update(appUpdate)
      .eq("id", attempt.application_id);

    await serviceClient.from("notifications").insert({
      user_id: user.id,
      type: "career_disqualified",
      title: "Assessment Terminated",
      body: `Your ${attempt.round.toUpperCase()} round was terminated due to: ${String(event_type).replace(/_/g, " ")}.`,
      link: "/dashboard/interview",
    });

    return jsonResponse({ recorded: true, terminated: true, reason: event_type });
  } catch (err) {
    console.error("career-terminate-attempt error:", err);
    return jsonResponse({ error: err instanceof Error ? err.message : "Failed to log proctoring event" }, 500);
  }
});
