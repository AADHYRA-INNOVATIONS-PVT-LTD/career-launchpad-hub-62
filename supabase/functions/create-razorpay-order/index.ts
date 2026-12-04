import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      amount: clientAmount,
      currency = "INR",
      receipt = "receipt_1",
      purpose,
      application_id,
    } = body as {
      amount?: number;
      currency?: string;
      receipt?: string;
      purpose?: string;
      application_id?: string;
    };

    let authoritativeAmount = Number(clientAmount || 0);
    let orderReceipt = receipt;
    let orderNotes: Record<string, string> = {};
    let careerUserContext: { userId: string; appId: string; serviceClient: any } | null = null;

    // Server-verified career evaluation fee flow (Step 6)
    if (purpose === "career_fee") {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user || !auth.serviceClient) {
        return jsonResponse({ error: auth.error }, auth.status);
      }

      if (!application_id) {
        return jsonResponse({ error: "application_id is required for career_fee" }, 400);
      }

      const { data: app, error: appErr } = await auth.serviceClient
        .from("career_applications")
        .select("id, application_code, user_id, fee_amount_inr, overall_status, payment_status, current_step")
        .eq("id", application_id)
        .eq("user_id", auth.user.id)
        .single();

      if (appErr || !app) {
        return jsonResponse({ error: "Career application not found" }, 404);
      }

      if (app.overall_status === "disqualified") {
        return jsonResponse({ error: "Disqualified applications cannot pay evaluation fee" }, 403);
      }

      if (app.payment_status === "paid" || app.overall_status === "paid") {
        return jsonResponse({ error: "Evaluation fee is already paid for this application" }, 409);
      }

      if (app.current_step < 5 || !["hr_scheduled", "hr_completed", "payment_pending", "hr_pending"].includes(app.overall_status)) {
        return jsonResponse({
          error: "Complete previous assessment and HR interview scheduling steps before paying the evaluation fee.",
        }, 403);
      }

      authoritativeAmount = app.fee_amount_inr;
      orderReceipt = app.application_code;
      orderNotes = {
        purpose: "career_fee",
        application_id: app.id,
        user_id: auth.user.id,
      };
      careerUserContext = {
        userId: auth.user.id,
        appId: app.id,
        serviceClient: auth.serviceClient,
      };
    }

    const amountInPaise = Math.round(authoritativeAmount * 100);
    if (amountInPaise < 100) {
      return jsonResponse({ error: "Minimum amount must be at least 1 INR (100 paise)" }, 400);
    }

    const key_id = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
    const key_secret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();

    if (!key_id || !key_secret) {
      return jsonResponse({ error: "Razorpay credentials not configured" }, 500);
    }

    const authHeader = btoa(`${key_id}:${key_secret}`);
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency,
        receipt: String(orderReceipt || "receipt_1").slice(0, 40),
        notes: orderNotes,
      }),
    });

    const rawBody = await response.text();
    let order: any = null;
    try {
      order = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      order = null;
    }

    if (!response.ok || !order?.id) {
      const statusCode = response.status >= 400 && response.status < 500 ? response.status : 500;
      const errDesc = order?.error?.description || order?.message || rawBody || "Failed to create Razorpay order";
      return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, statusCode);
    }

    if (careerUserContext) {
      const { error: payInsertErr } = await careerUserContext.serviceClient
        .from("career_fee_payments")
        .insert({
          application_id: careerUserContext.appId,
          user_id: careerUserContext.userId,
          amount_inr: authoritativeAmount,
          currency,
          razorpay_order_id: order.id,
          status: "created",
        });

      if (payInsertErr) {
        return jsonResponse({ error: `Failed to record payment order: ${payInsertErr.message}` }, 500);
      }

      const { error: appUpdateErr } = await careerUserContext.serviceClient
        .from("career_applications")
        .update({ payment_status: "order_created", overall_status: "payment_pending" })
        .eq("id", careerUserContext.appId);

      if (appUpdateErr) {
        return jsonResponse({ error: `Failed to update application payment status: ${appUpdateErr.message}` }, 500);
      }
    }

    return jsonResponse({ ...order, key_id }, 200);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Order creation failed" }, 400);
  }
});
