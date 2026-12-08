import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  INTERN_PROOF_BUCKET,
  INTERN_PROOF_FIELDS,
  MAX_INTERN_PROOF_SIZE_BYTES,
  countUploadedProofs,
  isImageFilePath,
  isPdfFilePath,
  saveInternEnrollmentDocuments,
  validateInternProofFile,
} from "@/lib/internProofs";
import type { InternEnrollmentDocumentsRecord } from "@/types/internship";

const { uploadMock, upsertMock, selectMock, singleMock } = vi.hoisted(() => ({
  uploadMock: vi.fn(),
  upsertMock: vi.fn(),
  selectMock: vi.fn(),
  singleMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: uploadMock,
      }),
    },
  },
}));

vi.mock("@/lib/internshipDb", () => ({
  untypedSupabase: {
    from: () => ({
      upsert: upsertMock,
    }),
  },
}));

describe("internProofs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    uploadMock.mockResolvedValue({ error: null });
    singleMock.mockResolvedValue({
      data: {
        id: "doc-1",
        user_id: "user-1",
        internship_id: null,
        program_type: "hr",
        aadhaar_proof_path: "user-1/hr/aadhaar.pdf",
        aadhaar_proof_name: "aadhaar.pdf",
        resume_path: "user-1/hr/resume.pdf",
        resume_name: "resume.pdf",
        passport_photo_path: "user-1/hr/photo.png",
        passport_photo_name: "photo.png",
        pan_card_path: "user-1/hr/pan.jpg",
        pan_card_name: "pan.jpg",
      },
      error: null,
    });
    selectMock.mockReturnValue({ single: singleMock });
    upsertMock.mockReturnValue({ select: selectMock });
  });

  it("defines all 4 required proof fields and validates extensions and sizes", () => {
    expect(INTERN_PROOF_FIELDS.map((f) => f.key)).toEqual([
      "aadhaar_proof",
      "resume",
      "passport_photo",
      "pan_card",
    ]);

    const badPhoto = new File(["pdf-bytes"], "photo.pdf", { type: "application/pdf" });
    expect(validateInternProofFile("passport_photo", badPhoto)).toMatch(/Passport Size Photo/i);

    const oversized = new File([new Uint8Array(MAX_INTERN_PROOF_SIZE_BYTES + 1)], "aadhaar.pdf", {
      type: "application/pdf",
    });
    expect(validateInternProofFile("aadhaar_proof", oversized)).toMatch(/5 MB/i);

    const validResume = new File(["resume"], "cv.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    expect(validateInternProofFile("resume", validResume)).toBeNull();
  });

  it("uploads all 4 documents to the intern-enrollment-proofs bucket and upserts metadata", async () => {
    const aadhaar = new File(["a"], "aadhaar.pdf", { type: "application/pdf" });
    const resume = new File(["r"], "resume.pdf", { type: "application/pdf" });
    const photo = new File(["p"], "passport.png", { type: "image/png" });
    const pan = new File(["n"], "pan.jpg", { type: "image/jpeg" });

    const saved = await saveInternEnrollmentDocuments({
      userId: "user-1",
      programType: "hr",
      details: {
        fullName: "Asha Rao",
        email: "asha@example.com",
        mobile: "9876543210",
        qualification: "MBA",
        college: "Anna University",
        city: "Chennai",
        bloodGroup: "O+",
        address: "12 Main St",
      },
      files: {
        aadhaar_proof: aadhaar,
        resume,
        passport_photo: photo,
        pan_card: pan,
      },
    });

    expect(uploadMock).toHaveBeenCalledTimes(4);
    expect(uploadMock.mock.calls[0][0]).toMatch(/^user-1\/hr\/aadhaar_proof_/);
    expect(INTERN_PROOF_BUCKET).toBe("intern-enrollment-proofs");
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        program_type: "hr",
        aadhaar_proof_name: "aadhaar.pdf",
        resume_name: "resume.pdf",
        passport_photo_name: "passport.png",
        pan_card_name: "pan.jpg",
      }),
      { onConflict: "user_id,program_type" },
    );
    expect(countUploadedProofs(saved as InternEnrollmentDocumentsRecord)).toBe(4);
    expect(isImageFilePath("user-1/hr/photo.png")).toBe(true);
    expect(isPdfFilePath("user-1/hr/aadhaar.pdf")).toBe(true);
  });
});
