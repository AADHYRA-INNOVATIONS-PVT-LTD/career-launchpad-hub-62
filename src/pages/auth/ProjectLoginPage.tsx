import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LoginPage } from "@/pages/auth/LoginPage";
import { ProjectCategorySelector } from "@/components/auth/ProjectCategorySelector";
import {
  getProjectCategoryMeta,
  getSelectedProjectCategory,
  isValidProjectCategory,
  setSelectedProjectCategory,
  type ProjectLoginCategory,
} from "@/lib/projectAccountsStore";

/**
 * Project Login supporting 3 categories:
 * - Student Project Login (STP-001)
 * - Client Project Login (CLP-001)
 * - Company Project Login (CMP-001)
 * Uses the exact same authentication flow as Student Login.
 */
export const ProjectLoginPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramCat = searchParams.get("category");
  const projectCode = searchParams.get("projectCode")?.trim().toUpperCase() || "";
  const dashboardReturnTo = `/project-dashboard?category=${isValidProjectCategory(paramCat) ? paramCat : "student"}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`;
  const [category, setCategory] = useState<ProjectLoginCategory>(() =>
    isValidProjectCategory(paramCat) ? paramCat : getSelectedProjectCategory("student"),
  );

  useEffect(() => {
    setSelectedProjectCategory(category);
    if (!searchParams.get("returnTo")) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("returnTo", `/project-dashboard?category=${category}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`);
      setSearchParams(nextParams, { replace: true });
    }
  }, [category, projectCode, searchParams, setSearchParams]);

  const handleCategoryChange = (next: ProjectLoginCategory) => {
    setCategory(next);
    setSelectedProjectCategory(next);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("category", next);
    nextParams.set("returnTo", `/project-dashboard?category=${next}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`);
    setSearchParams(nextParams, { replace: true });
  };

  const meta = getProjectCategoryMeta(category);

  return (
    <LoginPage
      defaultReturnTo={dashboardReturnTo}
      title="Project Portal Login"
      subtitle="Choose Student, Client, or Company project login and sign in with your account"
      signupPath={`/project-signup?category=${category}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`}
      portalBanner={`Signing in under ${meta.label} — your dedicated ID (${meta.sampleId} series) syncs with Supabase and the Admin Project Dashboard.${projectCode ? ` Project ${projectCode} will be linked to your dashboard after sign-in.` : ""}`}
      topSlot={<ProjectCategorySelector value={category} onChange={handleCategoryChange} />}
      portalMode
    />
  );
};

export default ProjectLoginPage;
