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
