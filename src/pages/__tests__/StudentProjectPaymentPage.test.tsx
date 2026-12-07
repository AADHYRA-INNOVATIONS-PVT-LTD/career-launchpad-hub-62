import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StudentProjectPaymentPage from "@/pages/StudentProjectPaymentPage";
import type { HrStudentProject } from "@/types/internship";

const { invokeMock, toastInfoMock, toastErrorMock, razorpayOpenMock, razorpayCtorMock, sampleProject } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  toastInfoMock: vi.fn(),
  toastErrorMock: vi.fn(),
  razorpayOpenMock: vi.fn(),
  razorpayCtorMock: vi.fn(),
  sampleProject: {
    id: "11111111-1111-1111-1111-111111111111",
    project_code: "CLP-01-2026",
    internship_id: null,
    hr_intern_id: null,
    hr_reference_id: "ADH-HR-2026-1001",
    hr_intern_name: "HR Coordinator",
    project_category: "individual_client",
    project_portal_account_id: "CLP-001",
    project_portal_user_id: "user-test-1",
    contact_name: "asfg",
    contact_email: "client@example.com",
    mobile: "9876543210",
    address: "dsaf",
    requirements: "sdf",
    student_name: "asfg",
    college: "Individual Client",
    year: "2026",
    project_title: "dstfd",
    project_description: "dasdff",
    duration_days: 7,
    student_user_id: null,
    amount_inr: 10,
    advance_amount_inr: 5,
    balance_amount_inr: 5,
    payment_status: "awaiting_advance",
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
    created_at: "2026-12-07T00:00:00.000Z",
    updated_at: "2026-12-07T00:00:00.000Z",
  } as HrStudentProject,
}));

vi.mock("@/components/layout/Navbar", () => ({
  default: () => <nav data-testid="navbar" />,
}));

vi.mock("@/components/layout/Footer", () => ({
  default: () => <footer data-testid="footer" />,
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "user-test-1", email: "client@example.com" },
    profile: { full_name: "asfg", mobile: "9876543210" },
    roles: ["student"],
    loading: false,
  }),
}));

vi.mock("@/lib/studentProjectsStore", () => ({
  fetchStudentProjectByCode: vi.fn().mockResolvedValue(sampleProject),
  getStudentProjectPaymentProofUrl: vi.fn().mockResolvedValue(null),
  submitStudentProjectPayment: vi.fn(),
}));

vi.mock("@/lib/internshipDb", () => ({
  loadRazorpayCheckoutScript: vi.fn().mockResolvedValue(true),
  untypedSupabase: {},
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: invokeMock,
    },
    storage: {
      from: () => ({
        upload: vi.fn(),
      }),
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    info: toastInfoMock,
    error: toastErrorMock,
    success: vi.fn(),
  },
}));

describe("StudentProjectPaymentPage", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    toastInfoMock.mockReset();
    toastErrorMock.mockReset();
    razorpayOpenMock.mockReset();
    razorpayCtorMock.mockReset();
    window.sessionStorage.clear();

    window.Razorpay = class MockRazorpay {
      constructor(options: Record<string, unknown>) {
        razorpayCtorMock(options);
      }
      open = razorpayOpenMock;
      on = vi.fn();
    } as unknown as typeof window.Razorpay;
  });

  it("opens Razorpay checkout with server key_id even when Edge Function returns test mode", async () => {
    invokeMock.mockResolvedValue({
      data: {
        order: { id: "order_test_001", amount: 500, currency: "INR" },
        key_id: "rzp_test_server_123",
        mode: "test",
      },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/student-project-payment?projectCode=CLP-01-2026"]}>
        <StudentProjectPaymentPage />
      </MemoryRouter>,
    );

    const payButton = await screen.findByRole("button", { name: /Pay ₹5 via Razorpay/i });
    fireEvent.click(payButton);

    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("create-razorpay-order", {
        body: { project_code: "CLP-01-2026", payment_stage: "advance" },
      });
      expect(razorpayCtorMock).toHaveBeenCalledWith(
        expect.objectContaining({
          key: "rzp_test_server_123",
          order_id: "order_test_001",
          amount: 500,
          currency: "INR",
        }),
      );
      expect(razorpayOpenMock).toHaveBeenCalledTimes(1);
    });

    expect(toastInfoMock).toHaveBeenCalledWith(
      expect.stringContaining("Razorpay Test Mode"),
    );
    expect(toastErrorMock).not.toHaveBeenCalled();
  });
});
