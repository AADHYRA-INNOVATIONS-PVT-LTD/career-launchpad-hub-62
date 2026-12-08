import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminInternshipsPage from "@/pages/admin/AdminInternshipsPage";

const { signedUrlMock, fetchDocsByProgramMock } = vi.hoisted(() => ({
  signedUrlMock: vi.fn(),
  fetchDocsByProgramMock: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "admin-1", email: "admin@example.com" },
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => Promise.resolve({
        data: [{ user_id: "user-hr-1", full_name: "Priya Sharma", mobile: "9876543210", qualification: "MBA" }],
        error: null,
      }),
    }),
  },
}));

vi.mock("@/lib/internshipDb", () => ({
  exportRowsToCsv: vi.fn(),
  untypedSupabase: {
    from: (table: string) => {
      if (table === "internships") {
        return {
          select: () => ({
            eq: () => ({
              order: () => Promise.resolve({
                data: [
                  {
                    id: "intern-hr-1",
                    user_id: "user-hr-1",
                    course_id: "course-hr",
                    enrollment_id: null,
                    plan_id: null,
                    program_type: "hr",
                    intern_code: "ADH-HR-2026-001",
                    trainer_id: null,
                    batch_name: "HR-Cohort-2026",
                    status: "active",
                    start_date: "2026-12-01",
                    end_date: "2026-12-31",
                    mentor_name: null,
                    stipend_status: "performance_based",
                    fte_status: "performance_based",
                    completion_percentage: 0,
                    college: "SRM University",
                    city: "Chennai",
                    created_at: "2026-12-08T00:00:00.000Z",
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            order: () => Promise.resolve({ data: [], error: null }),
          }),
        }),
      };
    },
  },
}));

vi.mock("@/lib/internProofs", async () => {
  const actual = await vi.importActual<typeof import("@/lib/internProofs")>("@/lib/internProofs");
  return {
    ...actual,
    fetchInternEnrollmentDocumentsByProgram: fetchDocsByProgramMock,
    getInternProofSignedUrl: signedUrlMock,
  };
});

describe("AdminInternshipsPage HR proof viewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchDocsByProgramMock.mockResolvedValue([
      {
        id: "doc-1",
        user_id: "user-hr-1",
        internship_id: "intern-hr-1",
        program_type: "hr",
        full_name: "Priya Sharma",
        email: "priya@example.com",
        mobile: "9876543210",
        qualification: "MBA",
        college: "SRM University",
        city: "Chennai",
        blood_group: "O+",
        address: "12 Anna Salai",
        course_specialization: null,
        aadhaar_proof_path: "user-hr-1/hr/aadhaar.pdf",
        aadhaar_proof_name: "priya-aadhaar.pdf",
        resume_path: "user-hr-1/hr/resume.pdf",
        resume_name: "priya-resume.pdf",
        passport_photo_path: "user-hr-1/hr/photo.jpg",
        passport_photo_name: "priya-photo.jpg",
        pan_card_path: "user-hr-1/hr/pan.jpg",
        pan_card_name: "priya-pan.jpg",
        submitted_at: "2026-12-08T00:00:00.000Z",
        updated_at: "2026-12-08T00:00:00.000Z",
      },
    ]);
    signedUrlMock.mockImplementation(async (path: string) => `https://signed.example.com/${path}`);
  });

  it("displays proof count for HR interns and opens all 4 uploaded proofs in the viewer dialog", async () => {
    render(<AdminInternshipsPage programType="hr" />);

    expect(await screen.findByText("Priya Sharma")).toBeInTheDocument();
    expect(screen.getByText("4/4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /View Proofs/i }));

    await waitFor(() => {
      expect(screen.getByText(/Intern Verification Proofs — Priya Sharma/i)).toBeInTheDocument();
    });

    expect(screen.getByText("priya-aadhaar.pdf")).toBeInTheDocument();
    expect(screen.getByText("priya-resume.pdf")).toBeInTheDocument();
    expect(screen.getByText("priya-photo.jpg")).toBeInTheDocument();
    expect(screen.getByText("priya-pan.jpg")).toBeInTheDocument();
  });
});
