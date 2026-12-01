import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  activateVerifiedOrder,
  corsHeaders,
  createServiceClient,
  verifyHmacSha256Hex,
} from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: "Authorization header required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized session" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keySecret) {
      throw new Error("Razorpay secret not configured");
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new Error("Missing required payment verification fields");
    }

    const validSig = await verifyHmacSha256Hex(
      keySecret,
      `${razorpay_order_id}|${razorpay_payment_id}`,
      razorpay_signature,
    );

    if (!validSig) {
      throw new Error("Invalid Razorpay payment signature");
    }

    const admin = createServiceClient();

    // Verify the authenticated user owns this payment order
    const { data: paymentRow } = await admin
      .from("course_payments")
      .select("user_id")
      .eq("razorpay_order_id", razorpay_order_id)
      .maybeSingle();

    if (paymentRow && paymentRow.user_id !== userData.user.id) {
      return new Response(JSON.stringify({ success: false, error: "Order ownership mismatch" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    const result = await activateVerifiedOrder(admin, {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Payment verified and enrollment activated",
        internship: result.internship,
        alreadyActivated: result.alreadyActivated,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Verification error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
