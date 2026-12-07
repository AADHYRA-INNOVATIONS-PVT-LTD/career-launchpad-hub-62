import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  countTask4Progress,
  createStudentProject,
  fetchHrStudentProjects,
  isValidProjectPrice,
  recordStudentProjectPayment,
} from "@/lib/studentProjectsStore";
import type { HrStudentProject, StudentProjectPrice } from "@/types/internship";

const { mockRows, resetMockRows } = vi.hoisted(() => {
  const rows: HrStudentProject[] = [];
  return {
    mockRows: rows,
    resetMockRows: () => {
      rows.length = 0;
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "use local sequence" } }),
    from: () => ({
      select: () => ({
        order: () => Promise.resolve({ data: [...mockRows], error: null }),
        eq: (_col: string, val: string) => ({
          maybeSingle: () =>
            Promise.resolve({
              data: mockRows.find((r) => r.project_code === val) ?? null,
              error: null,
            }),
        }),
      }),
      insert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: () => {
            const now = new Date().toISOString();
            const created: HrStudentProject = {
              id: `prj-mock-${mockRows.length + 1}`,
              project_code: String(payload.project_code),
              internship_id: (payload.internship_id as string | null) ?? null,
              hr_intern_id: (payload.hr_intern_id as string | null) ?? null,
              hr_reference_id: (payload.hr_reference_id as string | null) ?? null,
              hr_intern_name: (payload.hr_intern_name as string | null) ?? null,
              hr_contact_email: (payload.hr_contact_email as string | null) ?? null,
              project_category: (payload.project_category as HrStudentProject["project_category"]) ?? "college_student",
              project_portal_account_id: (payload.project_portal_account_id as string | null) ?? null,
              project_portal_user_id: (payload.project_portal_user_id as string | null) ?? null,
              contact_name: (payload.contact_name as string | null) ?? null,
              contact_email: (payload.contact_email as string | null) ?? null,
              mobile: (payload.mobile as string | null) ?? null,
              address: (payload.address as string | null) ?? null,
              requirements: (payload.requirements as string | null) ?? null,
              student_name: String(payload.student_name ?? ""),
              college: String(payload.college ?? ""),
              year: String(payload.year ?? ""),
              project_title: String(payload.project_title ?? ""),
              project_description: String(payload.project_description ?? ""),
              duration_days: Number(payload.duration_days ?? 3),
              student_user_id: (payload.student_user_id as string | null) ?? null,
              amount_inr: Number(payload.amount_inr ?? 0),
              advance_amount_inr: Number(payload.advance_amount_inr ?? 0),
              balance_amount_inr: Number(payload.balance_amount_inr ?? 0),
              payment_status: (payload.payment_status as HrStudentProject["payment_status"]) ?? "awaiting_payment",
              advance_payment_id: null,
              advance_proof_url: null,
              advance_proof_name: null,
              advance_paid_at: null,
              balance_payment_id: null,
              balance_proof_url: null,
              balance_proof_name: null,
              balance_paid_at: null,
              payment_proof_url: null,
              payment_proof_name: null,
              payment_order_stage: null,
              payment_reference: null,
              payment_submitted_at: null,
              payment_rejected_stage: null,
              payment_rejection_note: null,
              payment_verified_at: null,
              payment_verified_by: null,
              assigned_software_intern_ref: null,
              work_status: "not_started",
              created_at: now,
              updated_at: now,
            };
            mockRows.unshift(created);
            return Promise.resolve({ data: created, error: null });
          },
        }),
      }),
      update: (patch: Partial<HrStudentProject>) => ({
        eq: (_col: string, val: string) => {
          const idx = mockRows.findIndex((r) => r.project_code === val);
          if (idx >= 0) {
            mockRows[idx] = { ...mockRows[idx], ...patch };
          }
          return Promise.resolve({ error: null });
        },
      }),
    }),
  },
}));

describe("HR Task 4 Student Projects & 50%/50% Payments", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockRows();
  });

  it("allows only valid college student price categories", async () => {
    expect(isValidProjectPrice(4000)).toBe(true);
    expect(isValidProjectPrice(6000)).toBe(true);
    expect(isValidProjectPrice(9000)).toBe(true);
    expect(isValidProjectPrice(5000)).toBe(false);

    await expect(
      createStudentProject({
        studentName: "Test Student",
        college: "Test College",
        year: "Final Year",
        projectTitle: "Invalid Price Project",
        projectDescription: "Test",
        amountInr: 5000 as unknown as StudentProjectPrice,
      }),
    ).rejects.toThrow(/4,000|6,000|9,000/);
  });

  it("tracks 50% advance + 50% balance payments and unlocks Task 4 after 5 paid projects", async () => {
    const clientProject = await createStudentProject({
      internshipId: "intern-hr-1",
      hrInternId: "hr-user-1",
      hrReferenceId: "ADH-HR-2026-1001",
      hrInternName: "Srinivasan.V",
      projectCategory: "individual_client",
      studentName: "Client Alpha",
      college: "Client Co",
      year: "2026",
      projectTitle: "Split Payment Portal",
      projectDescription: "Client project with 50% advance + 50% balance",
      amountInr: 4000,
    });

    expect(clientProject.advance_amount_inr).toBe(2000);
    expect(clientProject.balance_amount_inr).toBe(2000);
    expect(clientProject.payment_status).toBe("awaiting_advance");

    const afterAdvance = await recordStudentProjectPayment({
      projectCode: clientProject.project_code,
      stage: "advance",
      paymentId: `pay_adv_${clientProject.project_code}`,
      proofName: "advance-receipt.png",
    });
    expect(afterAdvance.payment_status).toBe("advance_paid");

    const afterBalance = await recordStudentProjectPayment({
      projectCode: clientProject.project_code,
      stage: "balance",
      paymentId: `pay_bal_${clientProject.project_code}`,
      proofName: "balance-receipt.png",
    });
    expect(afterBalance.payment_status).toBe("fully_paid");

    const prices: StudentProjectPrice[] = [4000, 6000, 9000, 4000, 6000];
    const codes: string[] = [];

    for (let i = 0; i < prices.length; i += 1) {
      const created = await createStudentProject({
        internshipId: "intern-hr-1",
        hrInternId: "hr-user-1",
        hrReferenceId: "ADH-HR-2026-1001",
        hrInternName: "Srinivasan.V",
        studentName: `Student ${i + 1}`,
        college: "Anna University",
        year: "Final Year",
        projectTitle: `AI Project ${i + 1}`,
        projectDescription: "End-to-end full stack project",
        amountInr: prices[i],
      });

      expect(created.payment_status).toBe("awaiting_payment");
      codes.push(created.project_code);
    }

    for (const code of codes) {
      const paid = await recordStudentProjectPayment({
        projectCode: code,
        stage: "balance",
        paymentId: `pay_full_${code}`,
        proofName: "full-receipt.png",
      });
      expect(paid.payment_status).toBe("fully_paid");
    }

    const stored = await fetchHrStudentProjects({
      internshipId: "intern-hr-1",
      hrInternId: "hr-user-1",
    });
    const progress = countTask4Progress(stored);
    expect(progress.totalCount).toBe(5);
    expect(progress.advancePaidCount).toBe(5);
    expect(progress.fullyPaidCount).toBe(5);
    expect(progress.isCompleted).toBe(true);
  });
});
