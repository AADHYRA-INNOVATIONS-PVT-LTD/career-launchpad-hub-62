import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Code2,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  FolderGit2,
  GraduationCap,
  IndianRupee,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchUserInternshipByProgram } from "@/lib/internshipDb";
import { downloadInvoicePdf } from "@/lib/pdfGenerators";
import {
  fetchHrStudentProjects,
  getStudentProjectPaymentProofUrl,
  lookupHrProjectDetails,
  STUDENT_PROJECTS_UPDATED_EVENT,
  type HrProjectLookupResult,
} from "@/lib/studentProjectsStore";
import type { HrStudentProject, StudentProjectCategory } from "@/types/internship";

const categoryLabel = (category?: StudentProjectCategory) =>
  category === "individual_client"
    ? "Individual Client Project"
    : category === "company"
      ? "Company Project"
      : "College Student Project";

const categoryPrefix = (category?: StudentProjectCategory) =>
  category === "individual_client" ? "CLP" : category === "company" ? "CMP" : "STP";

const paymentStatusBadge = (project: HrStudentProject) => {
  switch (project.payment_status) {
    case "fully_paid":
      return <Badge className="bg-healthcare text-white">Fully Paid &amp; Verified</Badge>;
    case "advance_paid":
    case "awaiting_balance":
      return <Badge className="bg-amber-500 text-white">50% Advance Verified · Balance Due</Badge>;
    case "payment_submitted":
    case "advance_submitted":
    case "balance_submitted":
      return <Badge className="bg-blue-600 text-white">Proof Submitted · Needs Review</Badge>;
    case "payment_rejected":
      return <Badge variant="destructive">Proof Rejected</Badge>;
    default:
      return <Badge variant="outline">{(project.project_category ?? "college_student") === "college_student" ? "Awaiting Full Payment" : "Awaiting 50% Advance"}</Badge>;
  }
};

const HRProjectDashboardPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [projects, setProjects] = useState<HrStudentProject[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | StudentProjectCategory>("all");
  const [selectedResult, setSelectedResult] = useState<HrProjectLookupResult | null>(null);
  const [proofLinks, setProofLinks] = useState<{ full: string | null; advance: string | null; balance: string | null }>({
    full: null,
    advance: null,
    balance: null,
  });
  const [notFoundQuery, setNotFoundQuery] = useState<string | null>(null);

  const loadProofLinks = useCallback(async (project: HrStudentProject | null) => {
    if (!project) {
      setProofLinks({ full: null, advance: null, balance: null });
      return;
    }
    const [full, advance, balance] = await Promise.all([
      getStudentProjectPaymentProofUrl(project.payment_proof_url),
      getStudentProjectPaymentProofUrl(project.advance_proof_url),
      getStudentProjectPaymentProofUrl(project.balance_proof_url),
    ]);
    setProofLinks({ full, advance, balance });
  }, []);

  const inspectQuery = useCallback(
    async (rawQuery: string, silentIfEmpty = false) => {
      const normalized = rawQuery.trim().toUpperCase();
      if (!normalized) {
        if (!silentIfEmpty) toast.error("Enter a Project ID (e.g. CLP-01-2026) to look up.");
        return;
      }
      setSearching(true);
      setNotFoundQuery(null);
      try {
        const result = await lookupHrProjectDetails(normalized);
        if (!result) {
          setSelectedResult(null);
          setNotFoundQuery(normalized);
          await loadProofLinks(null);
          if (!silentIfEmpty) toast.error(`No project found for "${normalized}".`);
          return;
        }
        setSelectedResult(result);
        setSearchInput(result.project.project_code);
        await loadProofLinks(result.project);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not look up project details.");
      } finally {
        setSearching(false);
      }
    },
    [loadProofLinks],
  );

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const intern = user ? await fetchUserInternshipByProgram(user.id, "hr") : null;
      const list = await fetchHrStudentProjects({
        internshipId: intern?.id ?? null,
        hrInternId: user?.id ?? null,
      });
      setProjects(list);
      if (!selectedResult && list.length > 0) {
        await inspectQuery(list[0].project_code, true);
      } else if (selectedResult) {
        await inspectQuery(selectedResult.project.project_code, true);
      }
    } finally {
      setLoading(false);
    }
  }, [user, inspectQuery, selectedResult]);

  useEffect(() => {
    void loadProjects();
    const onUpdate = () => void loadProjects();
    window.addEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
    // Initial load & storage subscription; subsequent inspections are driven explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleLookupSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void inspectQuery(searchInput, false);
  };

  const stats = useMemo(() => {
    const total = projects.length;
    const linked = projects.filter((p) => Boolean(p.project_portal_account_id)).length;
    const paidOrAdvance = projects.filter(
      (p) =>
        p.payment_status === "fully_paid" ||
        p.payment_status === "advance_paid" ||
        p.payment_status === "awaiting_balance" ||
        Boolean(p.advance_verified_at),
    ).length;
    const assigned = projects.filter((p) => Boolean(p.assigned_software_intern_ref)).length;
    return { total, linked, paidOrAdvance, assigned };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (categoryFilter === "all") return projects;
    return projects.filter((p) => (p.project_category ?? "college_student") === categoryFilter);
  }, [projects, categoryFilter]);

  const activeProject = selectedResult?.project ?? null;
  const activePortal = selectedResult?.portalAccount ?? null;
  const activeIsFullyVerified = Boolean(
    activeProject && activeProject.payment_status === "fully_paid" && activeProject.payment_verified_at,
  );
  const activeIsAdvanceVerified = Boolean(
    activeProject &&
      (activeProject.project_category ?? "college_student") !== "college_student" &&
      (activeProject.advance_verified_at ||
        ["advance_paid", "awaiting_balance", "balance_submitted"].includes(activeProject.payment_status)),
  );
  const activeCanDownloadBill = activeIsFullyVerified || activeIsAdvanceVerified;

  const targetCompletionDate = useMemo(() => {
    if (!activeProject) return null;
    const base = new Date(activeProject.created_at);
    if (Number.isNaN(base.getTime())) return null;
    base.setDate(base.getDate() + (activeProject.duration_days || 3));
    return base;
  }, [activeProject]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2">
            <Link to="/dashboard/hr" className="gap-1.5">
              <ArrowLeft className="h-4 w-4" /> Back to HR Tasks
            </Link>
          </Button>
          <h2 className="text-2xl font-heading font-bold">HR Project Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            Enter any Project ID to inspect its linked Portal Login ID, client/student details, payment status, and Software Intern assignment.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/dashboard/hr/student-projects">Manage &amp; Register Projects</Link>
        </Button>
      </div>

      {/* HR Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Total Projects</p>
            <p className="text-2xl font-bold mt-1">{stats.total}</p>
            <p className="text-xs text-muted-foreground mt-1">STP / CLP / CMP registered</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Linked Login IDs</p>
            <p className="text-2xl font-bold text-primary mt-1">{stats.linked}</p>
            <p className="text-xs text-muted-foreground mt-1">Mapped to portal logins</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Advance / Full Verified</p>
            <p className="text-2xl font-bold text-healthcare mt-1">{stats.paidOrAdvance}</p>
            <p className="text-xs text-muted-foreground mt-1">Ready for intern execution</p>
          </CardContent>
        </Card>
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Assigned to Software Interns</p>
            <p className="text-2xl font-bold mt-1">{stats.assigned}</p>
            <p className="text-xs text-muted-foreground mt-1">Active delivery tasks</p>
          </CardContent>
        </Card>
      </div>

      {/* Project ID Lookup Bar */}
      <Card className="border-primary/30 shadow-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" /> Lookup Project ID &amp; Linked Login ID
          </CardTitle>
          <CardDescription>
            Enter a Project Code (e.g. <span className="font-mono">CLP-01-2026</span>, <span className="font-mono">CMP-01-2026</span>,{" "}
            <span className="font-mono">STP-01-2026</span>) or Portal Login ID (e.g. <span className="font-mono">CLP-005</span>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLookupSubmit} className="flex flex-wrap gap-2">
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value.toUpperCase())}
              placeholder="Enter Project ID (e.g. CLP-01-2026) or Login ID (e.g. CLP-005)"
              className="min-w-[240px] flex-1 font-mono"
            />
            <Button type="submit" disabled={searching} className="gap-2">
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Find Project Details
            </Button>
          </form>
        </CardContent>
      </Card>

      {notFoundQuery && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="py-6 text-center text-sm text-destructive">
            No registered project matched <strong className="font-mono">{notFoundQuery}</strong>. Check the Project ID or pick a project from the directory below.
          </CardContent>
        </Card>
      )}

      {/* Selected Project + Login ID Inspector */}
      {activeProject && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Project & Contact Details */}
          <Card className="lg:col-span-7 shadow-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-sm">
                    {activeProject.project_code}
                  </Badge>
                  <Badge variant="outline">{categoryLabel(activeProject.project_category)}</Badge>
                </div>
                {paymentStatusBadge(activeProject)}
              </div>
              <CardTitle className="text-xl pt-2">{activeProject.project_title}</CardTitle>
              <CardDescription>{activeProject.project_description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 border-t pt-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  {activeProject.project_category === "company" ? (
                    <Building2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  ) : activeProject.project_category === "individual_client" ? (
                    <Users className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  ) : (
                    <GraduationCap className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  )}
                  <div>
                    <span className="text-xs text-muted-foreground block">
                      {activeProject.project_category === "company"
                        ? "Company / Contact"
                        : activeProject.project_category === "individual_client"
                          ? "Client Name"
                          : "Student Name"}
                    </span>
                    <span className="font-semibold">
                      {activeProject.student_name}
                      {activeProject.contact_name && activeProject.contact_name !== activeProject.student_name
                        ? ` (${activeProject.contact_name})`
                        : ""}
                    </span>
                  </div>
                </div>

                {activeProject.college && (
                  <div className="flex items-start gap-2">
                    <GraduationCap className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs text-muted-foreground block">College / Institution</span>
                      <span className="font-semibold">{activeProject.college}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2">
                  <Phone className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-muted-foreground block">Mobile Number</span>
                    <span className="font-semibold">{activeProject.mobile || "Not provided"}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Mail className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-muted-foreground block">Contact Email</span>
                    <span className="font-semibold break-all">{activeProject.contact_email || "Not provided"}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Clock3 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-muted-foreground block">Duration &amp; Target Date</span>
                    <span className="font-semibold">
                      {activeProject.duration_days || 3} days
                      {targetCompletionDate ? ` · Due ${targetCompletionDate.toLocaleDateString("en-IN")}` : ""}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Calendar className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-muted-foreground block">Registered On</span>
                    <span className="font-semibold">{new Date(activeProject.created_at).toLocaleDateString("en-IN")}</span>
                  </div>
                </div>

                {activeProject.address && (
                  <div className="flex items-start gap-2 sm:col-span-2">
                    <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div>
                      <span className="text-xs text-muted-foreground block">Address</span>
                      <span className="font-semibold">{activeProject.address}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2 sm:col-span-2">
                  <UserCheck className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-muted-foreground block">HR Coordinator</span>
                    <span className="font-semibold">
                      {activeProject.hr_intern_name || "HR Coordinator"}
                      {activeProject.hr_reference_id ? ` · ${activeProject.hr_reference_id}` : ""}
                      {activeProject.hr_contact_email ? ` (${activeProject.hr_contact_email})` : ""}
                    </span>
                  </div>
                </div>
              </div>

              {activeProject.requirements && (
                <div className="rounded-lg border bg-muted/20 p-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    Project Requirements
                  </p>
                  <p className="text-sm">{activeProject.requirements}</p>
                </div>
              )}

              {/* Payment Breakdown & Proofs */}
              <div className="rounded-lg border bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" /> Payment Summary
                  </p>
                  <p className="font-bold flex items-center">
                    <IndianRupee className="h-4 w-4" />
                    {activeProject.amount_inr.toLocaleString("en-IN")}
                  </p>
                </div>

                {(activeProject.project_category ?? "college_student") !== "college_student" && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-md border p-2">
                      <span className="text-muted-foreground block">50% Advance</span>
                      <strong className="text-sm">₹{activeProject.advance_amount_inr.toLocaleString("en-IN")}</strong>
                      {activeProject.advance_verified_at && (
                        <span className="block text-healthcare mt-0.5">
                          Verified {new Date(activeProject.advance_verified_at).toLocaleDateString("en-IN")}
                        </span>
                      )}
                    </div>
                    <div className="rounded-md border p-2">
                      <span className="text-muted-foreground block">50% Balance</span>
                      <strong className="text-sm">₹{activeProject.balance_amount_inr.toLocaleString("en-IN")}</strong>
                      {activeProject.balance_verified_at && (
                        <span className="block text-healthcare mt-0.5">
                          Verified {new Date(activeProject.balance_verified_at).toLocaleDateString("en-IN")}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {activeProject.payment_reference && (
                  <p className="text-xs text-muted-foreground">
                    Razorpay Payment ID: <strong className="font-mono text-foreground">{activeProject.payment_reference}</strong>
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {proofLinks.full && (
                    <Button size="sm" variant="outline" asChild className="gap-1.5">
                      <a href={proofLinks.full} target="_blank" rel="noreferrer">
                        <FileCheck2 className="h-3.5 w-3.5" /> Full Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                  {proofLinks.advance && (
                    <Button size="sm" variant="outline" asChild className="gap-1.5">
                      <a href={proofLinks.advance} target="_blank" rel="noreferrer">
                        <FileCheck2 className="h-3.5 w-3.5" /> Advance Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                  {proofLinks.balance && (
                    <Button size="sm" variant="outline" asChild className="gap-1.5">
                      <a href={proofLinks.balance} target="_blank" rel="noreferrer">
                        <FileCheck2 className="h-3.5 w-3.5" /> Balance Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                  {activeCanDownloadBill && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-1.5"
                      onClick={async () => {
                        try {
                          await downloadInvoicePdf({
                            invoiceNumber: activeIsFullyVerified
                              ? `INV-${activeProject.project_code}`
                              : `INV-${activeProject.project_code}-ADV`,
                            issuedAt:
                              (activeIsFullyVerified
                                ? activeProject.payment_verified_at
                                : activeProject.advance_verified_at || activeProject.advance_paid_at) ||
                              activeProject.updated_at,
                            internName: activeProject.contact_name || activeProject.student_name,
                            internEmail: activeProject.contact_email || "-",
                            internMobile: activeProject.mobile || undefined,
                            internCode: activeProject.project_code,
                            college: activeProject.college || undefined,
                            programTitle: activeIsFullyVerified
                              ? `${categoryLabel(activeProject.project_category)} - ${activeProject.project_title}`
                              : `${categoryLabel(activeProject.project_category)} (50% Advance) - ${activeProject.project_title}`,
                            amountInr: activeIsFullyVerified
                              ? activeProject.amount_inr
                              : activeProject.advance_amount_inr || activeProject.amount_inr,
                            razorpayPaymentId: activeIsFullyVerified
                              ? activeProject.balance_payment_id || activeProject.payment_reference || activeProject.advance_payment_id
                              : activeProject.advance_payment_id || activeProject.payment_reference,
                            paymentMode: "Razorpay - verified by HR",
                            paymentStatus: activeIsFullyVerified ? "PAID" : "ADVANCE PAID",
                          });
                          toast.success("Project bill PDF downloaded.");
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Could not download bill PDF.");
                        }
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {activeIsFullyVerified ? "Download Full Bill" : "Download Advance Bill"}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: Linked Login ID & Software Intern Execution */}
          <div className="space-y-6 lg:col-span-5">
            <Card className="border-primary/30 shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" /> Linked Portal Login ID
                </CardTitle>
                <CardDescription>
                  Expected ID series: <span className="font-mono">{categoryPrefix(activeProject.project_category)}-###</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {activeProject.project_portal_account_id ? (
                  <>
                    <div className="flex items-center justify-between rounded-lg border bg-primary/5 p-3">
                      <div>
                        <span className="text-xs text-muted-foreground block">Login ID</span>
                        <span className="text-xl font-mono font-bold text-primary">
                          {activeProject.project_portal_account_id}
                        </span>
                      </div>
                      <Badge className={activePortal?.status === "suspended" ? "bg-destructive text-white" : "bg-healthcare text-white"}>
                        {activePortal?.status ? activePortal.status.toUpperCase() : "LINKED"}
                      </Badge>
                    </div>
                    {activePortal ? (
                      <div className="space-y-2 rounded-lg border p-3 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Account Holder</span>
                          <span className="font-semibold text-right">{activePortal.full_name}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Login Email</span>
                          <span className="font-medium break-all text-right">{activePortal.email}</span>
                        </div>
                        {activePortal.mobile && (
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">Mobile</span>
                            <span className="font-medium text-right">{activePortal.mobile}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Category</span>
                          <span className="font-medium capitalize text-right">{activePortal.category}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Last Login</span>
                          <span className="font-medium text-right">
                            {new Date(activePortal.last_login_at).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Linked to login ID <strong className="font-mono">{activeProject.project_portal_account_id}</strong>.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed p-4 text-center space-y-2">
                    <p className="font-medium text-sm">No Portal Login ID linked yet</p>
                    <p className="text-xs text-muted-foreground">
                      Link this project to its {categoryPrefix(activeProject.project_category)} login ID on the Project Registration page.
                    </p>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/dashboard/hr/student-projects">Go to Project Registration</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-primary" /> Software Intern Assignment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <span className="text-xs text-muted-foreground block">Assigned Software Intern</span>
                    <span className="font-semibold">
                      {activeProject.assigned_software_intern_ref || "Not assigned yet"}
                    </span>
                  </div>
                  <Badge variant={activeProject.work_status === "completed" ? "default" : "secondary"} className="capitalize">
                    {(activeProject.work_status || "not_started").replace(/_/g, " ")}
                  </Badge>
                </div>
                {activeProject.work_status_updated_at && (
                  <p className="text-xs text-muted-foreground">
                    Status updated {new Date(activeProject.work_status_updated_at).toLocaleString("en-IN")}
                  </p>
                )}
                {activeProject.work_status_note && (
                  <p className="rounded-md bg-muted/30 p-2.5 text-xs">{activeProject.work_status_note}</p>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    {activeCanDownloadBill ? "Eligible for Software Intern execution" : "Awaiting verified payment"}
                  </span>
                  <Button asChild size="sm" variant="ghost">
                    <Link to="/dashboard/hr/student-projects">Update</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Registered Projects Directory */}
      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <FolderGit2 className="h-5 w-5 text-primary" /> Registered Projects Directory ({filteredProjects.length})
              </CardTitle>
              <CardDescription>Click any project below to load its Project ID, linked Login ID, and details above.</CardDescription>
            </div>
            <Tabs value={categoryFilter} onValueChange={(v) => setCategoryFilter(v as typeof categoryFilter)}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="college_student">Student (STP)</TabsTrigger>
                <TabsTrigger value="individual_client">Client (CLP)</TabsTrigger>
                <TabsTrigger value="company">Company (CMP)</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {filteredProjects.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No projects registered in this category yet.</p>
          ) : (
            filteredProjects.map((item) => {
              const isSelected = activeProject?.project_code === item.project_code;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void inspectQuery(item.project_code, true)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors flex flex-wrap items-center justify-between gap-3 ${
                    isSelected ? "border-primary bg-primary/5" : "bg-card hover:bg-muted/30"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="font-mono">
                        {item.project_code}
                      </Badge>
                      <Badge variant="outline" className="font-mono">
                        Login ID: {item.project_portal_account_id || "Unlinked"}
                      </Badge>
                      <span className="font-semibold text-sm">{item.project_title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.contact_name || item.student_name} · ₹{item.amount_inr.toLocaleString("en-IN")} · {item.duration_days || 3} days
                      {item.assigned_software_intern_ref ? ` · Intern: ${item.assigned_software_intern_ref}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {paymentStatusBadge(item)}
                    {isSelected && <CheckCircle2 className="h-4 w-4 text-primary" />}
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default HRProjectDashboardPage;
