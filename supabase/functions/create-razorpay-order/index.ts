import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, createServiceClient, logAudit } from "../_shared/activation.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authorization header required" }), {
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
      return new Response(JSON.stringify({ error: "Unauthorized user session" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    const user = userData.user;

    const body = await req.json();
    const { program_code, plan_code, course_id, amount, college, city } = body as {
      program_code?: "hr" | "software";
      plan_code?: string;
      course_id?: string;
      amount?: number;
      college?: string;
      city?: string;
    };

    const admin = createServiceClient();

    let resolvedAmountInr = 0;
    let resolvedPlanId: string | null = null;
    let resolvedCourseId: string | null = null;
    let resolvedProgramType: "hr" | "software" | "course" = "course";
    let planTitle = "Program Enrollment";

    // Authoritative server-side price lookup (never trust client-sent amounts)
    if (program_code || plan_code) {
      let planQuery = admin
        .from("internship_plans")
        .select("id, plan_code, name, fee_inr, duration_days, program:internship_programs!inner(id, code, course_id, name)")
        .eq("is_active", true);

      if (plan_code) {
        planQuery = planQuery.eq("plan_code", plan_code);
      } else if (program_code) {
        planQuery = planQuery.eq("program.code", program_code);
      }

      const { data: plan, error: planErr } = await planQuery.maybeSingle();
      if (planErr || !plan) {
        return new Response(JSON.stringify({ error: "Selected internship plan not found or inactive" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        });
      }

      const prog = Array.isArray(plan.program) ? plan.program[0] : plan.program;
      resolvedAmountInr = plan.fee_inr;
      resolvedPlanId = plan.id;
      resolvedCourseId = prog?.course_id ?? null;
      resolvedProgramType = (prog?.code as "hr" | "software") || "software";
      planTitle = plan.name;

      // Duplicate active enrollment / internship guard
      const { data: existingIntern } = await admin
        .from("internships")
        .select("id, status, intern_code")
        .eq("user_id", user.id)
        .eq("program_type", resolvedProgramType)
        .in("status", ["active", "completed"])
        .maybeSingle();

      if (existingIntern) {
        return new Response(
          JSON.stringify({
            error: `You are already enrolled in the ${resolvedProgramType.toUpperCase()} Internship (${existingIntern.intern_code || "active"}).`,
            code: "DUPLICATE_ENROLLMENT",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 409 },
        );
      }
    } else if (course_id) {
      const { data: course, error: courseErr } = await admin
        .from("courses")
        .select("id, title, price, is_active")
        .eq("id", course_id)
        .eq("is_active", true)
        .maybeSingle();

      if (courseErr || !course) {
        return new Response(JSON.stringify({ error: "Course not found or inactive" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        });
      }
      resolvedAmountInr = course.price;
      resolvedCourseId = course.id;
      planTitle = course.title;
    } else if (typeof amount === "number" && amount >= 1) {
      // Backward compatibility for PaymentModal (interview fees, live projects)
      resolvedAmountInr = Math.round(amount);
      planTitle = "Evaluation / Service Payment";
    } else {
      return new Response(JSON.stringify({ error: "program_code, plan_code, course_id, or valid amount is required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    if (resolvedAmountInr < 1) {
      return new Response(JSON.stringify({ error: "Invalid server price configuration" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) {
      return new Response(
        JSON.stringify({
          error: "Razorpay credentials not configured on Supabase Edge Function environment",
          code: "RAZORPAY_NOT_CONFIGURED",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 503 },
      );
    }

    // Create or reuse pending enrollment
    let enrollmentId: string | null = null;
    if (resolvedCourseId) {
      const { data: existingEnrollment } = await admin
        .from("enrollments")
        .select("id, status")
        .eq("user_id", user.id)
        .eq("course_id", resolvedCourseId)
        .maybeSingle();

      if (existingEnrollment?.status === "active" || existingEnrollment?.status === "completed") {
        return new Response(
          JSON.stringify({ error: "Duplicate enrollment blocked: enrollment is already active", code: "DUPLICATE_ENROLLMENT" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 409 },
        );
      }

      if (existingEnrollment) {
        enrollmentId = existingEnrollment.id;
        await admin
          .from("enrollments")
          .update({ plan_id: resolvedPlanId, program_type: resolvedProgramType })
          .eq("id", existingEnrollment.id);
      } else {
        const { data: createdEnroll, error: enrollErr } = await admin
          .from("enrollments")
          .insert({
            user_id: user.id,
            course_id: resolvedCourseId,
            plan_id: resolvedPlanId,
            program_type: resolvedProgramType,
            status: "pending",
          })
          .select("id")
          .single();
        if (enrollErr) throw enrollErr;
        enrollmentId = createdEnroll.id;
      }
    }

    if (college || city) {
      await admin
        .from("profiles")
        .update({ updated_at: new Date().toISOString() })
        .eq("user_id", user.id);
    }

    const amountInPaise = Math.round(resolvedAmountInr * 100);
    const receipt = `ADH_${resolvedProgramType.toUpperCase()}_${Date.now()}`.slice(0, 40);

    const auth = btoa(`${keyId}:${keySecret}`);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt,
        notes: {
          user_id: user.id,
          program_type: resolvedProgramType,
          plan_id: resolvedPlanId ?? "",
          enrollment_id: enrollmentId ?? "",
        },
      }),
    });

    const order = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(
        JSON.stringify({ error: order?.error?.description || "Failed to create Razorpay order" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: rzpRes.status === 401 ? 401 : 500 },
      );
    }

    if (enrollmentId) {
      const { error: payInsertErr } = await admin.from("course_payments").insert({
        user_id: user.id,
        enrollment_id: enrollmentId,
        plan_id: resolvedPlanId,
        program_type: resolvedProgramType,
        amount: resolvedAmountInr,
        currency: "INR",
        razorpay_order_id: order.id,
        status: "pending",
        idempotency_key: receipt,
      });
      if (payInsertErr) {
        throw new Error(`Could not record payment order: ${payInsertErr.message}`);
      }
    }

    await logAudit(admin, {
      actorId: user.id,
      action: "razorpay_order_created",
      entityType: "payment_order",
      entityId: order.id,
      newData: { amount_inr: resolvedAmountInr, program_type: resolvedProgramType, mode: keyId.startsWith("rzp_test_") ? "test" : "live" },
    });

    return new Response(
      JSON.stringify({
        order,
        key_id: keyId,
        mode: keyId.startsWith("rzp_test_") ? "test" : "live",
        plan: { title: planTitle, amount_inr: resolvedAmountInr, program_type: resolvedProgramType },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Order creation error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
