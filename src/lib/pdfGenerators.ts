import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ProgramType } from "@/types/internship";
import aadhyraLogoSrc from "@/assets/aadhyra-logo.png";

const COMPANY_LEGAL_NAME = "AADHYRA TECH VANTA PRIVATE LIMITED";
const BRAND_NAME = "AADHYRA INNOVATIONS PVT LTD";
const BRAND_TAGLINE = "INNOVATE  •  INTEGRATE  •  ELEVATE";
const COMPANY_ADDRESS =
  "53 (new no.6), 1st cross road, 22nd Main Rd, Marenahalli, 2nd Phase, J. P. Nagar, Bengaluru, Karnataka 560041";
const COMPANY_CONTACT = "Email: aadhyrainnovations@gmail.com | Phone: +91 81519 74736 | Web: aadhyrainnovations.in";

const PRIMARY_BLUE: [number, number, number] = [11, 36, 91];
const CYAN_BLUE: [number, number, number] = [2, 132, 199];
const ACCENT_ORANGE: [number, number, number] = [234, 88, 12];
const ACCENT_GOLD: [number, number, number] = [245, 158, 11];
const DARK_NAVY: [number, number, number] = [11, 26, 65];
const MUTED_GRAY: [number, number, number] = [101, 117, 139];
const SUCCESS_GREEN: [number, number, number] = [21, 128, 61];
const SUCCESS_BG: [number, number, number] = [220, 252, 231];

let cachedLogoDataUrl: string | null | undefined;

async function loadCompanyLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  if (typeof window === "undefined" || typeof document === "undefined") {
    cachedLogoDataUrl = null;
    return null;
  }

  return await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 2000);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 256;
        canvas.height = img.naturalHeight || 256;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        cachedLogoDataUrl = dataUrl;
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = aadhyraLogoSrc;
  });
}

function drawHeaderBanner(doc: jsPDF, title: string, subtitle: string, logoDataUrl?: string | null) {
  doc.setFillColor(...PRIMARY_BLUE);
  doc.rect(0, 0, 210, 34, "F");
  doc.setFillColor(...CYAN_BLUE);
  doc.rect(0, 34, 120, 2, "F");
  doc.setFillColor(...ACCENT_ORANGE);
  doc.rect(120, 34, 90, 2, "F");

  let textX = 14;
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(14, 4, 26, 26, 3, 3, "F");
      doc.addImage(logoDataUrl, "PNG", 15.5, 5.5, 23, 23);
      textX = 45;
    } catch {
      textX = 14;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(BRAND_NAME, textX, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(COMPANY_LEGAL_NAME, textX, 19);

  doc.setTextColor(...ACCENT_GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(BRAND_TAGLINE, textX, 24.5);

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(subtitle, textX, 30);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(title, 196, 19, { align: "right" });
}

function drawFooter(doc: jsPDF, extraNote?: string) {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(225, 231, 239);
  doc.line(14, pageHeight - 24, 196, pageHeight - 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_GRAY);
  doc.text(COMPANY_ADDRESS, 14, pageHeight - 18);
  doc.text(COMPANY_CONTACT, 14, pageHeight - 13);
  if (extraNote) {
    doc.text(extraNote, 14, pageHeight - 8);
  }
}

export async function downloadInvoicePdf(params: {
  invoiceNumber: string;
  issuedAt: string;
  internName: string;
  internEmail: string;
  internMobile?: string;
  internCode?: string;
  college?: string;
  city?: string;
  programTitle: string;
  amountInr: number;
  razorpayPaymentId?: string | null;
  paymentMode?: string;
  paymentStatus?: string;
}) {
  const logoDataUrl = await loadCompanyLogoDataUrl();
  const doc = new jsPDF();
  drawHeaderBanner(doc, "TAX / FEE INVOICE", "Official Enrollment Receipt", logoDataUrl);

  const normalizedStatus = (params.paymentStatus || "SUCCESS").toUpperCase();
  const isSuccess = normalizedStatus === "SUCCESS" || normalizedStatus === "PAID" || normalizedStatus === "COMPLETED";

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Billed To:", 14, 48);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  let leftY = 55;
  doc.text(params.internName || "Intern", 14, leftY);
  leftY += 6;
  doc.text(params.internEmail || "-", 14, leftY);
  if (params.internMobile) {
    leftY += 6;
    doc.text(`Mobile: ${params.internMobile}`, 14, leftY);
  }
  if (params.college) {
    leftY += 6;
    doc.text(`Institution: ${params.college}`, 14, leftY);
  }
  if (params.city) {
    leftY += 6;
    doc.text(`City: ${params.city}`, 14, leftY);
  }
  if (params.internCode) {
    leftY += 6;
    doc.text(`Intern ID: ${params.internCode}`, 14, leftY);
  }

  // Right side invoice meta + prominent SUCCESS pill
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK_NAVY);
  doc.text(`Invoice #: ${params.invoiceNumber}`, 196, 48, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(`Date: ${new Date(params.issuedAt).toLocaleDateString("en-IN")}`, 196, 55, { align: "right" });
  if (params.razorpayPaymentId) {
    doc.text(`Payment ID: ${params.razorpayPaymentId}`, 196, 61, { align: "right" });
  }

  const badgeY = params.razorpayPaymentId ? 65 : 60;
  doc.setFillColor(...(isSuccess ? SUCCESS_BG : [254, 243, 199]));
  doc.setDrawColor(...(isSuccess ? SUCCESS_GREEN : ACCENT_GOLD));
  doc.roundedRect(148, badgeY, 48, 9, 2, 2, "FD");
  doc.setTextColor(...(isSuccess ? SUCCESS_GREEN : ACCENT_ORANGE));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`STATUS: ${normalizedStatus}`, 172, badgeY + 6, { align: "center" });

  const tableStartY = Math.max(86, leftY + 12);
  autoTable(doc, {
    startY: tableStartY,
    head: [["Program / Description", "Payment Mode", "Status", "Amount (INR)"]],
    body: [
      [
        params.programTitle,
        params.paymentMode || "Online / Razorpay Verified",
        normalizedStatus,
        `Rs. ${params.amountInr.toLocaleString("en-IN")}`,
      ],
    ],
    foot: [["", "", "Total Paid", `Rs. ${params.amountInr.toLocaleString("en-IN")}`]],
    theme: "grid",
    headStyles: { fillColor: PRIMARY_BLUE, textColor: [255, 255, 255] },
    columnStyles: {
      2: { textColor: isSuccess ? SUCCESS_GREEN : DARK_NAVY, fontStyle: "bold" },
    },
    footStyles: { fillColor: [243, 245, 247], textColor: DARK_NAVY, fontStyle: "bold" },
  });

  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  doc.setFillColor(...SUCCESS_BG);
  doc.roundedRect(14, afterTableY + 8, 182, 11, 2, 2, "F");
  doc.setTextColor(...SUCCESS_GREEN);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(
    `PAYMENT ${normalizedStatus}  —  Received Rs. ${params.amountInr.toLocaleString("en-IN")} towards ${params.programTitle}`,
    105,
    afterTableY + 15,
    { align: "center" },
  );

  drawFooter(
    doc,
    "Note: Enrollment fees cover training/evaluation infrastructure and are non-refundable. Stipend & FTE are performance-based.",
  );
  doc.save(`Invoice_${params.invoiceNumber}.pdf`);
}

export function downloadOfferLetterPdf(params: {
  docNumber: string;
  internName: string;
  internCode: string;
  programType: ProgramType;
  specialization?: string;
  startDate: string;
  endDate: string;
  issuedAt: string;
  email?: string;
  mobile?: string;
  qualification?: string;
  college?: string;
  city?: string;
}) {
  const doc = new jsPDF();
  const isHr = params.programType === "hr";
  const roleTitle = isHr
    ? "HR Intern (Talent Acquisition & Operations)"
    : params.specialization
    ? `Software Intern — ${params.specialization}`
    : "Software Engineering Intern";
  const durationText = isHr ? "30 Days" : "6 Months";
  const stipendText = isHr
    ? "Performance-based stipend opportunity up to Rs. 20,000 - Rs. 30,000 (awarded subject to milestone verification & admin approval)."
    : "Performance-based stipend opportunity up to Rs. 20,000 (awarded subject to attendance, assignment evaluation & project verification).";

  drawHeaderBanner(doc, "OFFER LETTER", `Ref: ${params.docNumber}`);

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text(`Date: ${new Date(params.issuedAt).toLocaleDateString("en-IN")}`, 14, 46);
  doc.text(`Intern ID: ${params.internCode}`, 196, 46, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Dear ${params.internName},`, 14, 58);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  const intro = doc.splitTextToSize(
    `We are pleased to offer you an internship position as ${roleTitle} at ${BRAND_NAME} (a brand of ${COMPANY_LEGAL_NAME}). Your engagement is scheduled from ${params.startDate} to ${params.endDate} (${durationText}).`,
    182,
  );
  doc.text(intro, 14, 68);

  const tableRows: Array<[string, string]> = [
    ["Intern Name", params.internName],
    ...(params.email ? [["Email Address", params.email] as [string, string]] : []),
    ...(params.mobile ? [["Mobile Number", params.mobile] as [string, string]] : []),
    ...(params.qualification ? [["Qualification", params.qualification] as [string, string]] : []),
    ...(params.college ? [["College / Institution", params.college] as [string, string]] : []),
    ...(params.city ? [["City", params.city] as [string, string]] : []),
    ["Assigned Intern ID", params.internCode],
    ["Program Track", isHr ? "HR Internship Program (30 Days)" : "Software Internship Program (6 Months)"],
    ...(params.specialization && !isHr ? [["Selected Course", params.specialization] as [string, string]] : []),
    ["Duration", `${durationText} (${params.startDate} to ${params.endDate})`],
    ["Deliverables", "Offer Letter, Official ID Card, Verified Completion Certificate"],
    ["Stipend Opportunity", stipendText],
    ["FTE Conversion", "Performance-based Full-Time Employment consideration upon merit evaluation and management approval."],
  ];

  autoTable(doc, {
    startY: 90,
    head: [["Engagement Parameter", "Details"]],
    body: tableRows,
    theme: "striped",
    headStyles: { fillColor: PRIMARY_BLUE },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 55 } },
    styles: { fontSize: 9.5, cellPadding: 2.5 },
  });

  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 185;
  const noteLines = doc.splitTextToSize(
    "Important Policy Notice: All stipend and FTE conversion opportunities are strictly performance-based and depend on verified completion of assigned tasks/projects and management approval. Completion of the program entitles you to an Official Completion Certificate upon verification.",
    182,
  );
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_GRAY);
  doc.text(noteLines, 14, afterTableY + 9);

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Authorized Signatory", 14, Math.min(256, afterTableY + 34));
  doc.setFont("helvetica", "normal");
  doc.text(`Director, ${COMPANY_LEGAL_NAME}`, 14, Math.min(262, afterTableY + 40));

  drawFooter(doc, `Verify credentials at https://aadhyrainnovations.in/verify`);
  doc.save(`OfferLetter_${params.internCode}.pdf`);
}

export async function downloadIdCardPdf(params: {
  docNumber: string;
  internName: string;
  internCode: string;
  programType: ProgramType;
  specialization?: string;
  batchName: string;
  validUntil: string;
  mobile?: string | null;
  email?: string | null;
  college?: string | null;
  city?: string | null;
  bloodGroup?: string | null;
  photoDataUrl?: string | null;
}) {
  const logoDataUrl = await loadCompanyLogoDataUrl();
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: [95, 145] });
  const isHr = params.programType === "hr";

  // Crisp light background card framed in company navy & cyan theme
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, 145, 95, "F");

  // Top themed header (Navy -> Cyan + Orange/Gold swoosh stripe)
  doc.setFillColor(...PRIMARY_BLUE);
  doc.rect(0, 0, 145, 23, "F");
  doc.setFillColor(...CYAN_BLUE);
  doc.rect(0, 23, 85, 1.8, "F");
  doc.setFillColor(...ACCENT_ORANGE);
  doc.rect(85, 23, 60, 1.8, "F");

  // Company Logo card on left
  let headerTextX = 8;
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(6, 3, 17, 17, 2, 2, "F");
      doc.addImage(logoDataUrl, "PNG", 7, 4, 15, 15);
      headerTextX = 26;
    } catch {
      headerTextX = 8;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(BRAND_NAME, headerTextX, 10);
  doc.setTextColor(...ACCENT_GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text(BRAND_TAGLINE, headerTextX, 15);
  doc.setTextColor(219, 234, 254);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text(COMPANY_LEGAL_NAME, headerTextX, 19.5);

  // Right-side ID badge pill
  doc.setFillColor(...ACCENT_ORANGE);
  doc.roundedRect(111, 6, 28, 7.5, 1.5, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("OFFICIAL INTERN ID", 125, 11, { align: "center" });

  // Photo box with cyan/navy border (uses uploaded photo if present, falls back to initials badge)
  doc.setFillColor(225, 231, 239);
  doc.setDrawColor(...CYAN_BLUE);
  doc.setLineWidth(0.7);
  doc.roundedRect(8, 29, 30, 34, 2.5, 2.5, "FD");

  let photoRendered = false;
  if (params.photoDataUrl) {
    try {
      const imgFormat = params.photoDataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
      doc.addImage(params.photoDataUrl, imgFormat, 8.6, 29.6, 28.8, 32.8);
      photoRendered = true;
    } catch {
      photoRendered = false;
    }
  }

  if (!photoRendered) {
    doc.setTextColor(...PRIMARY_BLUE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    const initials = params.internName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase() || "")
      .join("");
    doc.text(initials || "AI", 23, 49, { align: "center" });
  }

  if (params.bloodGroup) {
    doc.setTextColor(...ACCENT_ORANGE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(`Blood: ${params.bloodGroup}`, 23, 69, { align: "center" });
  }

  // Intern details
  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text(params.internName || "Intern Name", 43, 34);

  doc.setFontSize(8.2);
  doc.setTextColor(...ACCENT_ORANGE);
  doc.text(
    isHr
      ? "HR INTERNSHIP PROGRAM (30 DAYS)"
      : params.specialization
      ? `SOFTWARE INTERN — ${params.specialization.toUpperCase()}`
      : "SOFTWARE INTERNSHIP PROGRAM (6 MONTHS)",
    43,
    40,
  );

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  let detailY = 47;
  doc.text(`Intern ID: ${params.internCode}`, 43, detailY);
  detailY += 5.5;
  doc.text(`Card Ref: ${params.docNumber}`, 43, detailY);
  detailY += 5.5;
  doc.text(`Cohort: ${params.batchName}`, 43, detailY);
  detailY += 5.5;
  doc.text(`Valid Until: ${params.validUntil}`, 43, detailY);
  if (params.mobile) {
    detailY += 5.5;
    doc.text(`Phone: ${params.mobile}`, 43, detailY);
  }
  if (params.city) {
    detailY += 5.5;
    doc.text(`Location: ${params.city}`, 43, detailY);
  }

  // Bottom bar matching brand navy & gold/cyan
  doc.setFillColor(...PRIMARY_BLUE);
  doc.rect(0, 81, 145, 14, "F");
  doc.setTextColor(...ACCENT_GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.text(BRAND_TAGLINE, 72.5, 86, { align: "center" });
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.text("Verify at: aadhyrainnovations.in/verify", 8, 91);
  doc.text("Bengaluru | +91 81519 74736", 137, 91, { align: "right" });

  doc.save(`ID_Card_${params.internCode}.pdf`);
}

export function downloadCertificatePdf(params: {
  certificateId: string;
  holderName: string;
  programTitle: string;
  issueDate: string;
  certificateType?: string;
}) {
  const doc = new jsPDF({ orientation: "landscape" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Outer borders
  doc.setDrawColor(...PRIMARY_BLUE);
  doc.setLineWidth(3);
  doc.rect(10, 10, w - 20, h - 20);
  doc.setDrawColor(...ACCENT_ORANGE);
  doc.setLineWidth(0.8);
  doc.rect(14, 14, w - 28, h - 28);

  doc.setTextColor(...PRIMARY_BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(COMPANY_LEGAL_NAME, w / 2, 32, { align: "center" });

  doc.setTextColor(...ACCENT_ORANGE);
  doc.setFontSize(10);
  doc.text(`${BRAND_NAME} — VERIFIED CREDENTIAL`, w / 2, 40, { align: "center" });

  doc.setTextColor(...DARK_NAVY);
  doc.setFontSize(28);
  doc.text(
    params.certificateType === "internship" ? "Certificate of Internship Completion" : "Certificate of Completion",
    w / 2,
    60,
    { align: "center" },
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(...MUTED_GRAY);
  doc.text("This is to certify that", w / 2, 76, { align: "center" });

  doc.setTextColor(...PRIMARY_BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text(params.holderName, w / 2, 92, { align: "center" });

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  const bodyLines = doc.splitTextToSize(
    `has successfully completed the ${params.programTitle} under ${BRAND_NAME}, fulfilling all required deliverables and evaluations.`,
    210,
  );
  doc.text(bodyLines, w / 2, 108, { align: "center" });

  doc.setDrawColor(180, 190, 210);
  doc.line(42, 155, 102, 155);
  doc.line(w - 102, 155, w - 42, 155);

  doc.setFontSize(10);
  doc.setTextColor(...MUTED_GRAY);
  doc.text(`Issue Date: ${new Date(params.issueDate).toLocaleDateString("en-IN")}`, 72, 163, { align: "center" });
  doc.text(`Director, ${BRAND_NAME}`, w - 72, 163, { align: "center" });

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Certificate ID: ${params.certificateId}`, w / 2, 178, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED_GRAY);
  doc.text(`Verify online at: https://aadhyrainnovations.in/verify?id=${encodeURIComponent(params.certificateId)}`, w / 2, 185, {
    align: "center",
  });

  doc.save(`Certificate_${params.certificateId}.pdf`);
}

export function downloadReportPdf(title: string, headers: string[], rows: Array<Array<string | number>>, filename: string) {
  const doc = new jsPDF({ orientation: "landscape" });
  drawHeaderBanner(doc, title.toUpperCase(), `Generated ${new Date().toLocaleString("en-IN")}`);
  autoTable(doc, {
    startY: 42,
    head: [headers],
    body: rows.map((r) => r.map((cell) => String(cell ?? "-"))),
    theme: "grid",
    headStyles: { fillColor: PRIMARY_BLUE },
    styles: { fontSize: 8.5 },
  });
  drawFooter(doc);
  doc.save(`${filename}.pdf`);
}
