import { SOFTWARE_INTERNSHIP_COURSES, type ProgramType } from "@/types/internship";

export interface OfferLetterParams {
  docNumber: string;
  internName: string;
  internCode: string;
  programType: ProgramType;
  specialization?: string;
  designation?: string;
  durationMonths?: number;
  startDate: string;
  endDate: string;
  issuedAt: string;
  email?: string;
  mobile?: string;
  qualification?: string;
  college?: string;
  city?: string;
  address?: string;
}

export interface ResolvedOfferLetterData {
  companyLegalName: string;
  companyShortName: string;
  companyUnitLine: string;
  companyEmail: string;
  companyPhone: string;
  internName: string;
  employeeId: string;
  email: string;
  phoneNumber: string;
  address: string;
  designation: string;
  dateOfJoining: string;
  location: string;
  duration: string;
  stipend: string;
  signatoryName: string;
  signatoryTitle: string;
}

export type OfferTextBlock =
  | { kind: "heading"; text: string; spaceBefore?: number }
  | { kind: "paragraph"; text: string; bold?: boolean; indent?: number; spaceBefore?: number }
  | { kind: "bullet"; prefix: string; text: string; indent?: number; spaceBefore?: number };

/** Formats ISO dates (`YYYY-MM-DD`) into `DD-MM-YYYY` to match the official offer letter format. */
export function formatOfferDate(dateInput?: string): string {
  const raw = (dateInput || "").trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  const parsed = raw ? new Date(raw) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const dd = String(safeDate.getDate()).padStart(2, "0");
  const mm = String(safeDate.getMonth() + 1).padStart(2, "0");
  const yyyy = safeDate.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/** Resolves all dynamic candidate and program fields used by both the PDF generator and on-screen preview. */
export function resolveOfferLetterData(params: OfferLetterParams): ResolvedOfferLetterData {
  const isHr = params.programType === "hr";
  const matchedCourse = params.specialization
    ? SOFTWARE_INTERNSHIP_COURSES.find(
        (c) => c.label.toLowerCase() === params.specialization?.trim().toLowerCase(),
      )
    : undefined;

  const designation =
    params.designation?.trim() ||
    (isHr
      ? "HR Intern Trainee"
      : params.specialization?.trim()
      ? `${params.specialization.trim()} Intern Trainee`
      : "Software Developer Intern Trainee");

  const resolvedMonths = Math.min(6, Math.max(1, Number(params.durationMonths) || (isHr ? 1 : 6)));
  const duration = isHr
    ? `${resolvedMonths * 30} Days (${resolvedMonths} ${resolvedMonths === 1 ? "Month" : "Months"})`
    : params.durationMonths
    ? `${resolvedMonths * 30} Days (${resolvedMonths} ${resolvedMonths === 1 ? "Month" : "Months"})`
    : matchedCourse?.duration || "6 Months";

  const stipend = isHr
    ? "Rs. 20,000 - Rs. 25,000 Performance-based stipend opportunity during the internship"
    : "Up To Rs. 20,000 Performance-based stipend will be provided during the internship";

  const resolvedAddress =
    params.address?.trim() ||
    [params.college?.trim(), params.city?.trim()].filter(Boolean).join(", ") ||
    "Bengaluru";

  return {
    companyLegalName: "AADHYRA INNOVATIONS (Unit of Aadhyra Tech Vanta Pvt Ltd)",
    companyShortName: "AADHYRA INNOVATIONS",
    companyUnitLine: "(UNIT OF AADHYRA TECH VANTA PVT LTD)",
    companyEmail: "aadhyrainnovations@gmail.com",
    companyPhone: "+91 8151974736",
    internName: params.internName?.trim() || "Intern",
    employeeId: params.internCode?.trim() || "-",
    email: params.email?.trim() || "-",
    phoneNumber: params.mobile?.trim() || "-",
    address: resolvedAddress,
    designation,
    dateOfJoining: formatOfferDate(params.startDate || params.issuedAt),
    location: params.city?.trim() || "Bengaluru",
    duration,
    stipend,
    signatoryName: "PRASANTH",
    signatoryTitle: "CEO",
  };
}

/** Returns the exact clause blocks for Pages 2, 3, and 4 of the offer letter. */
export function getOfferLetterClausePages(data: ResolvedOfferLetterData): [OfferTextBlock[], OfferTextBlock[], OfferTextBlock[]] {
  const page2: OfferTextBlock[] = [
    { kind: "paragraph", text: "Hours of Work & Rotational Shifts", spaceBefore: 0 },
    { kind: "heading", text: "1. Working Hours", spaceBefore: 4 },
    {
      kind: "paragraph",
      text: "(a) Employees shall work in rotational shifts as per Company policy and operational requirements. The current shift structure is as follows:",
      spaceBefore: 2.5,
    },
    { kind: "bullet", prefix: "\u00b7", text: "First Shift: 9:00 AM to 6:30 PM", indent: 2, spaceBefore: 2 },
    { kind: "bullet", prefix: "\u00b7", text: "Second Shift: 2:00 PM to 10:00 PM", indent: 2, spaceBefore: 1.5 },
    {
      kind: "paragraph",
      text: "Shift allocation will be determined by the Company or the Reporting Manager from time to time.",
      spaceBefore: 2.5,
    },
    {
      kind: "paragraph",
      text: "(b) In the future, the Company reserves the right to revise, rotate, extend, modify, or introduce new shift timings or schedules based on business, operational, or project requirements.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "2. Flexibility & Performance Expectations", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "You may be required to work in any assigned or revised shift timing in the future, as communicated by the Company. You are expected to perform your duties efficiently, diligently, and to the best of your abilities, and ensure timely completion of all duties and assignments assigned by your Reporting Manager or the Company from time to time.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "3. Salary and Benefits Internship Details", spaceBefore: 5 },
    { kind: "bullet", prefix: "-", text: `Duration: ${data.duration}`, indent: 5, spaceBefore: 2.5 },
    { kind: "bullet", prefix: "-", text: `Stipend: ${data.stipend}`, indent: 5, spaceBefore: 2 },
    {
      kind: "bullet",
      prefix: "-",
      text: "Opportunity: Based on performance during the internship, candidates may be offered a full-time position",
      indent: 5,
      spaceBefore: 2,
    },
    {
      kind: "paragraph",
      text: "b) Employees are required to inform the company and obtain prior permission before taking any leave.",
      spaceBefore: 3,
    },
    {
      kind: "paragraph",
      text: "c) To proceed with your salary, a minimum of 30 working days is required.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "4. Leave", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "a) You will be eligible for the attached list of paid holidays (Festival leaves) along with the national holidays and leave entitlements.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "5. Company Policies", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "You agree that the Employer's policies, as amended or replaced occasionally, shall be binding upon you but shall not form part of the employment contract.",
      spaceBefore: 2.5,
    },
  ];

  const page3: OfferTextBlock[] = [
    { kind: "heading", text: "6. Right to Terminate:", spaceBefore: 0 },
    {
      kind: "paragraph",
      text: "a) Any breach of these terms or misconduct will entitle the Company to terminate the employment immediately without liability.",
      spaceBefore: 2.5,
    },
    {
      kind: "paragraph",
      text: "b) Company reserves the right to terminate the employment of the Employee, with or without notice, subject to applicable laws, on any of the following grounds: performance-related deficiencies, misconduct or behavioral issues, attendance or disciplinary infractions, ethical or integrity violations, breach of legal or company policies, organizational or business exigencies, or unsatisfactory performance during the probationary period. Such termination shall be effected in accordance with the procedures prescribed under applicable employment laws and the Company's internal policies.",
      spaceBefore: 2.5,
    },
    {
      kind: "paragraph",
      text: "c) In the event of termination or layoff by the company before the completion of 30 working days, the employee will not be eligible for salary for the period worked.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "7. Compliance:", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "All employees are required to adhere strictly to company policies, attendance, and performance standards to remain eligible for salary processing.",
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "8. Confidentiality and Intellectual Property", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "a) You agree that you will not divulge any of the employer's confidential information or trade secrets to any person, whether during or after the termination of your employment.",
      spaceBefore: 2.5,
    },
    {
      kind: "bullet",
      prefix: "\u00b7",
      text: "You agree that you will not use, attempt to use, or assist another person in using any confidential information you may acquire during your employment in a manner that may cause loss to Aadhyra Innovations (Unit of Aadhyra Tech Vanta Pvt Ltd).",
      indent: 2,
      spaceBefore: 2.5,
    },
    { kind: "heading", text: "9. Absence without notice:", spaceBefore: 5 },
    {
      kind: "paragraph",
      text: "Any absence from duty without prior approval, or failure to return after the approved leave period (including any extension), will be considered as voluntary termination of employment without notice, unless you:",
      spaceBefore: 2.5,
    },
    {
      kind: "bullet",
      prefix: "\u00b7",
      text: "Return to work within three (3) days from the start of such absence, and",
      indent: 2,
      spaceBefore: 2.5,
    },
    {
      kind: "bullet",
      prefix: "\u00b7",
      text: "Provide a satisfactory explanation to the management for the unauthorized absence.",
      indent: 2,
      spaceBefore: 1.5,
    },
    { kind: "heading", text: "10. Probation Period", spaceBefore: 5 },
    { kind: "heading", text: "Clause Probation Period:", spaceBefore: 2.5 },
    {
      kind: "paragraph",
      text: "You will be on probation for a period of 6 (six) months from the date of your joining. During this period, your performance, conduct, and overall suitability for the role will be evaluated by the company.",
      spaceBefore: 2.5,
    },
  ];

  const page4: OfferTextBlock[] = [
    {
      kind: "paragraph",
      text: "2.1 Task-based payment: Stipend eligibility and the amount payable will be assessed on a task basis. The reporting manager will communicate task expectations and assessment criteria.",
      spaceBefore: 0,
    },
    {
      kind: "paragraph",
      text: "The training fee paid by the candidate towards the training program is strictly non-refundable under any circumstances, including voluntary withdrawal, discontinuation of the program, non-attendance, personal reasons, or termination due to violation of company policies.",
      spaceBefore: 3,
    },
    {
      kind: "paragraph",
      text: "By accepting this offer letter and making the payment, the candidate acknowledges and agrees to the above non-refundable policy.",
      spaceBefore: 3,
    },
    {
      kind: "paragraph",
      text: "The candidate is advised to read and understand all applicable terms and conditions before making the payment.",
      spaceBefore: 3,
    },
    {
      kind: "paragraph",
      text: "Upon successful completion of the probation period, your employment will be confirmed in writing. The company reserves the right to extend the probation period if your performance does not meet the required standards.",
      spaceBefore: 3,
    },
    {
      kind: "paragraph",
      text: "During the probation period, either party may terminate the employment by giving 30 days notice or salary in lieu of notice, as per company policy.",
      spaceBefore: 3,
    },
    { kind: "paragraph", text: "Acceptance", spaceBefore: 8 },
    {
      kind: "paragraph",
      text: "This Offer Letter was generated by the System. Not required for Any Physical Signature.",
      bold: true,
      spaceBefore: 3,
    },
    { kind: "paragraph", text: "With best wishes,", spaceBefore: 4 },
    { kind: "paragraph", text: "Yours Sincerely, For", spaceBefore: 3 },
    { kind: "paragraph", text: data.companyShortName, bold: true, spaceBefore: 3 },
    { kind: "paragraph", text: data.companyUnitLine, bold: true, spaceBefore: 1 },
    { kind: "paragraph", text: "Digitally signed by", spaceBefore: 3 },
    { kind: "paragraph", text: data.signatoryName, spaceBefore: 3 },
    { kind: "paragraph", text: data.signatoryTitle, spaceBefore: 1.5 },
    { kind: "paragraph", text: `P: ${data.companyPhone}`, spaceBefore: 3 },
    { kind: "paragraph", text: `E: ${data.companyEmail}`, spaceBefore: 1.5 },
  ];

  return [page2, page3, page4];
}
