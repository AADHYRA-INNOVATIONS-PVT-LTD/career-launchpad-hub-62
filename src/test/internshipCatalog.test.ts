import { describe, expect, it } from "vitest";
import { INTERNSHIP_CATALOG } from "@/types/internship";
import * as pdfGenerators from "@/lib/pdfGenerators";

describe("Internship Program Catalog & Policies", () => {
  it("defines exact HR Internship fee (299 INR) and 30-day duration with merit evaluation policy", () => {
    const hr = INTERNSHIP_CATALOG.hr;
    expect(hr.feeInr).toBe(299);
    expect(hr.durationDays).toBe(30);
    expect(hr.disclaimer.toLowerCase()).toContain("performance-based");
    expect(hr.disclaimer.toLowerCase()).toContain("admin approval");
    expect(hr.deliverables).toEqual([
      "Official Offer Letter",
      "Digital Intern ID Card",
      "Verified Completion Certificate",
    ]);
  });

  it("defines exact Software Internship fee (4999 INR) and 6-month duration with merit evaluation policy", () => {
    const sw = INTERNSHIP_CATALOG.software;
    expect(sw.feeInr).toBe(4999);
    expect(sw.durationDays).toBe(180);
    expect(sw.disclaimer.toLowerCase()).toContain("performance-based");
    expect(sw.disclaimer.toLowerCase()).toContain("admin approval");
  });

  it("exports all required jsPDF generators", () => {
    expect(typeof pdfGenerators.downloadInvoicePdf).toBe("function");
    expect(typeof pdfGenerators.downloadOfferLetterPdf).toBe("function");
    expect(typeof pdfGenerators.downloadIdCardPdf).toBe("function");
    expect(typeof pdfGenerators.downloadCertificatePdf).toBe("function");
    expect(typeof pdfGenerators.downloadReportPdf).toBe("function");
  });
});
