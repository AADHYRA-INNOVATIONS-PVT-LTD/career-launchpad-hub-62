import { formatOfferDate } from "@/lib/offerLetterTemplate";

export type CertificateCategory = "internship" | "project" | "course";

export interface CertificateParams {
  certificateId: string;
  holderName: string;
  programTitle: string;
  issueDate: string;
  certificateType?: string;
  completionCategory?: CertificateCategory;
  categories?: CertificateCategory[];
  startDate?: string | null;
  endDate?: string | null;
}

export interface ResolvedCertificateData {
  certificateId: string;
  holderName: string;
  programTitle: string;
  startDateFormatted: string;
  endDateFormatted: string;
  checkedCategories: CertificateCategory[];
  verifyUrl: string;
  cinNumber: string;
  signatoryName: string;
  signatoryTitle: string;
}

export const COMPANY_CIN = "U62013KA2026PTC232313";
export const ONE_MONTH_CERTIFICATE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Returns true once at least 1 month (30 days) has elapsed since the internship start date. */
export function hasCompletedOneMonthDuration(
  internship?: { start_date?: string | null; created_at?: string | null; status?: string | null } | null,
  now = Date.now(),
): boolean {
  if (!internship) return false;
  const anchor = internship.start_date || internship.created_at;
  if (!anchor) return false;
  const startMs = new Date(anchor).getTime();
  if (!Number.isFinite(startMs)) return false;
  return now - startMs >= ONE_MONTH_CERTIFICATE_DAYS * DAY_MS;
}

/**
 * Resolves whether an HR or Software intern can view & download their certificate:
 * unlocks if issued by admin, marked completed, all tasks are completed, OR 1 month has elapsed.
 */
export function resolveInternshipCertificateUnlock({
  internship,
  hasIssuedCertificate = false,
  allTasksCompleted = false,
  now = Date.now(),
}: {
  internship?: { start_date?: string | null; created_at?: string | null; status?: string | null } | null;
  hasIssuedCertificate?: boolean;
  allTasksCompleted?: boolean;
  now?: number;
}): { unlocked: boolean; hasOneMonthElapsed: boolean } {
  const hasOneMonthElapsed = hasCompletedOneMonthDuration(internship, now);
  const unlocked =
    Boolean(hasIssuedCertificate) ||
    internship?.status === "completed" ||
    Boolean(allTasksCompleted) ||
    hasOneMonthElapsed;

  return { unlocked, hasOneMonthElapsed };
}

/** Determines which of Internship / Project / Course checkboxes should be marked from the learner's data. */
export function resolveCertificateCategories(params: {
  certificateType?: string;
  programTitle?: string;
  completionCategory?: CertificateCategory;
  categories?: CertificateCategory[];
}): CertificateCategory[] {
  if (params.categories && params.categories.length > 0) {
    return params.categories;
  }
  if (params.completionCategory) {
    return [params.completionCategory];
  }

  const type = (params.certificateType || "").trim().toLowerCase();
  const title = (params.programTitle || "").trim().toLowerCase();

  if (type === "project" || (title.includes("project") && !title.includes("intern"))) {
    return ["project"];
  }
  if (type === "internship" || title.includes("intern")) {
    return ["internship"];
  }
  if (type === "completion" || type === "course" || title.includes("course")) {
    return ["course"];
  }
  return ["course"];
}

export function resolveCertificateData(params: CertificateParams): ResolvedCertificateData {
  const checkedCategories = resolveCertificateCategories(params);
  const startDateFormatted = formatOfferDate(params.startDate || params.issueDate);
  const endDateFormatted = formatOfferDate(params.endDate || params.issueDate);

  return {
    certificateId: params.certificateId.trim() || "ADH-CERT-2026",
    holderName: params.holderName.trim() || "Learner",
    programTitle: params.programTitle.trim() || "Aadhyra Program",
    startDateFormatted,
    endDateFormatted,
    checkedCategories,
    verifyUrl: `https://aadhyrainnovations.in/verify?id=${encodeURIComponent(params.certificateId.trim())}`,
    cinNumber: COMPANY_CIN,
    signatoryName: "Prasanth R",
    signatoryTitle: "Managing Director",
  };
}
