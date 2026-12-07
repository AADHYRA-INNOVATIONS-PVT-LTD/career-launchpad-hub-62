import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Code2,
  CreditCard,
  Download,
  FileCheck,
  FolderGit2,
  GraduationCap,
  IndianRupee,
  Loader2,
  Mail,
  Phone,
  Save,
  Search,
  ShieldAlert,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { loadRazorpayCheckoutScript } from "@/lib/internshipDb";
import {
  fetchAllStudentProjects,
  fetchStudentProjectByCode,
  getStudentProjectPaymentProofUrl,
  linkStudentProjectToUser,
  STUDENT_PROJECTS_UPDATED_EVENT,
  submitStudentProjectPayment,
} from "@/lib/studentProjectsStore";
import {
  ensureProjectAccountForLogin,
  getProjectCategoryMeta,
  getSelectedProjectCategory,
  isValidProjectCategory,
  setSelectedProjectCategory,
  type ProjectLoginCategory,
  type ProjectPortalAccount,
} from "@/lib/projectAccountsStore";
import { downloadInvoicePdf } from "@/lib/pdfGenerators";
import type { HrStudentProject, StudentProjectPaymentStage } from "@/types/internship";

const stageLabel = (stage: StudentProjectPaymentStage) =>
  stage === "full" ? "Full Payment" : stage === "advance" ? "50% Advance" : "50% Balance";

async function getProjectPaymentFunctionError(error: unknown): Promise<string> {
  if (!error || typeof error !== "object") return "The payment service rejected the request.";
  const functionError = error as { message?: string; context?: unknown };
  const response = functionError.context as Response | undefined;
  if (response && typeof response.clone === "function") {
    try {
      const body = (await response.clone().json()) as { error?: string; message?: string };
      if (body.error || body.message) return body.error || body.message || "The payment service rejected the request.";
    } catch {
      // Fall through to the Supabase error message when the response is not JSON.
    }
  }
  return functionError.message || "The payment service rejected the request.";
}

interface StudentProjectNotes {
  techStack: string;
  targetSubmissionDate: string;
  collegeGuideName: string;
  requirementNotes: string;
}

const DELIVERABLES = [
  "Complete Project Source Code & Git Repository",
  "Database Schema, API Setup & Environment Guide",
  "Project Report Documentation & Presentation (PPT)",
  "Live Code Walkthrough & Execution Support",
  "Verified Project Completion Certificate",
];

const getLinkedCodesKey = (userId: string) => `aadhyra_student_linked_projects_${userId}`;
const getProjectNotesKey = (projectCode: string) => `aadhyra_student_project_notes_${projectCode}`;

const readLinkedCodes = (userId?: string): string[] => {
  if (!userId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getLinkedCodesKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLinkedCodes = (userId: string, codes: string[]) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getLinkedCodesKey(userId), JSON.stringify(Array.from(new Set(codes))));
  } catch {
    // Ignore storage quota errors
  }
};

const readProjectNotes = (projectCode: string): StudentProjectNotes => {
  if (typeof window === "undefined") {
    return { techStack: "", targetSubmissionDate: "", collegeGuideName: "", requirementNotes: "" };
  }
  try {
    const raw = window.localStorage.getItem(getProjectNotesKey(projectCode));
    if (!raw) return { techStack: "", targetSubmissionDate: "", collegeGuideName: "", requirementNotes: "" };
    const parsed = JSON.parse(raw) as Partial<StudentProjectNotes>;
    return {
      techStack: parsed.techStack || "",
      targetSubmissionDate: parsed.targetSubmissionDate || "",
      collegeGuideName: parsed.collegeGuideName || "",
      requirementNotes: parsed.requirementNotes || "",
    };
  } catch {
    return { techStack: "", targetSubmissionDate: "", collegeGuideName: "", requirementNotes: "" };
  }
};

const StudentProjectDashboard = () => {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const paramCategory = searchParams.get("category");
  const activeCategory: ProjectLoginCategory = isValidProjectCategory(paramCategory)
    ? paramCategory
    : getSelectedProjectCategory("student");
  const requestedProjectCode = searchParams.get("projectCode")?.trim().toUpperCase() || "";

  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<ProjectPortalAccount | null>(null);
  const [projects, setProjects] = useState<HrStudentProject[]>([]);
  const [paymentProofUrl, setPaymentProofUrl] = useState<string | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [lookupInput, setLookupInput] = useState<string>("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [paymentReferences, setPaymentReferences] = useState<Record<string, string>>({});
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [notes, setNotes] = useState<StudentProjectNotes>({
    techStack: "",
    targetSubmissionDate: "",
    collegeGuideName: "",
    requirementNotes: "",
  });

  const userId = user?.id ?? "";
  const userEmail = user?.email ?? "";

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      setSelectedProjectCategory(activeCategory);
      if (userId) {
        const ensured = await ensureProjectAccountForLogin({
          userId,
          category: activeCategory,
          fullName: profile?.full_name || userEmail.split("@")[0] || "Project User",
          email: userEmail,
          mobile: profile?.mobile ?? null,
        });
        setAccount(ensured);
        if (activeCategory === "student" && requestedProjectCode) {
          const requestedProject = await fetchStudentProjectByCode(requestedProjectCode);
          if (requestedProject && !requestedProject.student_user_id) {
            await linkStudentProjectToUser({ projectCode: requestedProjectCode, studentUserId: userId });
          }
        }
      }

      const all = await fetchAllStudentProjects();
      const linkedCodes = readLinkedCodes(userId || undefined);
      const studentNameLower = (profile?.full_name || "").trim().toLowerCase();

      const matched = all.filter((p) => {
        const categoryMatches = (p.project_category ?? "college_student") ===
          (activeCategory === "student" ? "college_student" : activeCategory === "client" ? "individual_client" : "company");
        if (!categoryMatches) return false;
        if (p.project_portal_user_id === userId || p.student_user_id === userId) return true;
        return !p.project_portal_user_id && !p.student_user_id && (
          linkedCodes.includes(p.project_code) ||
          (studentNameLower && p.student_name.trim().toLowerCase() === studentNameLower)
        );
      });

      setProjects(matched);
      setSelectedCode((prev) =>
        prev && matched.some((p) => p.project_code === prev)
          ? prev
          : matched.find((p) => p.project_code === requestedProjectCode)?.project_code || matched[0]?.project_code || "",
      );
    } finally {
      setLoading(false);
    }
  }, [userId, userEmail, profile?.full_name, profile?.mobile, activeCategory, requestedProjectCode]);

  useEffect(() => {
    void loadProjects();
    const onUpdate = () => void loadProjects();
    window.addEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [loadProjects]);

  const activeProject = projects.find((p) => p.project_code === selectedCode) || projects[0] || null;
  const isPaymentVerified = activeProject?.payment_status === "fully_paid" && Boolean(activeProject.payment_verified_at);
  const isAdvanceVerified = Boolean(
    activeProject &&
    (activeProject.project_category ?? "college_student") !== "college_student" &&
    (activeProject.advance_verified_at ||
      ["advance_paid", "awaiting_balance", "balance_submitted"].includes(activeProject.payment_status)),
  );
  const canDownloadBill = isPaymentVerified || isAdvanceVerified;
  const activeIsSplit = (activeProject?.project_category ?? "college_student") !== "college_student";
  const activeStage = useMemo<StudentProjectPaymentStage>(() => {
    if (!activeProject || !activeIsSplit) return "full";
    if (activeProject.payment_status === "payment_rejected") return activeProject.payment_rejected_stage || "advance";
    if (["advance_paid", "awaiting_balance", "balance_submitted"].includes(activeProject.payment_status) || activeProject.balance_paid_at) return "balance";
    return "advance";
  }, [activeIsSplit, activeProject]);
  const activeAmountDue = !activeProject
    ? 0
    : activeStage === "full"
      ? activeProject.amount_inr
      : activeStage === "advance"
        ? activeProject.advance_amount_inr
        : activeProject.balance_amount_inr;
  const capturedStageReference = activeProject
    ? activeStage === "full"
      ? activeProject.payment_reference
      : activeStage === "advance"
        ? activeProject.advance_payment_id || activeProject.payment_reference
        : activeProject.balance_payment_id || activeProject.payment_reference
    : "";
  const activeReferenceKey = activeProject ? `${activeProject.project_code}:${activeStage}` : "";
  const currentPaymentReference = (activeReferenceKey ? paymentReferences[activeReferenceKey] : "") || capturedStageReference || "";

  useEffect(() => {
    if (!user?.id || !activeProject?.project_code) return;
    try {
      const saved = window.sessionStorage.getItem(`project-payment-${user.id}-${activeProject.project_code}-${activeStage}`);
      if (saved) {
        setPaymentReferences((prev) => ({ ...prev, [`${activeProject.project_code}:${activeStage}`]: saved }));
      }
    } catch {
      // Ignore storage errors
    }
  }, [user?.id, activeProject?.project_code, activeStage]);

  const handleStartDashboardPayment = async () => {
    if (!activeProject || !user?.id) {
      toast.error("Sign in with your project login before paying.");
      return;
    }
    if (activeAmountDue < 2) {
      toast.error(activeIsSplit
        ? "This project fee is too low for Razorpay. Ask HR to set the total to at least ₹4."
        : "Razorpay project payments must be at least ₹2.");
      return;
    }
    setPaymentSubmitting(true);
    try {
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded) throw new Error("Could not load Razorpay Checkout. Check your internet connection.");

      const { data: orderPayload, error: orderError } = await supabase.functions.invoke("create-razorpay-order", {
        body: { project_code: activeProject.project_code, payment_stage: activeStage },
      });
      const order = orderPayload?.order ?? (orderPayload?.id ? orderPayload : null);
      if (orderError || !order?.id) {
        throw new Error(orderPayload?.error || (orderError ? await getProjectPaymentFunctionError(orderError) : "Razorpay could not start this payment."));
      }

      const razorpayKeyId = orderPayload?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!razorpayKeyId) {
        throw new Error("Razorpay checkout key is missing.");
      }
      if (orderPayload?.mode === "test" || razorpayKeyId.startsWith("rzp_test_")) {
        toast.info("Razorpay Test Mode: use test UPI (success@razorpay) or test card in the checkout window.");
      }

      const razorpay = new window.Razorpay({
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "AADHYRA INNOVATIONS",
        description: `${activeProject.project_code} · ${stageLabel(activeStage)}`,
        order_id: order.id,
        prefill: {
          name: activeProject.contact_name || activeProject.student_name,
          email: activeProject.contact_email || user.email || undefined,
          contact: activeProject.mobile || profile?.mobile || undefined,
        },
        theme: { color: "#143694" },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const { data, error } = await supabase.functions.invoke("verify-razorpay-payment", {
              body: {
                project_code: activeProject.project_code,
                payment_stage: activeStage,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            });
            if (error || !data?.success) {
              throw new Error(data?.error || (error ? await getProjectPaymentFunctionError(error) : "Razorpay could not verify this payment."));
            }
            const refKey = `${activeProject.project_code}:${activeStage}`;
            setPaymentReferences((prev) => ({ ...prev, [refKey]: response.razorpay_payment_id }));
            window.sessionStorage.setItem(`project-payment-${user.id}-${activeProject.project_code}-${activeStage}`, response.razorpay_payment_id);
            toast.success(`${stageLabel(activeStage)} captured! Upload the payment screenshot below for HR verification.`);
            await loadProjects();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Payment verification failed.");
          } finally {
            setPaymentSubmitting(false);
          }
        },
        modal: { ondismiss: () => setPaymentSubmitting(false) },
      });
      razorpay.on("payment.failed", (response: { error?: { description?: string } }) => {
        toast.error(response?.error?.description || "Payment failed or was cancelled.");
        setPaymentSubmitting(false);
      });
      razorpay.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to start Razorpay Checkout.");
      setPaymentSubmitting(false);
    }
  };

  const handleSubmitDashboardProof = async () => {
    if (!activeProject || !user?.id || !proofFile || !currentPaymentReference) {
      toast.error("Complete the Razorpay payment and choose a payment screenshot first.");
      return;
    }
    setPaymentSubmitting(true);
    try {
      const safeName = proofFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${user.id}/${activeProject.project_code}/${activeStage}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("student-project-payment-proofs")
        .upload(path, proofFile, {
          contentType: proofFile.type || "application/octet-stream",
          upsert: false,
        });
      if (uploadError) throw new Error(`Screenshot upload failed: ${uploadError.message}`);

      await submitStudentProjectPayment({
        projectCode: activeProject.project_code,
        studentUserId: user.id,
        proofUrl: path,
        proofName: proofFile.name,
        paymentReference: currentPaymentReference,
        paymentStage: activeStage,
      });
      window.sessionStorage.removeItem(`project-payment-${user.id}-${activeProject.project_code}-${activeStage}`);
      setPaymentReferences((prev) => ({ ...prev, [activeReferenceKey]: "" }));
      setProofFile(null);
      toast.success(`${stageLabel(activeStage)} screenshot uploaded for HR review.`);
      await loadProjects();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload payment proof.");
    } finally {
      setPaymentSubmitting(false);
    }
  };

  useEffect(() => {
    if (activeProject?.project_code) {
      setNotes(readProjectNotes(activeProject.project_code));
    }
  }, [activeProject?.project_code]);

  useEffect(() => {
    let cancelled = false;
    setPaymentProofUrl(null);
    const currentProof = activeProject?.payment_status === "advance_submitted" || (activeProject?.payment_status === "payment_rejected" && activeProject.payment_rejected_stage === "advance")
      ? activeProject?.advance_proof_url
      : activeProject?.payment_status === "balance_submitted" || (activeProject?.payment_status === "payment_rejected" && activeProject.payment_rejected_stage === "balance")
        ? activeProject?.balance_proof_url
        : activeProject?.payment_proof_url;
    if (currentProof) {
      void getStudentProjectPaymentProofUrl(currentProof).then((url) => {
        if (!cancelled) setPaymentProofUrl(url);
      });
    }
    return () => { cancelled = true; };
  }, [activeProject?.project_code, activeProject?.payment_proof_url, activeProject?.advance_proof_url, activeProject?.balance_proof_url, activeProject?.payment_status, activeProject?.payment_rejected_stage]);

  const handleLinkProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = lookupInput.trim().toUpperCase();
    if (!code) return;

    const found = await fetchStudentProjectByCode(code);
    if (!found) {
      toast.error(`Project "${code}" not found. Ask your HR coordinator for your Project Code.`);
      return;
    }

    if (user?.id) {
      try {
        await linkStudentProjectToUser({ projectCode: found.project_code, studentUserId: user.id });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not link this project to your account.");
        return;
      }
      const existing = readLinkedCodes(user.id);
      saveLinkedCodes(user.id, [...existing, found.project_code]);
    }
    setLookupInput("");
    setSelectedCode(found.project_code);
    await loadProjects();
    toast.success(`Project ${found.project_code} linked to your dashboard!`);
  };

  const handleSaveNotes = () => {
    if (!activeProject) return;
    try {
      window.localStorage.setItem(getProjectNotesKey(activeProject.project_code), JSON.stringify(notes));
      toast.success("Project preferences and submission notes saved.");
    } catch {
      toast.error("Could not save project notes.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const paidAmount = activeProject
    ? isPaymentVerified
      ? activeProject.amount_inr
      : (activeProject.advance_paid_at ? activeProject.advance_amount_inr : 0) +
        (activeProject.balance_paid_at ? activeProject.balance_amount_inr : 0)
    : 0;
  const remainingAmount = activeProject ? Math.max(0, activeProject.amount_inr - paidAmount) : 0;
  const progressPct = activeProject
    ? isPaymentVerified
      ? 100
      : activeProject.payment_status === "advance_paid"
        ? 50
        : activeProject.payment_status === "advance_submitted" || activeProject.payment_status === "balance_submitted" || activeProject.payment_status === "payment_submitted"
          ? 35
        : 0
    : 0;

  const milestones = [
    {
      step: 1,
      title: "Project Registered & Requirements Confirmed",
      done: Boolean(activeProject),
    },
    {
      step: 2,
      title: "Payment proof submitted",
      done:
        ["payment_submitted", "advance_submitted", "balance_submitted", "advance_paid", "awaiting_balance"].includes(
          activeProject?.payment_status || "",
        ) ||
        isAdvanceVerified ||
        isPaymentVerified,
    },
    {
      step: 3,
      title: "HR Reviews and Verifies Payment",
      done: isAdvanceVerified || isPaymentVerified,
    },
    {
      step: 4,
      title: "Project Bill Available to Download",
      done: canDownloadBill,
    },
    {
      step: 5,
      title: "Final Source Code, Report & Certificate Delivery",
      done: isPaymentVerified && activeProject?.work_status === "completed",
    },
  ];

  const activeMeta = getProjectCategoryMeta(activeCategory);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl gradient-hero text-primary-foreground p-6 md:p-8 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge className="bg-white/20 text-white border-white/30">
                {activeMeta.label}
              </Badge>
              {account && (
                <Badge className="bg-amber-400 text-slate-950 font-mono font-bold">
                  ID: {account.project_account_id}
                </Badge>
              )}
            </div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold">
              Welcome, {profile?.full_name || user?.email || activeMeta.shortLabel}
            </h1>
            <p className="text-primary-foreground/85 text-sm mt-1">
              {activeMeta.description} · Track project details, full payment verification, and deliverables.
            </p>
          </div>
          {activeProject ? (
            <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20 min-w-[215px]">
              <p className="text-xs uppercase tracking-wider text-white/75">Project Payment Progress</p>
              <p className="text-2xl font-bold mt-1">{progressPct}% Complete</p>
              <Progress value={progressPct} className="h-2 mt-2 bg-white/20" />
            </div>
          ) : (
            <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20 min-w-[215px]">
              <p className="text-xs uppercase tracking-wider text-white/75">Account Status</p>
              <p className="text-lg font-bold mt-1">{account?.project_account_id || activeMeta.sampleId}</p>
            <p className="text-xs text-white/80 mt-0.5">Active · Waiting for HR to link a project</p>
            </div>
          )}
        </div>
      </div>

      {/* Account Summary Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Project Account ID</p>
            <p className="text-lg font-mono font-bold text-primary mt-1">
              {account?.project_account_id || activeMeta.sampleId}
            </p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Account Category</p>
            <p className="text-base font-semibold mt-1">{activeMeta.shortLabel}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Registered Email</p>
            <p className="text-sm font-medium truncate mt-1">{account?.email || user?.email || "-"}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Contact Number</p>
            <p className="text-sm font-medium mt-1">{account?.mobile || profile?.mobile || "Not added yet"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Link Project Code Bar */}
      <Card className="shadow-card">
        <CardContent className="pt-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <form onSubmit={handleLinkProject} className="flex flex-1 flex-wrap gap-2">
            <Input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder={`Enter project code (e.g. ${activeMeta.prefix}-01-2026)`}
              className="flex-1 min-w-[220px] font-mono"
            />
            <Button type="submit" variant="secondary" className="gap-1.5">
              <Search className="h-4 w-4" /> Link Project
            </Button>
          </form>

          {projects.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {projects.map((p) => (
                <Button
                  key={p.project_code}
                  type="button"
                  size="sm"
                  variant={activeProject?.project_code === p.project_code ? "default" : "outline"}
                  onClick={() => setSelectedCode(p.project_code)}
                  className="font-mono text-xs"
                >
                  {p.project_code}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {!activeProject ? (
        <div className="space-y-6">
          <Card className="shadow-card">
            <CardContent className="py-10 text-center space-y-4">
              <FolderGit2 className="h-12 w-12 mx-auto text-primary/60" />
              <h2 className="font-heading text-xl font-bold">Waiting for HR to Assign Your Project</h2>
              <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                Share your <strong className="font-mono text-foreground">{account?.project_account_id || activeMeta.sampleId}</strong> ID with your HR coordinator (or enter the Project Code above). Once linked, your project details, payment &amp; proof upload, live process, and bill download appear here.
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-3 gap-5">
            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-primary" /> Project Fee Options
                </CardTitle>
                <CardDescription className="text-xs">
                  The full amount is paid once and verified by HR.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded-lg border bg-muted/20 flex justify-between">
                  <span className="font-medium">Standard Tier</span>
                  <span className="font-semibold">₹4,000</span>
                </div>
                <div className="p-2.5 rounded-lg border bg-muted/20 flex justify-between">
                  <span className="font-medium">Advanced Tier</span>
                  <span className="font-semibold">₹6,000</span>
                </div>
                <div className="p-2.5 rounded-lg border bg-muted/20 flex justify-between">
                  <span className="font-medium">Full-Stack / AI Tier</span>
                  <span className="font-semibold">₹9,000</span>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-healthcare" /> Included Deliverables
                </CardTitle>
                <CardDescription className="text-xs">
                  Provided upon milestone completion &amp; verified payment
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {DELIVERABLES.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-muted-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-healthcare shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-primary" /> Project Support Desk
                </CardTitle>
                <CardDescription className="text-xs">
                  Need your Project Code or payment verification help?
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary shrink-0" />
                  <span>aadhyrainnovations@gmail.com</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary shrink-0" />
                  <span>+91 81519 74736</span>
                </p>
                <p className="text-muted-foreground pt-1">
                  Share your Account ID (<strong className="font-mono text-foreground">{account?.project_account_id || activeMeta.sampleId}</strong>) when contacting support.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="shadow-card">
              <CardContent className="pt-5">
                <p className="text-xs text-muted-foreground">Total Project Fee</p>
                <p className="text-2xl font-bold mt-1 flex items-center">
                  <IndianRupee className="h-5 w-5" />
                  {activeProject.amount_inr.toLocaleString("en-IN")}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-card border-healthcare/30 bg-healthcare/5">
              <CardContent className="pt-5">
                <p className="text-xs text-muted-foreground">Amount Paid</p>
                <p className="text-2xl font-bold text-healthcare mt-1 flex items-center">
                  <IndianRupee className="h-5 w-5" />
                  {paidAmount.toLocaleString("en-IN")}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-card">
              <CardContent className="pt-5">
                <p className="text-xs text-muted-foreground">Remaining Balance</p>
                <p className="text-2xl font-bold text-amber-600 mt-1 flex items-center">
                  <IndianRupee className="h-5 w-5" />
                  {remainingAmount.toLocaleString("en-IN")}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-card">
              <CardContent className="pt-5">
                <p className="text-xs text-muted-foreground">Payment Status</p>
                <div className="mt-2">
                  <Badge
                    className={
                      isPaymentVerified
                        ? "bg-healthcare text-white"
                      : ["payment_submitted", "advance_submitted", "balance_submitted", "fully_paid", "advance_paid", "payment_rejected"].includes(activeProject.payment_status)
                        ? "bg-amber-500 text-white"
                        : ""
                    }
                    variant={activeProject.payment_status === "awaiting_payment" || activeProject.payment_status === "awaiting_advance" ? "outline" : "default"}
                  >
                    {isPaymentVerified
                      ? "Paid · Verified by HR"
                      : ["payment_submitted", "advance_submitted", "balance_submitted", "fully_paid"].includes(activeProject.payment_status)
                      ? "Payment Submitted · HR Review"
                      : activeProject.payment_status === "advance_paid"
                      ? "50% Advance Paid"
                      : activeProject.payment_status === "awaiting_advance" || activeProject.payment_status === "awaiting_balance"
                        ? activeProject.payment_status === "awaiting_balance" ? "Awaiting Balance Payment" : "Awaiting Advance"
                        : activeProject.payment_status === "payment_rejected" ? "Proof Rejected · Resubmission Needed" : "Awaiting Full Payment"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Alert className="border-amber-300/60 bg-amber-50/60 dark:bg-amber-950/20">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <AlertTitle>Payment Review</AlertTitle>
            <AlertDescription className="text-xs sm:text-sm">
              {isPaymentVerified
                ? "HR verified your full payment. Your project bill is available in Payment Details & Receipts."
                : ["payment_submitted", "advance_submitted", "balance_submitted"].includes(activeProject.payment_status)
                ? "Your payment screenshot is waiting for HR verification. The next payment stage and bill unlock after approval."
                : activeProject.payment_status === "payment_rejected"
                  ? `HR marked this proof not valid${activeProject.payment_rejection_note ? `: ${activeProject.payment_rejection_note}` : ". Open Payment Details to upload a replacement screenshot."}`
                  : activeProject.advance_amount_inr > 0
                    ? `Submit the 50% advance of ₹${activeProject.advance_amount_inr.toLocaleString("en-IN")} and attach your screenshot. HR will verify it before the balance stage opens.`
                    : `Submit the full payment of ₹${activeProject.amount_inr.toLocaleString("en-IN")} and attach your screenshot. HR will verify it before your bill is issued.`}
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="project" className="space-y-6">
            <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
              <TabsTrigger value="project">Project Details &amp; Milestones</TabsTrigger>
              <TabsTrigger value="payments">Payment Details &amp; Receipts</TabsTrigger>
              <TabsTrigger value="notes">Requirements &amp; Support</TabsTrigger>
            </TabsList>

            {/* Tab 1: Project Details & Milestones */}
            <TabsContent value="project" className="space-y-6">
              <div className="grid lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-7 shadow-card">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="font-mono">{activeProject.project_code}</Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Registered: {new Date(activeProject.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <CardTitle className="text-xl pt-1">{activeProject.project_title}</CardTitle>
                    <CardDescription>{activeProject.project_description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 border-t pt-4">
                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground block">{activeProject.project_category === "company" ? "Company" : activeProject.project_category === "individual_client" ? "Client" : "Student"}</span>
                        <span className="font-semibold">{activeProject.contact_name || activeProject.student_name}</span>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground block">Contact mobile</span>
                        <span className="font-semibold">{activeProject.mobile || "Not provided"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground block">Project Duration</span>
                        <span className="font-semibold">{activeProject.duration_days || 3} days</span>
                      </div>
                      {activeProject.project_category === "college_student" && <div>
                        <span className="text-xs text-muted-foreground block">College / Institution</span>
                        <span className="font-semibold">{activeProject.college}</span>
                      </div>}
                      {activeProject.contact_email && <div>
                        <span className="text-xs text-muted-foreground block">Contact email</span>
                        <span className="font-semibold break-all">{activeProject.contact_email}</span>
                      </div>}
                      {activeProject.address && <div className="sm:col-span-2">
                        <span className="text-xs text-muted-foreground block">Address</span>
                        <span className="font-semibold">{activeProject.address}</span>
                      </div>}
                      <div>
                        <span className="text-xs text-muted-foreground block">Assigned HR Coordinator</span>
                        <span className="font-semibold flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5 text-primary" />
                          {activeProject.hr_intern_name || "Aadhyra Coordinator"}
                          {activeProject.hr_reference_id ? ` (${activeProject.hr_reference_id})` : ""}
                        </span>
                      </div>
                    </div>
                    {activeProject.requirements && <p className="text-sm"><span className="text-xs text-muted-foreground">Requirements</span><br />{activeProject.requirements}</p>}

                    <div className="rounded-lg border bg-muted/20 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">Project Process &amp; Live Status</span>
                        <Badge
                          className={
                            activeProject.work_status === "completed"
                              ? "bg-healthcare text-white capitalize"
                              : activeProject.work_status === "under_review" || activeProject.work_status === "in_progress"
                                ? "bg-amber-500 text-white capitalize"
                                : "capitalize"
                          }
                          variant={activeProject.work_status && activeProject.work_status !== "not_started" ? "default" : "outline"}
                        >
                          {(activeProject.work_status || "not_started").replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Assigned Engineer:{" "}
                        <strong className="text-foreground">
                          {activeProject.assigned_software_intern_ref || "Waiting for HR assignment after payment verification"}
                        </strong>
                      </p>
                      {activeProject.work_status_updated_at && (
                        <p className="text-xs text-muted-foreground">
                          Last updated: {new Date(activeProject.work_status_updated_at).toLocaleString("en-IN")}
                        </p>
                      )}
                      {activeProject.work_status_note && (
                        <p className="text-xs text-foreground">{activeProject.work_status_note}</p>
                      )}
                    </div>

                    <div className="pt-2 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">Included Deliverables</p>
                      <ul className="space-y-1.5 text-sm">
                        {DELIVERABLES.map((item) => (
                          <li key={item} className="flex items-center gap-2 text-muted-foreground">
                            <CheckCircle2 className="h-4 w-4 text-healthcare shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5 shadow-card">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Code2 className="h-4 w-4 text-primary" /> Project Milestones
                    </CardTitle>
                    <CardDescription>Live progress from enrollment to final handover</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {milestones.map((m) => (
                      <div
                        key={m.step}
                        className={`p-3 rounded-lg border flex items-center gap-3 text-sm ${
                          m.done ? "bg-healthcare/10 border-healthcare/30" : "bg-muted/30"
                        }`}
                      >
                        <div
                          className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            m.done ? "bg-healthcare text-white" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {m.done ? <CheckCircle2 className="h-4 w-4" /> : m.step}
                        </div>
                        <span className={m.done ? "font-medium text-foreground" : "text-muted-foreground"}>
                          {m.title}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Tab 2: Full Payment, HR Verification & Bill */}
            <TabsContent value="payments" className="space-y-6">
              <Card className="shadow-card">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle className="text-base">Project Payment</CardTitle>
                    {isPaymentVerified ? (
                      <Badge className="bg-healthcare text-white">Verified by HR</Badge>
                    ) : activeProject.payment_status === "payment_submitted" ? (
                      <Badge className="bg-amber-500 text-white">Waiting for HR Verification</Badge>
                    ) : (
                      <Badge variant="outline">Payment Required</Badge>
                    )}
                  </div>
                  <CardDescription>
                    Total: <strong>₹{activeProject.amount_inr.toLocaleString("en-IN")}</strong>
                    {activeProject.advance_amount_inr > 0 && <> · 50% advance: ₹{activeProject.advance_amount_inr.toLocaleString("en-IN")} · 50% balance: ₹{activeProject.balance_amount_inr.toLocaleString("en-IN")}</>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  {isPaymentVerified ? (
                    <>
                      <p className="text-healthcare">Full payment verified on {new Date(activeProject.payment_verified_at || activeProject.advance_paid_at || activeProject.updated_at).toLocaleString("en-IN")}.</p>
                      {activeProject.payment_reference && <p>Payment ID: <strong className="font-mono">{activeProject.payment_reference}</strong></p>}
                    </>
                  ) : activeProject.payment_status === "payment_submitted" || activeProject.payment_status === "advance_submitted" || activeProject.payment_status === "balance_submitted" ? (
                    <>
                      <p>Your {activeProject.payment_order_stage || "payment"} screenshot is with HR for review. Your next payment stage and bill unlock after HR approval.</p>
                      {paymentProofUrl && (
                        <Button asChild variant="outline" size="sm">
                          <a href={paymentProofUrl} target="_blank" rel="noreferrer">
                            <FileCheck className="mr-2 h-4 w-4" /> View Uploaded Screenshot
                          </a>
                        </Button>
                      )}
                    </>
                  ) : activeProject.payment_status === "fully_paid" ? (
                    <p>All required payments have been approved by HR. Your bill is ready below.</p>
                  ) : (
                    <div className="space-y-4">
                      {activeProject.payment_status === "payment_rejected" && (
                        <Alert variant="destructive">
                          <ShieldAlert className="h-4 w-4" />
                          <AlertTitle>Proof marked not valid by HR</AlertTitle>
                          <AlertDescription>
                            {activeProject.payment_rejection_note || "Upload a clearer screenshot for your captured Razorpay payment below."}
                          </AlertDescription>
                        </Alert>
                      )}
                      <p>
                        {activeStage === "balance"
                          ? `50% advance verified. Pay the remaining 50% balance of ₹${activeAmountDue.toLocaleString("en-IN")} through Razorpay and upload the screenshot.`
                          : activeStage === "advance"
                            ? `Pay the 50% advance of ₹${activeAmountDue.toLocaleString("en-IN")} through Razorpay, then upload your payment screenshot for HR verification.`
                            : `Pay the full project fee of ₹${activeAmountDue.toLocaleString("en-IN")} through Razorpay, then upload your payment screenshot for HR verification.`}
                      </p>

                      {!currentPaymentReference ? (
                        <Button type="button" onClick={() => void handleStartDashboardPayment()} disabled={paymentSubmitting} className="gap-2">
                          {paymentSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                          Pay ₹{activeAmountDue.toLocaleString("en-IN")} via Razorpay
                        </Button>
                      ) : (
                        <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                          <p className="text-xs font-medium text-healthcare">
                            Razorpay {stageLabel(activeStage)} captured: <span className="font-mono font-bold">{currentPaymentReference}</span>
                          </p>
                          <div className="space-y-1.5">
                            <Label htmlFor="dashboard-proof-upload">Upload {stageLabel(activeStage)} Screenshot *</Label>
                            <Input
                              id="dashboard-proof-upload"
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf"
                              onChange={(event) => setProofFile(event.target.files?.[0] || null)}
                            />
                            {proofFile && <p className="text-xs text-muted-foreground">Selected: {proofFile.name}</p>}
                          </div>
                          {paymentProofUrl && (
                            <Button asChild variant="outline" size="sm">
                              <a href={paymentProofUrl} target="_blank" rel="noreferrer">
                                <FileCheck className="mr-2 h-4 w-4" /> View Previous Screenshot
                              </a>
                            </Button>
                          )}
                          <Button
                            type="button"
                            onClick={() => void handleSubmitDashboardProof()}
                            disabled={paymentSubmitting || !proofFile}
                            className="gap-2"
                          >
                            {paymentSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            Submit Payment Proof
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold">Project Bill</h4>
                    <p className="text-xs text-muted-foreground">
                      {isPaymentVerified
                        ? "Your verified full payment invoice (HR payment format) is ready to download."
                        : isAdvanceVerified
                          ? "Your verified 50% advance receipt (HR payment format) is ready to download."
                          : "The bill uses the HR payment invoice format and unlocks once HR verifies your advance or full payment."}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    disabled={!canDownloadBill}
                    onClick={async () => {
                      try {
                        const categoryLabel =
                          activeProject.project_category === "individual_client"
                            ? "Client Project"
                            : activeProject.project_category === "company"
                              ? "Company Project"
                              : "Student Project";
                        const billedAmount = isPaymentVerified
                          ? activeProject.amount_inr
                          : activeProject.advance_amount_inr || activeProject.amount_inr;
                        const paymentRef = isPaymentVerified
                          ? activeProject.balance_payment_id || activeProject.payment_reference || activeProject.advance_payment_id
                          : activeProject.advance_payment_id || activeProject.payment_reference;
                        await downloadInvoicePdf({
                          invoiceNumber: isPaymentVerified
                            ? `INV-${activeProject.project_code}`
                            : `INV-${activeProject.project_code}-ADV`,
                          issuedAt:
                            (isPaymentVerified
                              ? activeProject.payment_verified_at
                              : activeProject.advance_verified_at || activeProject.advance_paid_at) ||
                            activeProject.updated_at,
                          internName: activeProject.contact_name || activeProject.student_name,
                          internEmail: activeProject.contact_email || user?.email || "-",
                          internMobile: activeProject.mobile || profile?.mobile || undefined,
                          internCode: activeProject.project_code,
                          college: activeProject.college || undefined,
                          programTitle: isPaymentVerified
                            ? `${categoryLabel} - ${activeProject.project_title}`
                            : `${categoryLabel} (50% Advance) - ${activeProject.project_title}`,
                          amountInr: billedAmount,
                          razorpayPaymentId: paymentRef,
                          paymentMode: "Razorpay - verified by HR",
                          paymentStatus: isPaymentVerified ? "PAID" : "ADVANCE PAID",
                        });
                        toast.success("Project bill downloaded.");
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Could not generate project bill PDF.");
                      }
                    }}
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" />{" "}
                    {isPaymentVerified
                      ? "Download Verified Bill"
                      : isAdvanceVerified
                        ? "Download Advance Bill"
                        : "Download Verified Bill"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: Requirements & Support */}
            <TabsContent value="notes" className="space-y-6">
              <div className="grid lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-7 shadow-card">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" /> Custom Project Preferences &amp; Submission Notes
                    </CardTitle>
                    <CardDescription>
                      Save your preferred tech stack, college guide name, and target submission date for the project team.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <Label>Preferred Tech Stack</Label>
                        <Input
                          value={notes.techStack}
                          onChange={(e) => setNotes({ ...notes, techStack: e.target.value })}
                          placeholder="e.g. React, Python FastAPI, MySQL"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label>College Submission Date</Label>
                        <Input
                          type="date"
                          value={notes.targetSubmissionDate}
                          onChange={(e) => setNotes({ ...notes, targetSubmissionDate: e.target.value })}
                          className="mt-1"
                        />
                      </div>
                    </div>
                    <div>
                      <Label>College Guide / Faculty Mentor Name</Label>
                      <Input
                        value={notes.collegeGuideName}
                        onChange={(e) => setNotes({ ...notes, collegeGuideName: e.target.value })}
                        placeholder="e.g. Prof. Rajesh Kumar"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label>Additional Requirements / Notes</Label>
                      <Textarea
                        value={notes.requirementNotes}
                        onChange={(e) => setNotes({ ...notes, requirementNotes: e.target.value })}
                        placeholder="Any specific college format, IEEE paper, or feature notes"
                        rows={3}
                        className="mt-1"
                      />
                    </div>
                    <Button onClick={handleSaveNotes} className="gap-2">
                      <Save className="h-4 w-4" /> Save Project Notes
                    </Button>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5 shadow-card">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-primary" /> Project Support &amp; Coordinator
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      Need help with project setup, live demo scheduling, or Razorpay payment proof verification? Reach out to the Aadhyra Project Desk:
                    </p>
                    <div className="space-y-2 text-xs">
                      <p className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-primary" />
                        <span>aadhyrainnovations@gmail.com</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-primary" />
                        <span>+91 81519 74736</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-primary" />
                        <span>HR Coordinator: {activeProject.hr_intern_name || "Aadhyra HR Team"}</span>
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
};

export default StudentProjectDashboard;
