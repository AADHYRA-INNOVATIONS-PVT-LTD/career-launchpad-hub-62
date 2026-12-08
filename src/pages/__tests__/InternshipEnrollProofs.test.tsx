import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import InternshipEnrollPage from "@/pages/InternshipEnrollPage";

const {
  toastMock,
  saveProofsMock,
  fetchProofsMock,
  profileUpdateEqMock,
  mockUser,
  mockProfile,
} = vi.hoisted(() => ({
  toastMock: vi.fn(),
  saveProofsMock: vi.fn(),
  fetchProofsMock: vi.fn(),
  profileUpdateEqMock: vi.fn(),
  mockUser: { id: "user-hr-1", email: "intern@example.com" },
  mockProfile: { full_name: "Priya Sharma", mobile: "9876543210", qualification: "MBA" },
}));

vi.mock("@/components/layout/Navbar", () => ({
  default: () => <nav data-testid="navbar" />,
}));

vi.mock("@/components/layout/Footer", () => ({
  default: () => <footer data-testid="footer" />,
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: mockUser,
    profile: mockProfile,
    signIn: vi.fn(),
    signUp: vi.fn(),
    refreshProfile: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("@/lib/internshipDb", () => ({
  fetchInternshipProgramsWithPlans: vi.fn().mockResolvedValue({
    programs: [
      { id: "p-hr", code: "hr" },
      { id: "p-sw", code: "software" },
    ],
    plans: [
      { id: "pl-hr", program_id: "p-hr", fee_inr: 299 },
      { id: "pl-sw", program_id: "p-sw", fee_inr: 4999 },
    ],
  }),
  fetchUserInternshipByProgram: vi.fn().mockResolvedValue(null),
  loadRazorpayCheckoutScript: vi.fn().mockResolvedValue(true),
}));

vi.mock("@/lib/internProofs", async () => {
  const actual = await vi.importActual<typeof import("@/lib/internProofs")>("@/lib/internProofs");
  return {
    ...actual,
    fetchUserInternEnrollmentDocuments: fetchProofsMock,
    saveInternEnrollmentDocuments: saveProofsMock,
    linkInternEnrollmentDocumentsToInternship: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: () => ({
        eq: profileUpdateEqMock,
      }),
    }),
    functions: { invoke: vi.fn() },
    auth: { getUser: vi.fn() },
  },
}));

describe("InternshipEnrollPage proof uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    fetchProofsMock.mockResolvedValue([]);
    profileUpdateEqMock.mockResolvedValue({ error: null });
    saveProofsMock.mockResolvedValue({
      id: "doc-row-1",
      user_id: "user-hr-1",
      internship_id: null,
      program_type: "hr",
      aadhaar_proof_path: "user-hr-1/hr/aadhaar.pdf",
      aadhaar_proof_name: "aadhaar.pdf",
      resume_path: "user-hr-1/hr/resume.pdf",
      resume_name: "resume.pdf",
      passport_photo_path: "user-hr-1/hr/photo.jpg",
      passport_photo_name: "photo.jpg",
      pan_card_path: "user-hr-1/hr/pan.pdf",
      pan_card_name: "pan.pdf",
    });
    URL.createObjectURL = vi.fn(() => "blob:mock-photo");
    URL.revokeObjectURL = vi.fn();
  });

  it("requires Aadhaar, Resume, Passport Photo, and PAN Card on Step 2 and uploads them before Step 3", async () => {
    render(
      <MemoryRouter initialEntries={["/internships/enroll?program=hr"]}>
        <InternshipEnrollPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Continue with/i }));

    expect(screen.getByText(/Identity & Verification Documents/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Aadhaar Card \/ ID Proof/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Resume \/ CV/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Passport Size Photo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/PAN Card/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Enter college or organization/i), {
      target: { value: "SRM University" },
    });
    fireEvent.click(screen.getByRole("checkbox"));

    // Blocked when proofs are missing
    fireEvent.click(screen.getByRole("button", { name: /Proceed to Razorpay Checkout/i }));
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Required verification proofs missing",
      }),
    );
    expect(saveProofsMock).not.toHaveBeenCalled();

    // Attach all 4 required proofs
    fireEvent.change(screen.getByLabelText(/Aadhaar Card \/ ID Proof/i), {
      target: { files: [new File(["aadhaar"], "aadhaar.pdf", { type: "application/pdf" })] },
    });
    fireEvent.change(screen.getByLabelText(/Resume \/ CV/i), {
      target: { files: [new File(["resume"], "resume.pdf", { type: "application/pdf" })] },
    });
    fireEvent.change(screen.getByLabelText(/Passport Size Photo/i), {
      target: { files: [new File(["photo"], "photo.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.change(screen.getByLabelText(/PAN Card/i), {
      target: { files: [new File(["pan"], "pan.pdf", { type: "application/pdf" })] },
    });

    fireEvent.click(screen.getByRole("button", { name: /Proceed to Razorpay Checkout/i }));

    await waitFor(() => {
      expect(saveProofsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "user-hr-1",
          programType: "hr",
          details: expect.objectContaining({ college: "SRM University" }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Complete Verified Payment/i)).toBeInTheDocument();
    });
  });
});
