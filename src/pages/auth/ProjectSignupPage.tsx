import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SignupPage } from "@/pages/auth/SignupPage";
import { ProjectCategorySelector } from "@/components/auth/ProjectCategorySelector";
import {
  getSelectedProjectCategory,
  isValidProjectCategory,
  setSelectedProjectCategory,
  type ProjectLoginCategory,
} from "@/lib/projectAccountsStore";

/**
 * Project Signup supporting 3 categories:
 * - Student Project Login (STP-001)
 * - Client Project Login (CLP-001)
 * - Company Project Login (CMP-001)
 * Uses the exact same signup & email verification flow as Student Signup.
 */
export const ProjectSignupPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramCat = searchParams.get("category");
  const projectCode = searchParams.get("projectCode")?.trim().toUpperCase() || "";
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

  return (
    <SignupPage
      defaultReturnTo={`/project-dashboard?category=${category}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`}
      title="Create Project Account"
      subtitle="Select your project category and create your account to receive your unique ID"
      loginPath={`/project-login?category=${category}${projectCode ? `&projectCode=${encodeURIComponent(projectCode)}` : ""}`}
      topSlot={<ProjectCategorySelector value={category} onChange={handleCategoryChange} />}
      signupType="project_portal"
    />
  );
};

export default ProjectSignupPage;
