import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { buildCertificatePdf } from "@/lib/pdfGenerators";
import {
  ONE_MONTH_CERTIFICATE_DAYS,
  hasCompletedOneMonthDuration,
  resolveCertificateCategories,
  resolveCertificateData,
  resolveInternshipCertificateUnlock,
} from "@/lib/certificateTemplate";
import { InternDocumentsPanel } from "@/components/internship/InternDocumentsPanel";
import type { InternshipRecord } from "@/types/internship";

const makeRecentDate = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const sampleInternship: InternshipRecord = {
  id: "intern-1",
  user_id: "user-1",
  course_id: "course-1",
  enrollment_id: null,
  plan_id: null,
  program_type: "hr",
  intern_code: "ADH-HR-2026-1001",
  trainer_id: null,
  batch_name: "HR-Cohort-2026",
  status: "active",
  start_date: "2026-11-01",
  end_date: "2026-12-01",
  mentor_name: null,
  stipend_status: "pending",
  fte_status: "pending",
  completion_percentage: 66,
  college: "Anna University",
  city: "Chennai",
  created_at: "2026-11-01T00:00:00.000Z",
};

const recentInternship: InternshipRecord = {
  ...sampleInternship,
  start_date: makeRecentDate(5),
  end_date: makeRecentDate(-25),
  created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
};

describe("Completion Certificate generation and unlock", () => {
  it("selects Internship, Project, or Course based on user data", () => {
    expect(resolveCertificateCategories({ certificateType: "internship" })).toEqual(["internship"]);
    expect(resolveCertificateCategories({ certificateType: "project" })).toEqual(["project"]);
    expect(resolveCertificateCategories({ certificateType: "completion" })).toEqual(["course"]);
    expect(
      resolveCertificateCategories({ completionCategory: "project", certificateType: "internship" }),
    ).toEqual(["project"]);

    const resolved = resolveCertificateData({
      certificateId: "ADH-CERT-2026-999",
      holderName: "Srinivasan.V",
      programTitle: "HR Internship Program",
      issueDate: "2026-12-01",
      certificateType: "internship",
      startDate: "2026-11-01",
      endDate: "2026-12-01",
    });

    expect(resolved.startDateFormatted).toBe("01-11-2026");
    expect(resolved.endDateFormatted).toBe("01-12-2026");
    expect(resolved.checkedCategories).toEqual(["internship"]);
  });

  it("generates the landscape Certificate PDF with CIN, signature, period, and ID", async () => {
    const doc = await buildCertificatePdf({
      certificateId: "ADH-CERT-2026-999",
      holderName: "Srinivasan.V",
      programTitle: "Software Internship Program",
      issueDate: "2026-12-01",
      completionCategory: "project",
      startDate: "2026-06-01",
      endDate: "2026-12-01",
    });

    expect(doc.getNumberOfPages()).toBe(1);
    const content = doc.internal.pages[1].join("\n");
    expect(content).toContain("AADHYRA INNOVATIONS");
    expect(content).toContain("U62013KA2026PTC232313");
    expect(content).toContain("Srinivasan.V");
    expect(content).toContain("01-06-2026");
    expect(content).toContain("01-12-2026");
    expect(content).toContain("Prasanth R");
    expect(content).toContain("ADH-CERT-2026-999");
  });

  it("keeps Certificate locked before 1 month if tasks are incomplete, and unlocks after all tasks OR after 1 month (HR & Software)", () => {
    const { rerender } = render(
      <MemoryRouter>
        <InternDocumentsPanel
          internName="Srinivasan.V"
          internEmail="srinivenkat1213@gmail.com"
          internship={recentInternship}
          programType="hr"
          documents={[]}
          invoices={[]}
          certificates={[]}
          allTasksCompleted={false}
          completionCategory="internship"
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /Certificate PDF/i })).toBeDisabled();
    expect(screen.getByText(/Unlocks After 1 Month or All Tasks/i)).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <InternDocumentsPanel
          internName="Srinivasan.V"
          internEmail="srinivenkat1213@gmail.com"
          internship={recentInternship}
          programType="hr"
          documents={[]}
          invoices={[]}
          certificates={[]}
          allTasksCompleted={true}
          completionCategory="project"
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /Certificate PDF/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /View/i })).toBeInTheDocument();
    expect(screen.getByText(/Unlocked · All Tasks Completed/i)).toBeInTheDocument();

    // Unlocks after 1 month duration even when tasks are incomplete (both HR & Software)
    const softwareOverOneMonth: InternshipRecord = {
      ...sampleInternship,
      program_type: "software",
      intern_code: "ADH-SW-2026-2002",
      start_date: makeRecentDate(ONE_MONTH_CERTIFICATE_DAYS),
    };

    expect(hasCompletedOneMonthDuration(recentInternship)).toBe(false);
    expect(hasCompletedOneMonthDuration(softwareOverOneMonth)).toBe(true);
    expect(
      resolveInternshipCertificateUnlock({
        internship: softwareOverOneMonth,
        allTasksCompleted: false,
      }),
    ).toEqual({ unlocked: true, hasOneMonthElapsed: true });

    rerender(
      <MemoryRouter>
        <InternDocumentsPanel
          internName="Srinivasan.V"
          internEmail="srinivenkat1213@gmail.com"
          internship={softwareOverOneMonth}
          programType="software"
          documents={[]}
          invoices={[]}
          certificates={[]}
          allTasksCompleted={false}
          completionCategory="internship"
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /Certificate PDF/i })).toBeEnabled();
    expect(screen.getByText(/Unlocked · 1 Month Completed/i)).toBeInTheDocument();
  });
});
