import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileCheck2,
  FolderPlus,
  IndianRupee,
  Loader2,
  Plus,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fetchUserInternshipByProgram } from "@/lib/internshipDb";
import {
  assignStudentProjectToSoftwareIntern,
  countTask4Progress,
  createStudentProject,
  fetchHrStudentProjects,
  getStudentProjectPaymentProofUrl,
  linkProjectToPortalAccount,
  reviewStudentProjectPayment,
  STUDENT_PROJECTS_UPDATED_EVENT,
} from "@/lib/studentProjectsStore";
import {
  STUDENT_PROJECT_PRICE_OPTIONS,
  type HrStudentProject,
  type InternshipRecord,
  type StudentProjectCategory,
  type StudentProjectPaymentStage,
} from "@/types/internship";

type ProjectWithProofLinks = HrStudentProject & {
  payment_proof_signed_url?: string | null;
  advance_proof_signed_url?: string | null;
  balance_proof_signed_url?: string | null;
};

const categories: { value: StudentProjectCategory; label: string; description: string }[] = [
  { value: "college_student", label: "College Student Project", description: "Student portal project · full payment" },
  { value: "individual_client", label: "Individual Client Project", description: "Client portal project · 50% advance and balance" },
  { value: "company", label: "Company Project", description: "Company portal project · 50% advance and balance" },
];

const categoryPortal = (category: StudentProjectCategory) => category === "college_student" ? "student" : category === "individual_client" ? "client" : "company";
const categoryLoginPrefix = (category: StudentProjectCategory) => category === "college_student" ? "STP" : category === "individual_client" ? "CLP" : "CMP";
const categoryDuration = (category: StudentProjectCategory) => category === "college_student" ? 3 : category === "individual_client" ? 7 : 15;
const projectContactLabel = (category: StudentProjectCategory) => category === "college_student" ? "Student Name" : category === "individual_client" ? "Client Name" : "Company Name";

const paymentStatusBadge = (status: HrStudentProject["payment_status"]) => {
  if (status === "fully_paid") return <Badge className="bg-healthcare text-white">All payments verified</Badge>;
  if (status === "payment_rejected") return <Badge variant="destructive">Proof marked not valid</Badge>;
  if (["payment_submitted", "advance_submitted", "balance_submitted"].includes(status)) return <Badge className="bg-amber-500 text-white">Proof submitted · HR review</Badge>;
  if (status === "advance_paid") return <Badge variant="secondary">Advance verified · balance due</Badge>;
  if (status === "awaiting_advance") return <Badge variant="outline">Awaiting 50% advance</Badge>;
  if (status === "awaiting_balance") return <Badge variant="outline">Awaiting 50% balance</Badge>;
  return <Badge variant="outline">Awaiting full payment</Badge>;
};

const HRStudentProjectsPage = () => {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [workingCode, setWorkingCode] = useState<string | null>(null);
  const [internship, setInternship] = useState<InternshipRecord | null>(null);
  const [projects, setProjects] = useState<ProjectWithProofLinks[]>([]);
  const [category, setCategory] = useState<StudentProjectCategory>("college_student");
  const [internReferences, setInternReferences] = useState<Record<string, string>>({});
  const [portalIds, setPortalIds] = useState<Record<string, string>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: "",
    college: "",
    contact_name: "",
    email: "",
    mobile: "",
    address: "",
    project_title: "",
    description: "",
    requirements: "",
    amount_inr: "4000",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const intern = user ? await fetchUserInternshipByProgram(user.id, "hr") : null;
      setInternship(intern);
      const list = await fetchHrStudentProjects({ internshipId: intern?.id ?? null, hrInternId: user?.id ?? null });
      const withProofLinks = await Promise.all(list.map(async (project) => ({
        ...project,
        payment_proof_signed_url: await getStudentProjectPaymentProofUrl(project.payment_proof_url),
        advance_proof_signed_url: await getStudentProjectPaymentProofUrl(project.advance_proof_url),
        balance_proof_signed_url: await getStudentProjectPaymentProofUrl(project.balance_proof_url),
      })));
      setProjects(withProofLinks);
      setPortalIds((current) => {
        const next = { ...current };
        for (const project of list) next[project.project_code] ??= project.project_portal_account_id || "";
        return next;
      });
      setInternReferences((current) => {
        const next = { ...current };
        for (const project of list) next[project.project_code] ??= project.assigned_software_intern_ref || "";
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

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

  const studentProjects = projects.filter((project) => (project.project_category ?? "college_student") === "college_student");
  const progress = countTask4Progress(studentProjects);

  const handleCategoryChange = (value: string) => {
    const nextCategory = value as StudentProjectCategory;
    setCategory(nextCategory);
    setForm((current) => ({ ...current, amount_inr: nextCategory === "college_student" ? "4000" : "" }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const personName = category === "company" ? form.name : category === "individual_client" ? form.contact_name || form.name : form.name;
    if (!personName.trim() || !form.project_title.trim() || !form.mobile.trim() || !form.description.trim() || !form.requirements.trim()) {
      toast.error("Fill in the contact name, project, mobile, description, and requirements.");
      return;
    }
    if (category === "college_student" && !form.college.trim()) {
      toast.error("Enter the student's college.");
      return;
    }
    if (category !== "college_student" && !form.address.trim()) {
      toast.error("Enter the client or company address.");
      return;
    }
    const enteredFee = Number(form.amount_inr);
    const minimumFee = category === "college_student" ? 2 : 4;
    if (!Number.isInteger(enteredFee) || !Number.isFinite(enteredFee) || enteredFee < minimumFee) {
      toast.error(category === "college_student"
        ? "Enter a project fee of at least ₹2."
        : "Set a total fee of at least ₹4 so both 50% payments are at least ₹2.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createStudentProject({
        internshipId: internship?.id ?? null,
        hrInternId: user?.id ?? null,
        hrReferenceId: internship?.intern_code ?? null,
        hrInternName: profile?.full_name || user?.email || "HR Intern",
        hrContactEmail: user?.email || null,
        studentName: category === "company" ? form.name : personName,
        college: category === "college_student" ? form.college : "",
        year: "",
        contactName: category === "company" ? form.contact_name : personName,
        contactEmail: form.email,
        mobile: form.mobile,
        address: form.address,
        projectTitle: form.project_title,
        projectDescription: form.description,
        requirements: form.requirements,
        projectCategory: category,
        durationDays: categoryDuration(category),
        paymentFlow: category === "college_student" ? "full" : "split",
        amountInr: Number(form.amount_inr),
      });
      toast.success(`${created.project_code} created. Link it manually to the ${categoryLoginPrefix(category)} login ID below.`);
      setForm({ name: "", college: "", contact_name: "", email: "", mobile: "", address: "", project_title: "", description: "", requirements: "", amount_inr: category === "college_student" ? "4000" : "" });
      setPortalIds((current) => ({ ...current, [created.project_code]: "" }));
      await loadProjects();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the project in Supabase.");
    } finally {
      setSubmitting(false);
    }
  };

  const linkPortalId = async (project: HrStudentProject) => {
    const projectCategory = project.project_category ?? "college_student";
    const expectedPrefix = categoryLoginPrefix(projectCategory);
    const accountId = (portalIds[project.project_code] || "").trim().toUpperCase();
    if (!new RegExp("^" + expectedPrefix + "-\\d+$").test(accountId)) {
      const projectType = projectCategory === "college_student" ? "Student" : projectCategory === "individual_client" ? "Client" : "Company";
      toast.error(projectType + " projects must use an " + expectedPrefix + " login ID, such as " + expectedPrefix + "-001.");
      return;
    }
    setWorkingCode(project.project_code);
    try {
      await linkProjectToPortalAccount({ projectCode: project.project_code, projectAccountId: accountId });
      toast.success(`${portalIds[project.project_code]} linked to ${project.project_code}.`);
      await loadProjects();
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : error && typeof error === "object" && "message" in error && typeof error.message === "string"
          ? error.message
          : "";
      toast.error(/active login ID was not found/i.test(message)
        ? "No active " + expectedPrefix + " login ID was found. Create or activate that account before linking it."
        : message || "Could not link this project login.");
    } finally {
      setWorkingCode(null);
    }
  };

  const reviewProof = async (project: HrStudentProject, stage: StudentProjectPaymentStage, isValid: boolean) => {
    setWorkingCode(`${project.project_code}:${stage}`);
    try {
      await reviewStudentProjectPayment({
        projectCode: project.project_code,
        verifiedBy: user?.id || "",
        paymentStage: stage,
        isValid,
        note: reviewNotes[`${project.project_code}:${stage}`],
      });
      toast.success(isValid ? `${stage === "full" ? "Full payment" : `${stage} payment`} marked valid.` : "Proof marked not valid. The project login can resubmit it.");
      await loadProjects();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the payment review.");
    } finally {
      setWorkingCode(null);
    }
  };

  const assignProject = async (project: HrStudentProject) => {
    setWorkingCode(project.project_code);
    try {
      await assignStudentProjectToSoftwareIntern({ projectCode: project.project_code, internReference: internReferences[project.project_code] || "" });
      toast.success(`${project.project_code} assigned to ${internReferences[project.project_code]}.`);
      await loadProjects();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not assign this project.");
    } finally {
      setWorkingCode(null);
    }
  };

  const renderProofReview = (project: ProjectWithProofLinks, stage: StudentProjectPaymentStage, url?: string | null, name?: string | null) => {
    if (!url) return null;
    const statusMatches = stage === "full"
      ? project.payment_status === "payment_submitted"
      : stage === "advance"
        ? project.payment_status === "advance_submitted"
        : project.payment_status === "balance_submitted";
    const proofName = name || `${stage === "full" ? "Full payment" : stage} proof`;
    const key = `${project.project_code}:${stage}`;
    return (
      <div key={stage} className="rounded-lg border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-medium"><FileCheck2 className="h-4 w-4 text-primary" />{proofName}</p>
          <Button size="sm" variant="outline" asChild className="gap-1.5"><a href={url} target="_blank" rel="noreferrer"><ExternalLink className="h-3.5 w-3.5" /> View proof</a></Button>
        </div>
        {statusMatches && (
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <div className="space-y-1"><Label htmlFor={`review-note-${key}`}>HR note (optional)</Label><Input id={`review-note-${key}`} value={reviewNotes[key] || ""} onChange={(event) => setReviewNotes({ ...reviewNotes, [key]: event.target.value })} placeholder="Explain if the screenshot is not valid" /></div>
            <Button onClick={() => void reviewProof(project, stage, false)} variant="destructive" disabled={workingCode === key} className="gap-1.5"><XCircle className="h-4 w-4" /> Not valid</Button>
            <Button onClick={() => void reviewProof(project, stage, true)} disabled={workingCode === key} className="gap-1.5"><ShieldCheck className="h-4 w-4" /> Valid</Button>
          </div>
        )}
      </div>
    );
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2"><Link to="/dashboard/hr" className="gap-1.5"><ArrowLeft className="h-4 w-4" /> Back to HR Tasks</Link></Button>
          <h2 className="text-2xl font-heading font-bold">Task 4 — Project Registration</h2>
          <p className="text-sm text-muted-foreground">Create student, client, or company projects; link their portal login; review payments and assign paid work.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard/hr/project-dashboard">HR Project Dashboard</Link>
          </Button>
          <Badge className={progress.isCompleted ? "bg-healthcare text-white" : "bg-primary/10 text-primary border-primary/20"}>{progress.fullyPaidCount} / 5 student projects fully verified</Badge>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-2 pt-6">
          <div className="flex items-center justify-between text-sm"><span className="font-medium">Student project target</span><span className="text-muted-foreground">{progress.fullyPaidCount} / 5</span></div>
          <Progress value={Math.min(100, progress.fullyPaidCount / 5 * 100)} className="h-2.5" />
        </CardContent>
      </Card>

      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FolderPlus className="h-5 w-5 text-primary" /> Register a Project</CardTitle>
          <CardDescription>Project codes use STP, CLP, or CMP plus the annual sequence. Link the generated project code manually to the matching portal login ID.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <RadioGroup value={category} onValueChange={handleCategoryChange} className="grid gap-3 md:grid-cols-3">
            {categories.map((item) => (
              <Label key={item.value} htmlFor={`project-category-${item.value}`} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${category === item.value ? "border-primary bg-primary/5" : "bg-card"}`}>
                <RadioGroupItem id={`project-category-${item.value}`} value={item.value} className="mt-1" />
                <span className="space-y-1"><span className="block font-semibold">{item.label}</span><span className="block text-xs font-normal text-muted-foreground">{item.description}</span></span>
              </Label>
            ))}
          </RadioGroup>

          <form onSubmit={handleSubmit} className="grid gap-4 border-t pt-5 md:grid-cols-2">
            {category === "company" ? (
              <>
                <div className="space-y-1.5"><Label>Company Name *</Label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Company name" /></div>
                <div className="space-y-1.5"><Label>Contact Person *</Label><Input value={form.contact_name} onChange={(event) => setForm({ ...form, contact_name: event.target.value })} placeholder="Primary contact" /></div>
              </>
            ) : (
              <div className="space-y-1.5"><Label>{projectContactLabel(category)} *</Label><Input value={category === "individual_client" ? form.contact_name || form.name : form.name} onChange={(event) => setForm({ ...form, name: event.target.value, contact_name: category === "individual_client" ? event.target.value : form.contact_name })} placeholder={category === "college_student" ? "Student full name" : "Client full name"} /></div>
            )}
            {category === "college_student" && <div className="space-y-1.5"><Label>College *</Label><Input value={form.college} onChange={(event) => setForm({ ...form, college: event.target.value })} placeholder="College or university" /></div>}
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Contact email" /></div>
            <div className="space-y-1.5"><Label>Mobile Number *</Label><Input value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} placeholder="+91 98765 43210" /></div>
            {category !== "college_student" && <div className="space-y-1.5"><Label>Address *</Label><Input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="Client or company address" /></div>}
            <div className="space-y-1.5 md:col-span-2"><Label>Project *</Label><Input value={form.project_title} onChange={(event) => setForm({ ...form, project_title: event.target.value })} placeholder="Project name" /></div>
            <div className="space-y-1.5 md:col-span-2"><Label>Description *</Label><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the project" rows={3} /></div>
            <div className="space-y-1.5 md:col-span-2"><Label>Requirements *</Label><Textarea value={form.requirements} onChange={(event) => setForm({ ...form, requirements: event.target.value })} placeholder="Features, deliverables, and acceptance requirements" rows={3} /></div>
            <div className="space-y-1.5">
              <Label>{category === "college_student" ? "Project Fee *" : "Total Fee Set by HR (INR) *"}</Label>
              {category === "college_student" ? (
                <Select value={form.amount_inr} onValueChange={(amount_inr) => setForm({ ...form, amount_inr })}>
                  <SelectTrigger><SelectValue placeholder="Select amount" /></SelectTrigger>
                  <SelectContent>{STUDENT_PROJECT_PRICE_OPTIONS.map((price) => <SelectItem key={price} value={String(price)}>₹{price.toLocaleString("en-IN")}</SelectItem>)}</SelectContent>
                </Select>
              ) : <Input type="number" min="4" step="1" value={form.amount_inr} onChange={(event) => setForm({ ...form, amount_inr: event.target.value })} placeholder="Enter total project fee" />}
              <p className="text-xs text-muted-foreground">{category === "college_student" ? "Full Razorpay payment · 3 days" : `Razorpay 50% advance + 50% balance (₹2 minimum per payment) · ${categoryDuration(category)} days`}</p>
            </div>
            <div className="flex items-end justify-end md:col-span-2">
              <Button type="submit" disabled={submitting} className="gap-2">{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save Project &amp; Generate Code</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Registered Projects ({projects.length})</CardTitle><CardDescription>Link the STP/CLP/CMP project code to its STP/CLP/CMP login ID. Review each receipt before validating payment.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {projects.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No projects registered yet.</p> : projects.map((project) => {
            const projectCategory = project.project_category ?? "college_student";
            const canAssignIntern =
              (project.payment_status === "fully_paid" && Boolean(project.payment_verified_at)) ||
              (projectCategory !== "college_student" && (
                Boolean(project.advance_verified_at) ||
                ["advance_paid", "awaiting_balance", "balance_submitted"].includes(project.payment_status)
              ));
            const proofs = [
              ["full", project.payment_proof_signed_url, project.payment_proof_name],
              ["advance", project.advance_proof_signed_url, project.advance_proof_name],
              ["balance", project.balance_proof_signed_url, project.balance_proof_name],
            ] as const;
            return (
              <div key={project.id} className="space-y-4 rounded-xl border bg-muted/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary" className="font-mono">{project.project_code}</Badge><Badge variant="outline">{categories.find((item) => item.value === projectCategory)?.label}</Badge><h4 className="font-semibold">{project.project_title}</h4></div>
                    <p className="text-xs text-muted-foreground">{projectContactLabel(projectCategory)}: {project.contact_name || project.student_name}{project.college ? ` · ${project.college}` : ""}{project.mobile ? ` · ${project.mobile}` : ""}</p>
                    {project.contact_email && <p className="text-xs text-muted-foreground">{project.contact_email}</p>}
                    {project.address && <p className="text-xs text-muted-foreground">{project.address}</p>}
                    <p className="text-sm">{project.project_description}</p>
                    {project.requirements && <p className="text-xs"><strong>Requirements:</strong> {project.requirements}</p>}
                    <p className="flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" /> {project.duration_days} days from registration</p>
                  </div>
                  <div className="space-y-1 text-right">{paymentStatusBadge(project.payment_status)}<p className="flex items-center justify-end gap-0.5 text-sm font-bold"><IndianRupee className="h-3.5 w-3.5" />{project.amount_inr.toLocaleString("en-IN")}</p>{project.payment_status !== "fully_paid" && projectCategory !== "college_student" && <p className="text-xs text-muted-foreground">Advance ₹{project.advance_amount_inr.toLocaleString("en-IN")} · Balance ₹{project.balance_amount_inr.toLocaleString("en-IN")}</p>}</div>
                </div>

                {project.payment_rejection_note && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">HR note: {project.payment_rejection_note}</p>}

                <div className="space-y-2 rounded-lg border bg-card p-3">
                  <Label htmlFor={`portal-id-${project.project_code}`}>Manually link to {categoryLoginPrefix(projectCategory)} login ID</Label>
                  <div className="flex flex-wrap gap-2">
                    <Input id={`portal-id-${project.project_code}`} value={portalIds[project.project_code] ?? ""} onChange={(event) => setPortalIds({ ...portalIds, [project.project_code]: event.target.value.toUpperCase() })} placeholder={categoryLoginPrefix(projectCategory) + "-001"} className="min-w-[180px] flex-1 font-mono" />
                    <Button type="button" variant="outline" onClick={() => void linkPortalId(project)} disabled={workingCode === project.project_code} className="gap-2">{workingCode === project.project_code ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{project.project_portal_account_id ? "Update Link" : "Link Login ID"}</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Student projects use STP IDs, client projects use CLP IDs, and company projects use CMP IDs.</p>
                  {project.project_portal_account_id && <p className="text-xs text-healthcare">{project.project_portal_account_id} linked to {project.project_code}</p>}
                </div>

                <div className="space-y-2">
                  {proofs.map(([proofStage, url, name]) => url ? renderProofReview(project, proofStage, url, name) : null)}
                </div>

                <div className="space-y-2 border-t pt-3">
                  <Label htmlFor={`intern-ref-${project.project_code}`}>Assign to Software Intern by ID, email, or mobile</Label>
                  <div className="flex flex-wrap gap-2">
                    <Input id={`intern-ref-${project.project_code}`} value={internReferences[project.project_code] ?? ""} onChange={(event) => setInternReferences({ ...internReferences, [project.project_code]: event.target.value })} placeholder="e.g. SWI-002, intern@example.com, or 9876543210" className="min-w-[240px] flex-1" disabled={!canAssignIntern} />
                    <Button type="button" variant="outline" onClick={() => void assignProject(project)} disabled={!canAssignIntern || workingCode === project.project_code} className="gap-2">{workingCode === project.project_code ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{project.assigned_software_intern_ref ? "Update Assignment" : "Assign Project"}</Button>
                  </div>
                  {!canAssignIntern && (
                    <p className="text-xs text-muted-foreground">
                      {projectCategory === "college_student"
                        ? "Unlocks after HR verifies the full payment."
                        : "Unlocks after HR verifies the 50% advance payment."}
                    </p>
                  )}
                  {project.assigned_software_intern_ref && <p className="text-xs text-healthcare">Assigned to {project.assigned_software_intern_ref} · Work status: {(project.work_status || "not_started").replace(/_/g, " ")}</p>}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export default HRStudentProjectsPage;
