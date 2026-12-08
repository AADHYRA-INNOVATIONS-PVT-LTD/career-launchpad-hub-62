import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ProgramType } from "@/types/internship";
import aadhyraLogoSrc from "@/assets/aadhyra-logo.png";
import aadhyraOfferLogoSrc from "@/assets/aadhyra-logo-offer.png";
import {
  getOfferLetterClausePages,
  resolveOfferLetterData,
  type OfferLetterParams,
  type OfferTextBlock,
} from "@/lib/offerLetterTemplate";
import {
  resolveCertificateData,
  type CertificateParams,
} from "@/lib/certificateTemplate";

const COMPANY_LEGAL_NAME = "(UNIT OF AADHYRA TECH VANTA PVT LTD)";
const BRAND_NAME = "AADHYRA INNOVATIONS";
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
let cachedOfferLogoDataUrl: string | null | undefined;

async function loadImageDataUrl(src: string): Promise<string | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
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
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function loadCompanyLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  const dataUrl = await loadImageDataUrl(aadhyraLogoSrc);
  cachedLogoDataUrl = dataUrl;
  return dataUrl;
}

async function loadOfferLetterLogoDataUrl(): Promise<string | null> {
  if (cachedOfferLogoDataUrl !== undefined) return cachedOfferLogoDataUrl;
  const dataUrl = await loadImageDataUrl(aadhyraOfferLogoSrc);
  cachedOfferLogoDataUrl = dataUrl;
  return dataUrl;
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

export interface InvoicePdfParams {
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
}

export async function buildInvoicePdf(params: InvoicePdfParams): Promise<jsPDF> {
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

  const safeAmount = Number.isFinite(Number(params.amountInr)) ? Number(params.amountInr) : 0;
  const parsedIssued = params.issuedAt ? new Date(params.issuedAt) : new Date();
  const safeIssuedDate = Number.isNaN(parsedIssued.getTime()) ? new Date() : parsedIssued;

  // Right side invoice meta + prominent SUCCESS pill
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK_NAVY);
  doc.text(`Invoice #: ${params.invoiceNumber}`, 196, 48, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(`Date: ${safeIssuedDate.toLocaleDateString("en-IN")}`, 196, 55, { align: "right" });
  if (params.razorpayPaymentId) {
    doc.text(`Payment ID: ${params.razorpayPaymentId}`, 196, 61, { align: "right" });
  }

  const badgeY = params.razorpayPaymentId ? 65 : 60;
  doc.setFillColor(...(isSuccess || normalizedStatus === "ADVANCE PAID" ? SUCCESS_BG : [254, 243, 199]));
  doc.setDrawColor(...(isSuccess || normalizedStatus === "ADVANCE PAID" ? SUCCESS_GREEN : ACCENT_GOLD));
  doc.roundedRect(148, badgeY, 48, 9, 2, 2, "FD");
  doc.setTextColor(...(isSuccess || normalizedStatus === "ADVANCE PAID" ? SUCCESS_GREEN : ACCENT_ORANGE));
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
        `Rs. ${safeAmount.toLocaleString("en-IN")}`,
      ],
    ],
    foot: [["", "", "Total Paid", `Rs. ${safeAmount.toLocaleString("en-IN")}`]],
    theme: "grid",
    headStyles: { fillColor: PRIMARY_BLUE, textColor: [255, 255, 255] },
    columnStyles: {
      2: { textColor: isSuccess || normalizedStatus === "ADVANCE PAID" ? SUCCESS_GREEN : DARK_NAVY, fontStyle: "bold" },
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
    `PAYMENT ${normalizedStatus}  -  Received Rs. ${safeAmount.toLocaleString("en-IN")} towards ${params.programTitle}`,
    105,
    afterTableY + 15,
    { align: "center" },
  );

  // Highlighted non-refundable policy notice
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(253, 186, 116);
  doc.roundedRect(14, afterTableY + 23, 182, 10, 2, 2, "FD");
  doc.setTextColor(154, 52, 18);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Note: Any circumstances the amount will not be refunded.", 105, afterTableY + 29.5, { align: "center" });

  drawFooter(
    doc,
    "Note: Any circumstances the amount will not be refunded. Stipend & FTE are performance-based.",
  );
  return doc;
}

export async function downloadInvoicePdf(params: InvoicePdfParams) {
  const doc = await buildInvoicePdf(params);
  doc.save(`Invoice_${params.invoiceNumber}.pdf`);
}

function drawOfferLetterFrame(doc: jsPDF) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.45);
  doc.rect(12, 12, 186, 273);
}

function renderOfferBlocksPage(doc: jsPDF, blocks: OfferTextBlock[]) {
  doc.addPage();
  drawOfferLetterFrame(doc);
  doc.setTextColor(0, 0, 0);

  const leftX = 20;
  const maxWidth = 170;
  const lineHeight = 4.7;
  let y = 24;

  for (const block of blocks) {
    y += block.spaceBefore ?? 0;

    if (block.kind === "heading") {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      const lines = doc.splitTextToSize(block.text, maxWidth);
      doc.text(lines, leftX, y);
      y += lines.length * lineHeight;
      continue;
    }

    if (block.kind === "bullet") {
      const indent = block.indent ?? 0;
      const bulletX = leftX + indent;
      const textX = bulletX + 4.5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      if (block.prefix === "-") {
        doc.setFillColor(0, 0, 0);
        doc.circle(bulletX + 1.2, y - 1.1, 0.85, "F");
      } else {
        doc.text(block.prefix, bulletX, y);
      }
      const lines = doc.splitTextToSize(block.text, maxWidth - indent - 4.5);
      doc.text(lines, textX, y);
      y += lines.length * lineHeight;
      continue;
    }

    const indent = block.indent ?? 0;
    doc.setFont("helvetica", block.bold ? "bold" : "normal");
    doc.setFontSize(10.5);
    const lines = doc.splitTextToSize(block.text, maxWidth - indent);
    doc.text(lines, leftX + indent, y);
    y += lines.length * lineHeight;
  }
}

export async function buildOfferLetterPdf(params: OfferLetterParams): Promise<jsPDF> {
  const logoDataUrl = await loadOfferLetterLogoDataUrl();
  const data = resolveOfferLetterData(params);
  const [page2, page3, page4] = getOfferLetterClausePages(data);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Page 1
  drawOfferLetterFrame(doc);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", 82, 17, 46, 46);
    } catch {
      // Skip logo if canvas conversion fails in restricted contexts
    }
  }

  doc.setTextColor(29, 102, 193);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  doc.text(data.companyShortName, 105, 71, { align: "center" });

  doc.setFontSize(9.5);
  doc.text(data.companyUnitLine, 105, 77, { align: "center" });

  doc.setTextColor(234, 118, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Email: ${data.companyEmail} | Contact: ${data.companyPhone}`, 105, 83.5, { align: "center" });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(20, 89, 190, 89);

  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("INTERNSHIP OFFER LETTER", 105, 97.5, { align: "center" });

  doc.setFontSize(10.5);
  doc.text(data.companyShortName, 20, 107);
  doc.setFontSize(9);
  doc.text(data.companyUnitLine, 20, 112.5);
  doc.setFontSize(10.5);
  doc.text("OFFER LETTER", 20, 119);

  doc.setFont("helvetica", "normal");
  let y = 128;
  const lineHeight = 5.2;
  const writeLine = (text: string, gapAfter = 2.2) => {
    const wrapped = doc.splitTextToSize(text, 170);
    doc.text(wrapped, 20, y);
    y += wrapped.length * lineHeight + gapAfter;
  };

  writeLine(`Name: ${data.internName}`);
  writeLine(`Employee ID: ${data.employeeId}`);
  writeLine(`Email Address: ${data.email}`);
  writeLine(`Phone Number: ${data.phoneNumber}`);
  writeLine(`Address: ${data.address}`, 6);

  writeLine(`Dear ${data.internName},`, 1.5);
  writeLine(`I am pleased to offer employment on behalf of ${data.companyLegalName}`, 1.2);
  writeLine("on the following terms and conditions. Please read this letter carefully.", 2.2);
  writeLine(`Designation: ${data.designation}`, 4.5);
  writeLine(`Date of Joining: ${data.dateOfJoining}`, 2.2);
  writeLine(`Location: ${data.location}`, 0);

  // Pages 2, 3, and 4
  renderOfferBlocksPage(doc, page2);
  renderOfferBlocksPage(doc, page3);
  renderOfferBlocksPage(doc, page4);

  return doc;
}

export async function downloadOfferLetterPdf(params: OfferLetterParams) {
  const doc = await buildOfferLetterPdf(params);
  doc.save(`OfferLetter_${params.internCode}.pdf`);
}

export async function buildIdCardPdf(params: {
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
}): Promise<jsPDF> {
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
  doc.text(BRAND_NAME, headerTextX, 9.5);
  doc.setTextColor(219, 234, 254);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.2);
  doc.text(COMPANY_LEGAL_NAME, headerTextX, 14.3);
  doc.setTextColor(...ACCENT_GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.2);
  doc.text(BRAND_TAGLINE, headerTextX, 19.2);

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

  // Intern details
  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text(params.internName || "Intern Name", 43, 34);

  doc.setFontSize(8.2);
  doc.setTextColor(...ACCENT_ORANGE);
  doc.text(
    isHr
      ? "HR INTERNSHIP PROGRAM"
      : params.specialization
      ? `SOFTWARE INTERN — ${params.specialization.toUpperCase()}`
      : "SOFTWARE INTERNSHIP PROGRAM",
    43,
    40,
  );

  doc.setTextColor(...DARK_NAVY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  let detailY = 45.5;
  doc.text(`Intern ID: ${params.internCode}`, 43, detailY);
  detailY += 4.9;
  doc.text(`Card Ref: ${params.docNumber}`, 43, detailY);
  detailY += 4.9;
  doc.text(`Cohort: ${params.batchName}`, 43, detailY);
  detailY += 4.9;
  doc.text(`Valid Until: ${params.validUntil}`, 43, detailY);
  if (params.mobile) {
    detailY += 4.9;
    doc.text(`Phone: ${params.mobile}`, 43, detailY);
  }
  if (params.city) {
    detailY += 4.9;
    doc.text(`Location: ${params.city}`, 43, detailY);
  }
  if (params.bloodGroup) {
    detailY += 4.9;
    doc.text(`Blood Group: ${params.bloodGroup}`, 43, detailY);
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

  return doc;
}

export async function downloadIdCardPdf(params: Parameters<typeof buildIdCardPdf>[0]) {
  const doc = await buildIdCardPdf(params);
  doc.save(`ID_Card_${params.internCode}.pdf`);
}

function drawCertificateQrMatrix(doc: jsPDF, x: number, y: number, size: number, seedText: string) {
  const cells = 21;
  const cell = size / cells;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(15, 39, 71);
  doc.setLineWidth(0.35);
  doc.rect(x - 1.2, y - 1.2, size + 2.4, size + 2.4, "FD");

  const drawFinder = (fx: number, fy: number) => {
    doc.setFillColor(0, 0, 0);
    doc.rect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell, "F");
    doc.setFillColor(255, 255, 255);
    doc.rect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell, "F");
    doc.setFillColor(0, 0, 0);
    doc.rect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell, "F");
  };

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  doc.setFillColor(0, 0, 0);
  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      const inTopLeft = row < 8 && col < 8;
      const inTopRight = row < 8 && col >= cells - 8;
      const inBottomLeft = row >= cells - 8 && col < 8;
      const inCenterBadge = row >= 8 && row <= 12 && col >= 8 && col <= 12;
      if (inTopLeft || inTopRight || inBottomLeft || inCenterBadge) continue;

      hash ^= row * 31 + col * 17;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 2 === 0) {
        doc.rect(x + col * cell, y + row * cell, cell, cell, "F");
      }
    }
  }

  // Small centered AI badge inside QR
  doc.setFillColor(255, 255, 255);
  doc.rect(x + 8 * cell, y + 8 * cell, 5 * cell, 5 * cell, "F");
  doc.setTextColor(11, 36, 91);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.text("AI", x + size / 2, y + size / 2 + 1.1, { align: "center" });
}

export async function buildCertificatePdf(params: CertificateParams): Promise<jsPDF> {
  const logoDataUrl = await loadCompanyLogoDataUrl();
  const data = resolveCertificateData(params);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  const CERT_NAVY: [number, number, number] = [15, 39, 71];
  const CERT_GOLD: [number, number, number] = [212, 162, 55];
  const CERT_GOLD_SOFT: [number, number, number] = [229, 184, 75];
  const CERT_CORNER_BLUE: [number, number, number] = [11, 50, 97];

  // Clean off-white background
  doc.setFillColor(251, 252, 254);
  doc.rect(0, 0, w, h, "F");

  // Subtle geometric border frame
  doc.setDrawColor(...CERT_GOLD);
  doc.setLineWidth(1.1);
  doc.rect(18, 17, w - 36, h - 34);

  doc.setLineWidth(0.6);
  doc.setLineDashPattern([1.2, 1.4], 0);
  doc.rect(20.5, 19.5, w - 41, h - 39);
  doc.setLineDashPattern([], 0);

  // Top-right corner geometric blue + gold ribbon & parallel lines
  doc.setFillColor(...CERT_GOLD);
  doc.rect(w - 118, 4.5, 42, 1.6, "F");
  doc.rect(w - 118, 8.2, 42, 1.6, "F");
  doc.rect(w - 118, 12, 42, 1.6, "F");
  doc.rect(w - 18, 72, 1.6, 48, "F");
  doc.rect(w - 14.2, 72, 1.6, 48, "F");
  doc.rect(w - 10.4, 72, 1.6, 48, "F");

  doc.setFillColor(...CERT_CORNER_BLUE);
  doc.triangle(w - 76, 0, w, 0, w, 76, "F");
  doc.setDrawColor(...CERT_GOLD);
  doc.setLineWidth(1.8);
  doc.line(w - 76, 0, w, 76);
  doc.setLineWidth(1.1);
  doc.line(w - 60, 0, w, 60);

  // Bottom-left corner geometric blue + gold ribbon & parallel lines
  doc.setFillColor(...CERT_GOLD);
  doc.rect(76, h - 6.1, 42, 1.6, "F");
  doc.rect(76, h - 9.8, 42, 1.6, "F");
  doc.rect(76, h - 13.6, 42, 1.6, "F");
  doc.rect(16.4, h - 120, 1.6, 48, "F");
  doc.rect(12.6, h - 120, 1.6, 48, "F");
  doc.rect(8.8, h - 120, 1.6, 48, "F");

  doc.setFillColor(...CERT_CORNER_BLUE);
  doc.triangle(0, h - 76, 0, h, 76, h, "F");
  doc.setDrawColor(...CERT_GOLD);
  doc.setLineWidth(1.8);
  doc.line(0, h - 76, 76, h);
  doc.setLineWidth(1.1);
  doc.line(0, h - 60, 60, h);

  // Top-left logo + CIN
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", 30, 26, 36, 36);
    } catch {
      // Ignore logo decode failures in headless contexts
    }
  }
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(`CIN: ${data.cinNumber}`, 36, 84);

  // Top-center branding & title
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("AADHYRA INNOVATIONS", w / 2, 34, { align: "center" });

  doc.setDrawColor(...CERT_NAVY);
  doc.setLineWidth(0.4);
  doc.line(68, 40.5, 102, 40.5);
  doc.line(w - 102, 40.5, w - 68, 40.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("UNIT OF AADHYRA TECH VANTA PVT LTD", w / 2, 41.8, { align: "center" });

  // Tagline dark pill
  doc.setFillColor(...CERT_NAVY);
  doc.roundedRect(w / 2 - 42, 46.5, 84, 7.5, 3.7, 3.7, "F");
  doc.setTextColor(...CERT_GOLD_SOFT);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("INNOVATE  -  INTEGRATE  -  ELEVATE", w / 2, 51.6, { align: "center" });

  // CERTIFICATE OF COMPLETION
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("times", "bold");
  doc.setFontSize(34);
  doc.text("CERTIFICATE", w / 2, 68, { align: "center" });

  doc.setFont("times", "normal");
  doc.setFontSize(14);
  doc.text("OF COMPLETION", w / 2, 76.5, { align: "center" });

  doc.setFontSize(11.5);
  doc.text("This is to certify that", w / 2, 85, { align: "center" });

  // Top-right QR verification box + label
  drawCertificateQrMatrix(doc, w - 58, 39, 26, data.verifyUrl);
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("times", "italic");
  doc.setFontSize(8.5);
  doc.text("Verify Certificate", w - 45, 70.5, { align: "center" });

  // Recipient Name above gold horizontal line
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("times", "bold");
  doc.setFontSize(22);
  doc.text(data.holderName, w / 2, 107, { align: "center" });

  doc.setDrawColor(...CERT_GOLD);
  doc.setLineWidth(0.9);
  doc.line(w / 2 - 62, 111.5, w / 2 + 62, 111.5);

  doc.setTextColor(196, 150, 52);
  doc.setFont("times", "normal");
  doc.setFontSize(11);
  doc.text("has successfully completed the", w / 2, 119.5, { align: "center" });

  // Pill selector: [ ] Internship   [ ] Project   [ ] Course
  const pillW = 122;
  const pillH = 10;
  const pillX = w / 2 - pillW / 2;
  const pillY = 124;
  doc.setFillColor(255, 253, 245);
  doc.setDrawColor(...CERT_GOLD_SOFT);
  doc.setLineWidth(0.75);
  doc.roundedRect(pillX, pillY, pillW, pillH, 5, 5, "FD");

  const options: Array<{ key: "internship" | "project" | "course"; label: string; offsetX: number }> = [
    { key: "internship", label: "Internship", offsetX: pillX + 9 },
    { key: "project", label: "Project", offsetX: pillX + 52 },
    { key: "course", label: "Course", offsetX: pillX + 92 },
  ];

  for (const opt of options) {
    const isChecked = data.checkedCategories.includes(opt.key);
    const boxY = pillY + 2.6;
    doc.setDrawColor(15, 39, 71);
    doc.setLineWidth(0.5);
    doc.setFillColor(isChecked ? 15 : 255, isChecked ? 39 : 255, isChecked ? 71 : 255);
    doc.roundedRect(opt.offsetX, boxY, 4.8, 4.8, 1, 1, "FD");

    if (isChecked) {
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.7);
      doc.line(opt.offsetX + 1.1, boxY + 2.5, opt.offsetX + 2.0, boxY + 3.5);
      doc.line(opt.offsetX + 2.0, boxY + 3.5, opt.offsetX + 3.8, boxY + 1.3);
    }

    doc.setTextColor(...CERT_NAVY);
    doc.setFont("times", "italic");
    doc.setFontSize(10.5);
    doc.text(opt.label, opt.offsetX + 7, pillY + 6.7);
  }

  // Period and appreciation text
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("times", "italic");
  doc.setFontSize(11);
  doc.text(
    `During the period from  ${data.startDateFormatted}  to  ${data.endDateFormatted} .`,
    w / 2,
    143,
    { align: "center" },
  );
  doc.text(
    "We appreciate your dedication, hard work and valuable contribution to our",
    w / 2,
    149.5,
    { align: "center" },
  );
  doc.text(
    "team. We wish you all the best for your future endeavours.",
    w / 2,
    155.5,
    { align: "center" },
  );

  // Footer Left: Signature
  doc.setTextColor(37, 79, 136);
  doc.setFont("times", "italic");
  doc.setFontSize(15);
  doc.text(data.signatoryName, 79, 169, { align: "center" });

  doc.setDrawColor(...CERT_GOLD);
  doc.setLineWidth(0.5);
  doc.line(58, 171.5, 100, 171.5);

  doc.setTextColor(...CERT_NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(data.signatoryName, 79, 177, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(data.signatoryTitle, 79, 182, { align: "center" });

  // Footer Center: Gold Seal & Ribbons
  const sealX = w / 2;
  const sealY = 171;
  doc.setFillColor(235, 198, 105);
  doc.triangle(sealX - 4.5, sealY + 4, sealX - 8, sealY + 16, sealX - 1.5, sealY + 12.5, "F");
  doc.triangle(sealX + 4.5, sealY + 4, sealX + 8, sealY + 16, sealX + 1.5, sealY + 12.5, "F");
  doc.setFillColor(...CERT_GOLD);
  doc.circle(sealX, sealY, 8.5, "F");
  doc.setFillColor(246, 217, 130);
  doc.circle(sealX, sealY, 6.2, "F");
  doc.setDrawColor(186, 138, 34);
  doc.setLineWidth(0.35);
  doc.circle(sealX, sealY, 8.5, "S");

  // Footer Right: Certificate ID Pill
  const idPillW = 76;
  const idPillX = w - 102;
  doc.setFillColor(255, 253, 245);
  doc.setDrawColor(...CERT_GOLD_SOFT);
  doc.setLineWidth(0.75);
  doc.roundedRect(idPillX, 171, idPillW, 10.5, 5.2, 5.2, "FD");
  doc.setTextColor(...CERT_NAVY);
  doc.setFont("times", "italic");
  doc.setFontSize(9.5);
  doc.text(`Certificate ID : ${data.certificateId}`, idPillX + 5, 177.5);

  return doc;
}

export async function downloadCertificatePdf(params: CertificateParams) {
  const doc = await buildCertificatePdf(params);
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
