import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminProjectDashboard from "@/pages/admin/AdminProjectDashboard";
import { PROJECT_ACCOUNTS_UPDATED_EVENT } from "@/lib/projectAccountsStore";

const selectAccountsMock = vi.fn();
const selectProjectsMock = vi.fn();

vi.mock("@/lib/internshipDb", () => ({
  untypedSupabase: {
    from: (table: string) => {
      if (table === "project_portal_accounts") {
        return {
          select: () => ({
            order: () => selectAccountsMock(),
          }),
        };
      }
      if (table === "hr_student_projects") {
        return {
          select: () => ({
            order: () => selectProjectsMock(),
          }),
        };
      }
      return {
        select: () => ({
          order: () => Promise.resolve({ data: [], error: null }),
        }),
      };
    },
    storage: {
      from: () => ({
        createSignedUrl: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    },
  },
}));

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe("AdminProjectDashboard regression tests", () => {
  beforeEach(() => {
    window.localStorage.clear();
    selectAccountsMock.mockReset();
    selectProjectsMock.mockReset();
  });

  it("loads accounts once without triggering an infinite refresh loop", async () => {
    const accountsUpdatedSpy = vi.fn();
    window.addEventListener(PROJECT_ACCOUNTS_UPDATED_EVENT, accountsUpdatedSpy);

    selectAccountsMock.mockResolvedValue({
      data: [
        {
          id: "acc-1",
          project_account_id: "STP-001",
          user_id: "u-1",
          category: "student",
          full_name: "Aarav Sharma",
          email: "aarav@example.com",
          mobile: "9876543210",
          organization: "RVCE",
          status: "active",
          last_login_at: "2026-12-16T05:30:00.000Z",
          created_at: "2026-12-16T05:30:00.000Z",
          updated_at: "2026-12-16T05:30:00.000Z",
        },
        {
          id: "acc-2",
          project_account_id: "CLP-001",
          user_id: "u-2",
          category: "client",
          full_name: "Meera Nair",
          email: "meera@client.com",
          mobile: "9811122334",
          organization: "Client Corp",
          status: "active",
          last_login_at: "2026-12-16T05:30:00.000Z",
          created_at: "2026-12-16T05:30:00.000Z",
          updated_at: "2026-12-16T05:30:00.000Z",
        },
      ],
      error: null,
    });

    selectProjectsMock.mockResolvedValue({
      data: [
        {
          id: "prj-1",
          project_code: "STP-01-2026",
          internship_id: null,
          hr_intern_id: "HR-001",
          hr_reference_id: "HR-REF-1",
          hr_intern_name: "Kavya",
          hr_contact_email: "hr@example.com",
          project_category: "college_student",
          project_portal_account_id: "STP-001",
          project_portal_user_id: "u-1",
          contact_name: "Aarav Sharma",
          contact_email: "aarav@example.com",
          mobile: "9876543210",
          address: null,
          requirements: null,
          student_name: "Aarav Sharma",
          college: "RVCE",
          year: "Final Year",
          project_title: "AI Placement Assistant",
          project_description: "Fullstack AI project",
          duration_days: 3,
          student_user_id: "u-1",
          amount_inr: 6000,
          advance_amount_inr: 0,
          balance_amount_inr: 0,
          payment_status: "fully_paid",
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
          work_status: "in_progress",
          created_at: "2026-12-16T05:30:00.000Z",
          updated_at: "2026-12-16T05:30:00.000Z",
        },
      ],
      error: null,
    });

    render(<AdminProjectDashboard />);

    expect(await screen.findByText("Aarav Sharma")).toBeInTheDocument();
    expect(screen.getByText("STP-001")).toBeInTheDocument();
    expect(screen.getByText("CLP-001")).toBeInTheDocument();
    expect(screen.getByText(/Project Login IDs \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText(/HR Task 4 Projects \(1\)/i)).toBeInTheDocument();

    // Wait a tick to ensure no follow-up loop fires
    await waitFor(() => {
      expect(selectAccountsMock).toHaveBeenCalledTimes(1);
      expect(selectProjectsMock).toHaveBeenCalledTimes(1);
    });
    expect(accountsUpdatedSpy).not.toHaveBeenCalled();

    // Filter tabs work cleanly without hanging
    fireEvent.click(screen.getByRole("button", { name: /Client \(CLP\)/i }));
    expect(screen.queryByText("Aarav Sharma")).not.toBeInTheDocument();
    expect(screen.getByText("Meera Nair")).toBeInTheDocument();

    window.removeEventListener(PROJECT_ACCOUNTS_UPDATED_EVENT, accountsUpdatedSpy);
  });
});
