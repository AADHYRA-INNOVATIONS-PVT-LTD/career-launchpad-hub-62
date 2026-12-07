import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProjectLoginPage from "@/pages/auth/ProjectLoginPage";
import ProjectSignupPage from "@/pages/auth/ProjectSignupPage";
import StudentProjectDashboard from "@/pages/dashboard/StudentProjectDashboard";
import { sanitizeReturnTo } from "@/lib/returnTo";
import {
  ensureProjectAccountForLogin,
  fetchAllProjectPortalAccounts,
} from "@/lib/projectAccountsStore";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => Promise.resolve({ data: null, error: { message: "mocked offline" } }),
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: { message: "mocked offline" } }) }),
      }),
      insert: () => ({
        select: () => ({ single: () => Promise.resolve({ data: null, error: { message: "mocked offline" } }) }),
      }),
      update: () => ({
        eq: () => ({ eq: () => Promise.resolve({ error: null }) }),
      }),
    }),
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signUp: vi.fn().mockResolvedValue({ error: null }),
    resendVerification: vi.fn().mockResolvedValue({ error: null }),
    user: { id: "user-test-1", email: "student@example.com" },
    profile: { full_name: "Test Student", mobile: "9876543210" },
    roles: ["student"],
    loading: false,
  }),
}));

describe("Project Auth Categories, IDs & Routing", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("allows /project-dashboard and blocks /project-login in sanitizeReturnTo", () => {
    expect(sanitizeReturnTo("/project-dashboard?category=client")).toBe(
      "/project-dashboard?category=client",
    );
    expect(sanitizeReturnTo("/student-project-payment?projectCode=PRJ-2026-1")).toBe(
      "/student-project-payment?projectCode=PRJ-2026-1",
    );
    expect(sanitizeReturnTo("/project-login")).toBe("/dashboard");
    expect(sanitizeReturnTo("/project-signup")).toBe("/dashboard");
  });

  it("renders all 3 project categories on ProjectLoginPage and updates links cleanly", () => {
    render(
      <MemoryRouter initialEntries={["/project-login"]}>
        <ProjectLoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: /Student Project Login/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Client Project Login/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Company Project Login/i })).toBeInTheDocument();
    expect(screen.getAllByText(/STP-001/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("CLP-001")).toBeInTheDocument();
    expect(screen.getByText("CMP-001")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Client Project Login/i }));

    expect(screen.getByRole("link", { name: /Sign up/i })).toHaveAttribute(
      "href",
      "/project-signup?category=client&returnTo=%2Fproject-dashboard%3Fcategory%3Dclient",
    );
  });

  it("renders ProjectSignupPage with category selector and login link", () => {
    render(
      <MemoryRouter initialEntries={["/project-signup?category=company"]}>
        <ProjectSignupPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Create Project Account/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in/i })).toHaveAttribute(
      "href",
      "/project-login?category=company&returnTo=%2Fproject-dashboard%3Fcategory%3Dcompany",
    );
  });

  it("creates separate sequential IDs (STP-001, CLP-001, CMP-001) per category login", async () => {
    const stp1 = await ensureProjectAccountForLogin({
      userId: "user-1",
      category: "student",
      fullName: "Srinivasan",
      email: "sri@example.com",
    });
    const clp1 = await ensureProjectAccountForLogin({
      userId: "user-1",
      category: "client",
      fullName: "Srinivasan",
      email: "sri@example.com",
    });
    const cmp1 = await ensureProjectAccountForLogin({
      userId: "user-1",
      category: "company",
      fullName: "Srinivasan",
      email: "sri@example.com",
    });
    const stp2 = await ensureProjectAccountForLogin({
      userId: "user-2",
      category: "student",
      fullName: "Aarav",
      email: "aarav@example.com",
    });

    expect(stp1.project_account_id).toBe("STP-001");
    expect(clp1.project_account_id).toBe("CLP-001");
    expect(cmp1.project_account_id).toBe("CMP-001");
    expect(stp2.project_account_id).toBe("STP-002");

    // Re-logging in as user-1 under student returns existing STP-001 without creating a duplicate
    const stp1Again = await ensureProjectAccountForLogin({
      userId: "user-1",
      category: "student",
      fullName: "Srinivasan",
      email: "sri@example.com",
    });
    expect(stp1Again.project_account_id).toBe("STP-001");

    const all = await fetchAllProjectPortalAccounts();
    expect(all).toHaveLength(4);
  });

  it("renders StudentProjectDashboard scoped only to student category without client/company switching", async () => {
    render(
      <MemoryRouter initialEntries={["/project-dashboard?category=student"]}>
        <StudentProjectDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText("ID: STP-001", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/Project Fee Options/i)).toBeInTheDocument();
    expect(screen.getByText(/Included Deliverables/i)).toBeInTheDocument();
    expect(screen.getByText(/Project Support Desk/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Client Project/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Company Project/i })).not.toBeInTheDocument();
  });
});
