import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
import type { InternEnrollmentDocumentsRecord, InternProofKey, ProgramType } from "@/types/internship";

export const INTERN_PROOF_BUCKET = "intern-enrollment-proofs";
export const MAX_INTERN_PROOF_SIZE_BYTES = 5 * 1024 * 1024;

export interface InternProofFieldSpec {
  key: InternProofKey;
  label: string;
  helperText: string;
  accept: string;
  allowedMimeTypes: readonly string[];
  allowedExtensions: readonly string[];
  pathColumn: keyof Pick<
    InternEnrollmentDocumentsRecord,
    "aadhaar_proof_path" | "resume_path" | "passport_photo_path" | "pan_card_path"
  >;
  nameColumn: keyof Pick<
    InternEnrollmentDocumentsRecord,
    "aadhaar_proof_name" | "resume_name" | "passport_photo_name" | "pan_card_name"
  >;
}

const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const DOC_AND_IMAGE_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
const RESUME_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const INTERN_PROOF_FIELDS: readonly InternProofFieldSpec[] = [
  {
    key: "aadhaar_proof",
    label: "Aadhaar Card / ID Proof",
    helperText: "PDF, JPG, PNG, or WEBP (max 5 MB)",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp",
    allowedMimeTypes: DOC_AND_IMAGE_MIME_TYPES,
    allowedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".webp"],
    pathColumn: "aadhaar_proof_path",
    nameColumn: "aadhaar_proof_name",
  },
  {
    key: "resume",
    label: "Resume / CV",
    helperText: "PDF, DOC, DOCX, JPG, or PNG (max 5 MB)",
    accept: ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp",
    allowedMimeTypes: RESUME_MIME_TYPES,
    allowedExtensions: [".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".webp"],
    pathColumn: "resume_path",
    nameColumn: "resume_name",
  },
  {
    key: "passport_photo",
    label: "Passport Size Photo",
    helperText: "Clear front portrait JPG, PNG, or WEBP (max 5 MB)",
    accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp",
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: [".jpg", ".jpeg", ".png", ".webp"],
    pathColumn: "passport_photo_path",
    nameColumn: "passport_photo_name",
  },
  {
    key: "pan_card",
    label: "PAN Card",
    helperText: "PDF, JPG, PNG, or WEBP (max 5 MB)",
    accept: ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp",
    allowedMimeTypes: DOC_AND_IMAGE_MIME_TYPES,
    allowedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".webp"],
    pathColumn: "pan_card_path",
    nameColumn: "pan_card_name",
  },
];

export function getProofSpec(key: InternProofKey): InternProofFieldSpec {
  const spec = INTERN_PROOF_FIELDS.find((item) => item.key === key);
  if (!spec) {
    throw new Error(`Unsupported proof document type: ${key}`);
  }
  return spec;
}

export function validateInternProofFile(docKey: InternProofKey, file: File): string | null {
  const spec = getProofSpec(docKey);
  if (!file || file.size <= 0) {
    return `${spec.label} file is empty.`;
  }
  if (file.size > MAX_INTERN_PROOF_SIZE_BYTES) {
    return `${spec.label} must be 5 MB or smaller.`;
  }
  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = spec.allowedExtensions.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = file.type ? spec.allowedMimeTypes.includes(file.type) : false;
  if (!hasAllowedExtension && !hasAllowedMime) {
    return `${spec.label}: ${spec.helperText}`;
  }
  return null;
}

export function countUploadedProofs(record: InternEnrollmentDocumentsRecord | null | undefined): number {
  if (!record) return 0;
  return INTERN_PROOF_FIELDS.filter((spec) => Boolean(record[spec.pathColumn])).length;
}

export function isImageFilePath(path: string | null | undefined): boolean {
  if (!path) return false;
  return /\.(jpe?g|png|webp)(\?|$)/i.test(path);
}

export function isPdfFilePath(path: string | null | undefined): boolean {
  if (!path) return false;
  return /\.pdf(\?|$)/i.test(path);
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "document";
}

export async function uploadSingleInternProof(
  userId: string,
  programType: ProgramType,
  docKey: InternProofKey,
  file: File,
): Promise<{ path: string; name: string }> {
  const validationError = validateInternProofFile(docKey, file);
  if (validationError) {
    throw new Error(validationError);
  }

  const safeName = sanitizeFileName(file.name);
  const objectPath = `${userId}/${programType}/${docKey}_${Date.now()}_${safeName}`;
  const { error } = await supabase.storage.from(INTERN_PROOF_BUCKET).upload(objectPath, file, {
    upsert: true,
    contentType: file.type || undefined,
  });

  if (error) {
    throw new Error(`Failed to upload ${getProofSpec(docKey).label}: ${error.message}`);
  }

  return { path: objectPath, name: file.name };
}

export interface SaveInternEnrollmentDocumentsInput {
  userId: string;
  internshipId?: string | null;
  programType: ProgramType;
  details: {
    fullName: string;
    email: string;
    mobile: string;
    qualification: string;
    college: string;
    city: string;
    bloodGroup: string;
    address: string;
    courseSpecialization?: string | null;
  };
  files: Partial<Record<InternProofKey, File | null>>;
  existingRecord?: InternEnrollmentDocumentsRecord | null;
}

export async function saveInternEnrollmentDocuments(
  input: SaveInternEnrollmentDocumentsInput,
): Promise<InternEnrollmentDocumentsRecord> {
  const uploadedMeta: Partial<Record<InternProofKey, { path: string; name: string }>> = {};

  for (const spec of INTERN_PROOF_FIELDS) {
    const file = input.files[spec.key];
    if (file) {
      uploadedMeta[spec.key] = await uploadSingleInternProof(input.userId, input.programType, spec.key, file);
    } else if (input.existingRecord?.[spec.pathColumn]) {
      uploadedMeta[spec.key] = {
        path: String(input.existingRecord[spec.pathColumn]),
        name: String(input.existingRecord[spec.nameColumn] || spec.label),
      };
    }
  }

  const payload = {
    user_id: input.userId,
    internship_id: input.internshipId ?? input.existingRecord?.internship_id ?? null,
    program_type: input.programType,
    full_name: input.details.fullName.trim() || null,
    email: input.details.email.trim() || null,
    mobile: input.details.mobile.trim() || null,
    qualification: input.details.qualification.trim() || null,
    college: input.details.college.trim() || null,
    city: input.details.city.trim() || null,
    blood_group: input.details.bloodGroup.trim() || null,
    address: input.details.address.trim() || null,
    course_specialization: input.details.courseSpecialization?.trim() || null,
    aadhaar_proof_path: uploadedMeta.aadhaar_proof?.path ?? null,
    aadhaar_proof_name: uploadedMeta.aadhaar_proof?.name ?? null,
    resume_path: uploadedMeta.resume?.path ?? null,
    resume_name: uploadedMeta.resume?.name ?? null,
    passport_photo_path: uploadedMeta.passport_photo?.path ?? null,
    passport_photo_name: uploadedMeta.passport_photo?.name ?? null,
    pan_card_path: uploadedMeta.pan_card?.path ?? null,
    pan_card_name: uploadedMeta.pan_card?.name ?? null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await untypedSupabase
    .from("intern_enrollment_documents")
    .upsert(payload, { onConflict: "user_id,program_type" })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not save uploaded enrollment proofs.");
  }

  return data as InternEnrollmentDocumentsRecord;
}

export async function linkInternEnrollmentDocumentsToInternship(
  userId: string,
  programType: ProgramType,
  internshipId: string,
): Promise<void> {
  if (!untypedSupabase?.from) return;
  await untypedSupabase
    .from("intern_enrollment_documents")
    .update({ internship_id: internshipId, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("program_type", programType);
}

export async function fetchUserInternEnrollmentDocuments(
  userId: string,
  programType?: ProgramType,
): Promise<InternEnrollmentDocumentsRecord[]> {
  if (!untypedSupabase?.from) return [];
  let query = untypedSupabase
    .from("intern_enrollment_documents")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (programType) {
    query = query.eq("program_type", programType);
  }

  const { data, error } = await query;
  if (error) {
    return [];
  }
  return (data || []) as InternEnrollmentDocumentsRecord[];
}

export async function fetchInternEnrollmentDocumentsByProgram(
  programType?: ProgramType,
): Promise<InternEnrollmentDocumentsRecord[]> {
  if (!untypedSupabase?.from) return [];
  let query = untypedSupabase
    .from("intern_enrollment_documents")
    .select("*")
    .order("updated_at", { ascending: false });

  if (programType) {
    query = query.eq("program_type", programType);
  }

  const { data, error } = await query;
  if (error) {
    return [];
  }
  return (data || []) as InternEnrollmentDocumentsRecord[];
}

export async function getInternProofSignedUrl(path: string, expiresInSeconds = 3600): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from(INTERN_PROOF_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}
