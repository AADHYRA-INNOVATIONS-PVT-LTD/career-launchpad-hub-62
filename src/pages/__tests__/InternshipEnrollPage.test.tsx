import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import InternshipEnrollPage from "../InternshipEnrollPage";
import { useAuth } from "@/contexts/AuthContext";
import { fetchInternshipProgramsWithPlans, fetchUserInternshipByProgram } from "@/lib/internshipDb";
import { supabase } from "@/integrations/supabase/client";
import { saveInternEnrollmentDocuments } from "@/lib/internProofs";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock("@/lib/internshipDb", () => ({
  fetchInternshipProgramsWithPlans: vi.fn(),
  fetchUserInternshipByProgram: vi.fn(),
  loadRazorpayCheckoutScript: vi.fn(),
  untypedSupabase: {},
}));

vi.mock("@/lib/internProofs", async () => {
  const actual = await vi.importActual<typeof import("@/lib/internProofs")>("@/lib/internProofs");
  return {
    ...actual,
    fetchUserInternEnrollmentDocuments: vi.fn().mockResolvedValue([]),
    saveInternEnrollmentDocuments: vi.fn().mockResolvedValue({
      id: "doc-1",
      user_id: "student-789",
      program_type: "hr",
      aadhaar_proof_path: "student-789/hr/aadhaar.pdf",
      resume_path: "student-789/hr/resume.pdf",
      passport_photo_path: "student-789/hr/photo.jpg",
      pan_card_path: "student-789/hr/pan.pdf",
    }),
    linkInternEnrollmentDocumentsToInternship: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(),
    auth: { getUser: vi.fn() },
    functions: { invoke: vi.fn() },
  },
}));

describe("InternshipEnrollPage", () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const mockUser = { id: "student-789", email: "applicant@example.com" };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();

    vi.mocked(fetchInternshipProgramsWithPlans).mockResolvedValue({
      programs: [
        { id: "prog-hr", code: "hr" } as never,
        { id: "prog-sw", code: "software" } as never,
      ],
      plans: [
        { id: "plan-hr", program_id: "prog-hr", fee_inr: 299 } as never,
        { id: "plan-sw", program_id: "prog-sw", fee_inr: 4999 } as never,
      ],
    });
    vi.mocked(fetchUserInternshipByProgram).mockResolvedValue(null);

    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as never);

    vi.mocked(useAuth).mockReturnValue({
      user: mockUser as never,
      session: null,
      loading: false,
      isStudent: true,
      isAdmin: false,
      isEmployer: false,
      roles: ["student"],
      userRole: "student",
      profile: {
        id: "p1",
        user_id: "student-789",
        full_name: "Ananya Sharma",
        mobile: "9876543210",
        qualification: "B.Tech",
        avatar_url: null,
        created_at: "",
        updated_at: "",
      },
      studentProfile: null,
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: vi.fn(),
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });
  });

  it("hides fee amounts on Step 1 and renders track cards with course selector", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/internships/enroll"]}>
          <InternshipEnrollPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("HR Internship Program")).toBeDefined();
      expect(screen.getByText("Software Internship Program")).toBeDefined();
    });

    expect(screen.queryByText(/₹299/)).toBeNull();
    expect(screen.queryByText(/₹4,999/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Continue with HR Internship Program/i }));

    await waitFor(() => {
      expect(screen.getByText("Registration & Policy Acknowledgment")).toBeDefined();
      expect(screen.getByText(/Performance-Based Stipend & Merit Evaluation Policy/i)).toBeDefined();
    });
  });

  it("proceeds to Step 3 Payment page and reveals fee only at checkout", async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/internships/enroll?program=hr"]}>
          <InternshipEnrollPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /Continue with HR Internship Program/i }));

    await waitFor(() => {
      expect(screen.getByText("Registration & Policy Acknowledgment")).toBeDefined();
    });

    const collegeInput = screen.getByPlaceholderText("Enter college or organization");
    fireEvent.change(collegeInput, { target: { value: "BITS Pilani" } });

    URL.createObjectURL = vi.fn(() => "blob:mock-photo");
    URL.revokeObjectURL = vi.fn();
    fireEvent.change(screen.getByLabelText(/Aadhaar Card \/ ID Proof/i), {
      target: { files: [new File(["a"], "aadhaar.pdf", { type: "application/pdf" })] },
    });
    fireEvent.change(screen.getByLabelText(/Resume \/ CV/i), {
      target: { files: [new File(["r"], "resume.pdf", { type: "application/pdf" })] },
    });
    fireEvent.change(screen.getByLabelText(/Passport Size Photo/i), {
      target: { files: [new File(["p"], "photo.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.change(screen.getByLabelText(/PAN Card/i), {
      target: { files: [new File(["n"], "pan.pdf", { type: "application/pdf" })] },
    });

    const policyCheckbox = screen.getByRole("checkbox");
    fireEvent.click(policyCheckbox);

    fireEvent.click(screen.getByRole("button", { name: /Proceed to Razorpay Checkout/i }));

    await waitFor(() => {
      expect(saveInternEnrollmentDocuments).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Complete Verified Payment")).toBeDefined();
      expect(screen.getByText("₹299")).toBeDefined();
      expect(screen.getByRole("button", { name: /Pay ₹299 via Razorpay/i })).toBeDefined();
    });
  });
});
