import { describe, it, expect } from "vitest";
import { buildIdCardPdf, buildOfferLetterPdf } from "@/lib/pdfGenerators";
import { formatOfferDate, resolveOfferLetterData } from "@/lib/offerLetterTemplate";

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
  });

  it("generates an exact 4-page Offer Letter PDF", async () => {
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
  });

  it("generates an ID card PDF without duration days and with blood group", async () => {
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

    const pageContent = doc.internal.pages[1].join("\n");
    expect(pageContent).toContain("HR INTERNSHIP PROGRAM");
    expect(pageContent).not.toContain("30 DAYS");
    expect(pageContent).not.toContain("6 MONTHS");
    expect(pageContent).toContain("Blood Group: O+");
  });
});
