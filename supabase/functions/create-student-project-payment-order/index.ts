import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, createServiceClient } from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header required");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) throw new Error("Unauthorized user session");

    const body = await req.json();
    const projectCode = typeof body.project_code === "string" ? body.project_code.trim().toUpperCase() : "";
    if (!projectCode) throw new Error("Project code is required");

    const admin = createServiceClient();
    const { data: project, error: projectError } = await admin
      .from("hr_student_projects")
      .select("id, project_code, student_user_id, amount_inr, payment_status")
      .eq("project_code", projectCode)
      .maybeSingle();
    if (projectError || !project) throw new Error("Project not found");
    if (project.student_user_id !== userData.user.id) {
      return new Response(JSON.stringify({ error: "Link this project to your student account before paying." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }
    if (project.payment_status !== "awaiting_payment") {
      return new Response(JSON.stringify({ error: "This project is not awaiting payment." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 409,
      });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) throw new Error("Razorpay credentials are not configured");

    const receipt = `STP_${project.project_code}_${Date.now()}`.slice(0, 40);
    const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        amount: Math.round(project.amount_inr * 100),
        currency: "INR",
        receipt,
        notes: { project_code: project.project_code, student_user_id: userData.user.id },
      }),
    });
    const order = await orderResponse.json();
    if (!orderResponse.ok || !order?.id) {
      throw new Error(order?.error?.description || "Razorpay could not create the payment order");
    }

    const { data: saved, error: saveError } = await admin
      .from("hr_student_projects")
      .update({ payment_order_id: order.id, payment_reference: null, payment_paid_at: null })
      .eq("id", project.id)
      .eq("student_user_id", userData.user.id)
      .eq("payment_status", "awaiting_payment")
      .select("id")
      .maybeSingle();
    if (saveError || !saved) throw new Error("Could not link the Razorpay order to this project");

    return new Response(JSON.stringify({ success: true, order, key_id: keyId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Could not create payment order" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
