import { describe, it, expect } from "vitest";
import { buildIdCardPdf, buildInvoicePdf, buildOfferLetterPdf } from "@/lib/pdfGenerators";
import { formatOfferDate, resolveOfferLetterData } from "@/lib/offerLetterTemplate";

const decodePdfText = (page: string[]) =>
  page.join("\n").replace(/\\\(/g, "(").replace(/\\\)/g, ")");

describe("Offer Letter generation", () => {
  it("formats dates to DD-MM-YYYY and resolves intern data", () => {
    expect(formatOfferDate("2026-11-25")).toBe("25-11-2026");

    const resolved = resolveOfferLetterData({
      docNumber: "OFR-AI1001012",
      internName: "Srinivasan.V",
      internCode: "AI1001012",
      programType: "software",
      specialization: "Java Full Stack Developer",
      startDate: "2026-11-25",
      endDate: "2027-05-24",
      issuedAt: "2026-11-25T00:00:00.000Z",
      email: "srinivenkat1213@gmail.com",
      mobile: "9080159523",
      city: "Bengaluru",
      address: "46 Murugan Kovil Street Nemili, Sriperumbudur, Kanchipuram, 602105",
    });

    expect(resolved.internName).toBe("Srinivasan.V");
    expect(resolved.employeeId).toBe("AI1001012");
    expect(resolved.email).toBe("srinivenkat1213@gmail.com");
    expect(resolved.phoneNumber).toBe("9080159523");
    expect(resolved.address).toBe("46 Murugan Kovil Street Nemili, Sriperumbudur, Kanchipuram, 602105");
    expect(resolved.designation).toBe("Java Full Stack Developer Intern Trainee");
    expect(resolved.dateOfJoining).toBe("25-11-2026");
    expect(resolved.location).toBe("Bengaluru");
    expect(resolved.companyShortName).toBe("AADHYRA INNOVATIONS");
    expect(resolved.companyUnitLine).toBe("(UNIT OF AADHYRA TECH VANTA PVT LTD)");

    const threeMonthSw = resolveOfferLetterData({
      docNumber: "OFR-AI1001013",
      internName: "Srinivasan.V",
      internCode: "AI1001013",
      programType: "software",
      specialization: "Python Full Stack & AI",
      durationMonths: 3,
      startDate: "2026-11-25",
      endDate: "2027-02-23",
      issuedAt: "2026-11-25T00:00:00.000Z",
    });
    expect(threeMonthSw.duration).toBe("90 Days (3 Months)");
  });

  it("generates an exact 4-page Offer Letter PDF with updated company title", async () => {
    const doc = await buildOfferLetterPdf({
      docNumber: "OFR-ADH-HR-2026-1234",
      internName: "Srinivasan.V",
      internCode: "ADH-HR-2026-1234",
      programType: "hr",
      startDate: "2026-12-03",
      endDate: "2027-01-02",
      issuedAt: "2026-12-03T00:00:00.000Z",
      email: "srinivenkat1213@gmail.com",
      mobile: "9080159523",
      city: "Bengaluru",
      address: "46 Murugan Kovil Street, Kanchipuram, 602105",
    });

    expect(doc.getNumberOfPages()).toBe(4);
    const page1 = decodePdfText(doc.internal.pages[1]);
    const page4 = decodePdfText(doc.internal.pages[4]);
    expect(page1).toContain("AADHYRA INNOVATIONS");
    expect(page1).toContain("(UNIT OF AADHYRA TECH VANTA PVT LTD)");
    expect(page4).toContain("AADHYRA INNOVATIONS");
    expect(page4).toContain("(UNIT OF AADHYRA TECH VANTA PVT LTD)");
  });

  it("generates an ID card PDF with updated company title and blood group", async () => {
    const doc = await buildIdCardPdf({
      docNumber: "IDC-ADH-HR-2026-1234",
      internName: "Srinivasan.V",
      internCode: "ADH-HR-2026-1234",
      programType: "hr",
      batchName: "HR-Cohort-2026",
      validUntil: "2027-01-02",
      mobile: "9080159523",
      city: "Bengaluru",
      bloodGroup: "O+",
    });

    const pageContent = decodePdfText(doc.internal.pages[1]);
    expect(pageContent).toContain("AADHYRA INNOVATIONS");
    expect(pageContent).toContain("(UNIT OF AADHYRA TECH VANTA PVT LTD)");
    expect(pageContent).toContain("HR INTERNSHIP PROGRAM");
    expect(pageContent).not.toContain("30 DAYS");
    expect(pageContent).not.toContain("6 MONTHS");
    expect(pageContent).toContain("Blood Group: O+");
  });

  it("generates a Fee Bill / Invoice PDF with updated title and non-refundable policy", async () => {
    const doc = await buildInvoicePdf({
      invoiceNumber: "INV-909485",
      issuedAt: "2026-12-08T00:00:00.000Z",
      internName: "haamid",
      internEmail: "billadavid466p@gmail.com",
      internMobile: "+918903430613",
      internCode: "ADH-HR-2026-7V733U",
      programTitle: "HR Internship Program (1 Month)",
      amountInr: 299,
      paymentMode: "Online / Razorpay",
      paymentStatus: "SUCCESS",
    });

    const pageContent = decodePdfText(doc.internal.pages[1]);
    expect(pageContent).toContain("AADHYRA INNOVATIONS");
    expect(pageContent).toContain("(UNIT OF AADHYRA TECH VANTA PVT LTD)");
    expect(pageContent).toContain("Any circumstances the amount will not be refunded.");
  });
});
