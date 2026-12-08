import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { jsonResponse } from "../_shared/cors.ts";
import { requireAuthenticatedUser } from "../_shared/supabase.ts";
import { corsHeaders, createServiceClient, logAudit } from "../_shared/activation.ts";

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
      program_code,
      plan_code,
      course_id,
      college,
      city,
      project_code,
      payment_stage,
      duration_months,
    } = body as {
      amount?: number;
      currency?: string;
      receipt?: string;
      purpose?: string;
      application_id?: string;
      program_code?: "hr" | "software";
      plan_code?: string;
      course_id?: string;
      college?: string;
      city?: string;
      project_code?: string;
      payment_stage?: "full" | "advance" | "balance";
      duration_months?: number;
    };

    const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim();
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim();
    if (!keyId || !keySecret) {
      return jsonResponse({
        error: "Razorpay credentials not configured on Supabase Edge Function environment",
        code: "RAZORPAY_NOT_CONFIGURED",
      }, 503);
    }

    // -------------------------------------------------------------------------
    // Branch 1: Career Evaluation Fee Flow (Step 6)
    // -------------------------------------------------------------------------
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

      if (
        app.current_step < 5 ||
        !["hr_scheduled", "hr_completed", "payment_pending", "hr_pending"].includes(app.overall_status)
      ) {
        return jsonResponse({
          error: "Complete previous assessment and HR interview scheduling steps before paying the evaluation fee.",
        }, 403);
      }

      const authoritativeAmount = app.fee_amount_inr;
      const amountInPaise = Math.round(authoritativeAmount * 100);
      if (amountInPaise < 100) {
        return jsonResponse({ error: "Minimum amount must be at least 1 INR (100 paise)" }, 400);
      }

      const authHeader = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency,
          receipt: String(app.application_code || receipt).slice(0, 40),
          notes: {
            purpose: "career_fee",
            application_id: app.id,
            user_id: auth.user.id,
          },
        }),
      });

      const rawBody = await rzpRes.text();
      let order: any = null;
      try {
        order = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        order = null;
      }

      if (!rzpRes.ok || !order?.id) {
        const statusCode = rzpRes.status >= 400 && rzpRes.status < 500 ? rzpRes.status : 500;
        const errDesc = order?.error?.description || order?.message || rawBody || "Failed to create Razorpay order";
        return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, statusCode);
      }

      const { error: payInsertErr } = await auth.serviceClient
        .from("career_fee_payments")
        .insert({
          application_id: app.id,
          user_id: auth.user.id,
          amount_inr: authoritativeAmount,
          currency,
          razorpay_order_id: order.id,
          status: "created",
        });

      if (payInsertErr) {
        return jsonResponse({ error: `Failed to record payment order: ${payInsertErr.message}` }, 500);
      }

      const { error: appUpdateErr } = await auth.serviceClient
        .from("career_applications")
        .update({ payment_status: "order_created", overall_status: "payment_pending" })
        .eq("id", app.id);

      if (appUpdateErr) {
        return jsonResponse({ error: `Failed to update application payment status: ${appUpdateErr.message}` }, 500);
      }

      return jsonResponse({ ...order, order, key_id: keyId }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 2: Project Portal Payment Flow (STP / CLP / CMP)
    // -------------------------------------------------------------------------
    if (project_code) {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user) {
        return jsonResponse({ error: auth.error || "Unauthorized user session" }, auth.status);
      }

      const user = auth.user;
      const admin = createServiceClient();
      const normalizedCode = project_code.trim().toUpperCase();
      const stage = payment_stage;
      if (!stage || !["full", "advance", "balance"].includes(stage)) {
        return jsonResponse({ error: "Choose a valid project payment stage" }, 400);
      }

      const { data: project, error: projectError } = await admin
        .from("hr_student_projects")
        .select("id, project_code, project_category, student_user_id, project_portal_user_id, project_portal_account_id, amount_inr, advance_amount_inr, balance_amount_inr, payment_status")
        .eq("project_code", normalizedCode)
        .maybeSingle();

      if (projectError || !project) {
        return jsonResponse({ error: "Project code was not found" }, 404);
      }

      const expectedLoginPrefix = project.project_category === "college_student"
        ? "STP-"
        : project.project_category === "individual_client"
          ? "CLP-"
          : project.project_category === "company"
            ? "CMP-"
            : "";
      const isCorrectPortalAccount = Boolean(
        expectedLoginPrefix &&
        project.project_portal_account_id?.toUpperCase().startsWith(expectedLoginPrefix),
      );
      const isLinkedProjectUser =
        (project.project_portal_user_id === user.id && isCorrectPortalAccount) ||
        (project.project_category === "college_student" && project.student_user_id === user.id);

      if (!isLinkedProjectUser) {
        return jsonResponse({
          error: `This project must be linked to its ${expectedLoginPrefix || "matching"} project login ID before payment.`,
        }, 403);
      }

      let resolvedAmountInr = 0;
      if (stage === "full") {
        if (project.project_category !== "college_student" || project.payment_status !== "awaiting_payment") {
          return jsonResponse({ error: "This project is not ready for full payment." }, 409);
        }
        resolvedAmountInr = Number(project.amount_inr);
      } else if (stage === "advance") {
        if (!["individual_client", "company"].includes(project.project_category) || project.payment_status !== "awaiting_advance") {
          return jsonResponse({ error: "This project is not ready for its advance payment." }, 409);
        }
        resolvedAmountInr = Number(project.advance_amount_inr);
      } else {
        if (!["individual_client", "company"].includes(project.project_category) || !["advance_paid", "awaiting_balance"].includes(project.payment_status)) {
          return jsonResponse({ error: "Verify the advance payment before paying the balance." }, 409);
        }
        resolvedAmountInr = Number(project.balance_amount_inr);
      }

      if (resolvedAmountInr < 2) {
        return jsonResponse({
          error: stage === "full"
            ? "Razorpay project payments must be at least ₹2."
            : "Set the client or company total fee to at least ₹4 so each 50% payment is at least ₹2.",
        }, 400);
      }

      const amountInPaise = Math.round(resolvedAmountInr * 100);
      const orderReceipt = `PRJ_${stage.toUpperCase()}_${Date.now()}`.slice(0, 40);
      const authHeader = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: orderReceipt,
          notes: {
            user_id: user.id,
            program_type: "project",
            project_code: String(project.project_code),
            payment_stage: String(stage),
          },
        }),
      });

      const rawBody = await rzpRes.text();
      let order: any = null;
      try {
        order = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        order = null;
      }

      if (!rzpRes.ok || !order?.id) {
        const statusCode = rzpRes.status >= 400 && rzpRes.status < 500 ? rzpRes.status : 500;
        const errDesc = order?.error?.description || order?.message || rawBody || "Failed to create Razorpay order";
        return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, statusCode);
      }

      const projectOrderPatch: Record<string, unknown> = {
        payment_order_id: order.id,
        payment_order_stage: stage,
        payment_reference: null,
        payment_paid_at: null,
      };
      if (stage === "advance") projectOrderPatch.advance_order_id = order.id;
      if (stage === "balance") projectOrderPatch.balance_order_id = order.id;

      const { data: savedProjectOrder, error: projectOrderError } = await admin
        .from("hr_student_projects")
        .update(projectOrderPatch)
        .eq("id", project.id)
        .or(`project_portal_user_id.eq.${user.id},student_user_id.eq.${user.id}`)
        .select("id")
        .maybeSingle();

      if (projectOrderError || !savedProjectOrder) {
        throw projectOrderError || new Error("Could not save Razorpay order");
      }

      const mode = keyId.startsWith("rzp_test_") ? "test" : "live";
      await logAudit(admin, {
        actorId: user.id,
        action: "razorpay_order_created",
        entityType: "payment_order",
        entityId: order.id,
        newData: {
          amount_inr: resolvedAmountInr,
          program_type: "project",
          project_code: project.project_code,
          payment_stage: stage,
          mode,
        },
      });

      return jsonResponse({
        ...order,
        order,
        key_id: keyId,
        mode,
        plan: { title: `${project.project_code} ${stage} payment`, amount_inr: resolvedAmountInr, program_type: "course" },
      }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 3: Internship / Course Enrollment Order Flow
    // -------------------------------------------------------------------------
    if (program_code || plan_code || course_id) {
      const auth = await requireAuthenticatedUser(req);
      if (auth.error || !auth.user) {
        return jsonResponse({ error: auth.error || "Unauthorized user session" }, auth.status);
      }

      const user = auth.user;
      const admin = createServiceClient();

      let resolvedAmountInr = 0;
      let resolvedPlanId: string | null = null;
      let resolvedCourseId: string | null = null;
      let resolvedProgramType: "hr" | "software" | "course" = "course";
      let planTitle = "Program Enrollment";
      let selectedDurationMonths: number | null = null;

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
          return jsonResponse({ error: "Selected internship plan not found or inactive" }, 404);
        }

        const prog = Array.isArray(plan.program) ? plan.program[0] : plan.program;
        resolvedAmountInr = plan.fee_inr;
        resolvedPlanId = plan.id;
        resolvedCourseId = prog?.course_id ?? null;
        resolvedProgramType = (prog?.code as "hr" | "software") || "software";
        planTitle = plan.name;

        if (resolvedProgramType === "hr") {
          const requestedMonths = Number(duration_months ?? 1);
          if (!Number.isInteger(requestedMonths) || requestedMonths < 1 || requestedMonths > 6) {
            return jsonResponse({ error: "HR internship duration must be between 1 and 6 months" }, 400);
          }
          selectedDurationMonths = requestedMonths;
        }

        const { data: existingIntern } = await admin
          .from("internships")
          .select("id, status, intern_code")
          .eq("user_id", user.id)
          .eq("program_type", resolvedProgramType)
          .in("status", ["active", "completed"])
          .maybeSingle();

        if (existingIntern) {
          return jsonResponse({
            error: `You are already enrolled in the ${resolvedProgramType.toUpperCase()} Internship (${existingIntern.intern_code || "active"}).`,
            code: "DUPLICATE_ENROLLMENT",
          }, 409);
        }
      } else if (course_id) {
        const { data: course, error: courseErr } = await admin
          .from("courses")
          .select("id, title, price, is_active")
          .eq("id", course_id)
          .eq("is_active", true)
          .maybeSingle();

        if (courseErr || !course) {
          return jsonResponse({ error: "Course not found or inactive" }, 404);
        }
        resolvedAmountInr = course.price;
        resolvedCourseId = course.id;
        planTitle = course.title;
      }

      if (resolvedAmountInr < 1) {
        return jsonResponse({ error: "Invalid server price configuration" }, 400);
      }

      let enrollmentId: string | null = null;
      if (resolvedCourseId) {
        const { data: existingEnrollment } = await admin
          .from("enrollments")
          .select("id, status")
          .eq("user_id", user.id)
          .eq("course_id", resolvedCourseId)
          .maybeSingle();

        if (existingEnrollment?.status === "active" || existingEnrollment?.status === "completed") {
          return jsonResponse({
            error: "Duplicate enrollment blocked: enrollment is already active",
            code: "DUPLICATE_ENROLLMENT",
          }, 409);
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
      const orderReceipt = `ADH_${resolvedProgramType.toUpperCase()}_${Date.now()}`.slice(0, 40);

      const authHeader = btoa(`${keyId}:${keySecret}`);
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: orderReceipt,
          notes: {
            user_id: user.id,
            program_type: resolvedProgramType,
            plan_id: resolvedPlanId ?? "",
            enrollment_id: enrollmentId ?? "",
            duration_months: selectedDurationMonths ? String(selectedDurationMonths) : "",
          },
        }),
      });

      const rawBody = await rzpRes.text();
      let order: any = null;
      try {
        order = rawBody ? JSON.parse(rawBody) : null;
      } catch {
        order = null;
      }

      if (!rzpRes.ok || !order?.id) {
        const statusCode = rzpRes.status >= 400 && rzpRes.status < 500 ? rzpRes.status : 500;
        const errDesc = order?.error?.description || order?.message || rawBody || "Failed to create Razorpay order";
        return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, statusCode);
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
          idempotency_key: orderReceipt,
          selected_duration_months: selectedDurationMonths,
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
        newData: {
          amount_inr: resolvedAmountInr,
          program_type: resolvedProgramType,
          mode: keyId.startsWith("rzp_test_") ? "test" : "live",
        },
      });

      return jsonResponse({
        ...order,
        order,
        key_id: keyId,
        mode: keyId.startsWith("rzp_test_") ? "test" : "live",
        plan: { title: planTitle, amount_inr: resolvedAmountInr, program_type: resolvedProgramType },
      }, 200);
    }

    // -------------------------------------------------------------------------
    // Branch 4: Backward-compatible generic PaymentModal order creation
    // -------------------------------------------------------------------------
    const genericAmount = Number(clientAmount || 0);
    const amountInPaise = Math.round(genericAmount * 100);
    if (amountInPaise < 100) {
      return jsonResponse({ error: "program_code, plan_code, course_id, or valid amount (>= 1 INR) is required" }, 400);
    }

    const authHeader = btoa(`${keyId}:${keySecret}`);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency,
        receipt: String(receipt || "receipt_1").slice(0, 40),
      }),
    });

    const rawBody = await rzpRes.text();
    let order: any = null;
    try {
      order = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      order = null;
    }

    if (!rzpRes.ok || !order?.id) {
      const statusCode = rzpRes.status >= 400 && rzpRes.status < 500 ? rzpRes.status : 500;
      const errDesc = order?.error?.description || order?.message || rawBody || "Failed to create Razorpay order";
      return jsonResponse({ error: `Razorpay order error: ${errDesc}` }, statusCode);
    }

    return jsonResponse({ ...order, order, key_id: keyId }, 200);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Order creation error" }, 400);
  }
});
