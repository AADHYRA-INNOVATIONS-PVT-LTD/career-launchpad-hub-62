import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  FileCheck,
  FolderPlus,
  Loader2,
  Lock,
  Plus,
  Rocket,
  Send,
  Sparkles,
  Trophy,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchHrWorkspaceData, fetchUserInternshipByProgram, fetchUserInternships, untypedSupabase } from "@/lib/internshipDb";
import { computeHrUnlockState, HR_WORKSPACE_UPDATED_EVENT } from "@/lib/hrChatbotGuide";
import {
  computeHrTaskDueAt,
  formatHrTaskCountdown,
  getHrTasksNeedingTimerSync,
  HR_TASK_DEFAULTS,
  HR_TASK_DURATION_DAYS,
} from "@/lib/hrTaskTimers";
import {
  countTask4Progress,
  fetchHrStudentProjects,
  STUDENT_PROJECTS_UPDATED_EVENT,
} from "@/lib/studentProjectsStore";
import type {
  CandidateRecord,
  ClientRecord,
  HrStudentProject,
  HrTaskSubmission,
  InternDocument,
  InternshipProject,
  InternshipRecord,
  InterviewerRecord,
  InvoiceRecord,
  Task3Option,
  Task3Selection,
} from "@/types/internship";
import { InternDocumentsPanel } from "@/components/internship/InternDocumentsPanel";
import { HrProjectAssignmentWorkspace } from "@/components/internship/HrProjectAssignmentWorkspace";

interface CertLite {
  id: string;
  certificate_id: string;
  certificate_type: string;
  issue_date: string;
  verified: boolean | null;
}

const HR_TRAINING_MODULES = [
  { title: "1. HR Training & Orientation", desc: "Policies, professional communication, ATS workflow & daily reporting etiquette." },
  { title: "2. Recruitment Fundamentals", desc: "Sourcing channels, JD breakdown, outreach scripts & recruitment funnel." },
  { title: "3. Candidate Screening", desc: "Resume evaluation, eligibility checks, duplicate prevention & pre-screening." },
  { title: "4. Talent Acquisition & Onboarding", desc: "Pipeline coordination, payment verification & onboarding tracking." },
];

const TASK1_STEPS = [
  "Identify potential candidates interested in Software engineering internships.",
  "Share Aadhyra Innovations paid Software Internship details & enrollment link.",
  "Collect complete candidate details accurately.",
  "Conduct preliminary screening for interest & eligibility.",
  "Coordinate with the Aadhyra recruitment team.",
  "Submit selected candidates below with your HR Reference ID & payment reference.",
  "Track candidate approval and onboarding status (min 2 distinct paid Software interns).",
];

const TASK2_STEPS = [
  "Identify eligible candidates interested in the HR Internship program.",
  "Explain the selected 1–6 month HR Internship (₹299 enrollment) & career exposure.",
  "Collect complete candidate details (target: 8–10 paid HR interns).",
  "Conduct preliminary screening calls.",
  "Coordinate enrollment & payment verification with the recruitment team.",
  "Submit candidates below with payment reference and onboarding status.",
  "Track approval and onboarding (at least 8 distinct paid HR interns approved & onboarded).",
];

const TASK3_OPTIONS: Array<{
  value: Task3Option;
  title: string;
  badge: string;
  subtitle: string;
  completionText: string;
  icon: typeof Code2;
}> = [
  {
    value: "working_project",
    title: "Option 1 – Working Project Submission",
    badge: "Software Project",
    subtitle: "Bring fully functional software projects with source code, tech stack, and working demonstration.",
    completionText: "Completion condition: Project submitted and approved by Admin.",
    icon: Code2,
  },
  {
    value: "recruit_interviewers",
    title: "Option 2 – Interviewer Recruitment",
    badge: "100 Target · 80 Verified",
    subtitle: "Recruit at least 100 interviewers across technical domains with expertise, experience & availability.",
    completionText: "Completion condition: At least 80 distinct interviewers verified & approved by Admin.",
    icon: Users,
  },
  {
    value: "client_onboarding",
    title: "Option 3 – Client Onboarding",
    badge: "B2B Client",
    subtitle: "Bring new clients to Aadhyra Innovations with contact details, required services & meeting details.",
    completionText: "Completion condition: Client successfully verified and onboarded by the company.",
    icon: Building2,
  },
];

const statusBadge = (status: string) => {
  switch (status) {
    case "approved":
    case "verified":
    case "onboarded":
      return <Badge className="bg-healthcare text-white capitalize">{status}</Badge>;
    case "rejected":
      return <Badge variant="destructive" className="capitalize">{status}</Badge>;
    case "submitted":
    case "under_review":
    case "selected":
      return <Badge className="bg-primary/15 text-primary border-primary/20 capitalize">{status.replace("_", " ")}</Badge>;
    default:
      return <Badge variant="outline" className="capitalize">{status.replace("_", " ")}</Badge>;
  }
};

const HRInternDashboard = ({ defaultTab = "tasks" }: { defaultTab?: string }) => {
  const { user, profile, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [internship, setInternship] = useState<InternshipRecord | null>(null);
  const [softwareOnlyRedirect, setSoftwareOnlyRedirect] = useState(false);
  const [tasks, setTasks] = useState<HrTaskSubmission[]>([]);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [task3Selection, setTask3Selection] = useState<Task3Selection | null>(null);
  const [projects, setProjects] = useState<InternshipProject[]>([]);
  const [interviewers, setInterviewers] = useState<InterviewerRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [studentProjects, setStudentProjects] = useState<HrStudentProject[]>([]);
  const [documents, setDocuments] = useState<InternDocument[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [certificates, setCertificates] = useState<CertLite[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const timerSyncKeysRef = useRef<Set<string>>(new Set());

  const todayStr = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [task1Form, setTask1Form] = useState({
    full_name: "",
    email: "",
    phone: "",
    internship_type: "Paid Software Internship (₹4,999)",
    application_date: todayStr,
    recruitment_status: "submitted",
    payment_reference: "",
    notes: "",
  });

  const [task2Form, setTask2Form] = useState({
    full_name: "",
    email: "",
    phone: "",
    internship_category: "Paid HR Internship (₹299)",
    application_date: todayStr,
    selection_status: "submitted",
    onboarding_status: "pending",
    payment_reference: "",
    notes: "",
  });

  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    tech_stack: "",
    repo_url: "",
    live_url: "",
    doc_url: "",
  });

  const [interviewerForm, setInterviewerForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    domain: "",
    experience_years: "3",
    availability: "Weekdays Evening / Weekends",
    company: "",
    designation: "",
  });

  const [clientForm, setClientForm] = useState({
    company_name: "",
    contact_person: "",
    email: "",
    phone: "",
    service_scope: "",
    meeting_details: "",
    deal_value_inr: "",
  });

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const intern = await fetchUserInternshipByProgram(user.id, "hr");
      setInternship(intern);
      if (!intern && !isAdmin) {
        const allInterns = await fetchUserInternships(user.id);
        const hasSw = allInterns.some((i) => i.program_type === "software" && (i.status === "active" || i.status === "completed"));
        if (hasSw) {
          setSoftwareOnlyRedirect(true);
          return;
        }
      }
      if (intern) {
        const [data, studentPrjs] = await Promise.all([
          fetchHrWorkspaceData(user.id, intern.id),
          fetchHrStudentProjects({ internshipId: intern.id, hrInternId: user.id }),
        ]);
        setTasks(data.tasks);
        setCandidates(data.candidates);
        setTask3Selection(data.task3Selection);
        setProjects(data.projects);
        setInterviewers(data.interviewers);
        setClients(data.clients);
        setStudentProjects(studentPrjs);
        setDocuments(data.documents);
        setInvoices(data.invoices);
        setCertificates(data.certificates as CertLite[]);
      } else {
        const studentPrjs = await fetchHrStudentProjects({ hrInternId: user.id });
        setStudentProjects(studentPrjs);
      }
      window.dispatchEvent(new CustomEvent(HR_WORKSPACE_UPDATED_EVENT));
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    void loadWorkspace();
    const syncStudentProjects = () => {
      void fetchHrStudentProjects({
        internshipId: internship?.id ?? null,
        hrInternId: user?.id ?? null,
      }).then(setStudentProjects);
    };
    window.addEventListener(STUDENT_PROJECTS_UPDATED_EVENT, syncStudentProjects);
    window.addEventListener("storage", syncStudentProjects);
    return () => {
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, syncStudentProjects);
      window.removeEventListener("storage", syncStudentProjects);
    };
  }, [loadWorkspace, internship?.id, user?.id]);

  const hrRefId = internship?.intern_code || "PENDING-ENROLLMENT";
  const hrInternName = profile?.full_name || user?.email || "HR Intern";

  const task1Candidates = candidates.filter((c) => c.task_number === 1);
  const task2Candidates = candidates.filter((c) => c.task_number === 2);

  const task1Record = tasks.find((t) => t.task_number === 1);
  const task2Record = tasks.find((t) => t.task_number === 2);
  const task3Record = tasks.find((t) => t.task_number === 3);
  const task4Record = tasks.find((t) => t.task_number === 4);

  const {
    task1ApprovedOnboarded,
    task2ApprovedOnboarded,
    task1Completed,
    task2Unlocked,
    task2Completed,
    task3Unlocked,
    task3Completed,
    verifiedInterviewersCount,
  } = computeHrUnlockState({
    isLoggedIn: Boolean(user),
    internship,
    tasks,
    candidates,
    task3Selection,
    projects,
    interviewers,
    clients,
  });

  const task4Unlocked = Boolean(internship) && task3Completed;
  const task4Progress = countTask4Progress(studentProjects);
  const task4Completed = task4Progress.isCompleted;

  const task1Expired = Boolean(internship && !task1Completed && (!task1Record?.due_at || new Date(task1Record.due_at).getTime() <= clockNow));
  const task2Expired = Boolean(task2Unlocked && !task2Completed && (!task2Record?.due_at || new Date(task2Record.due_at).getTime() <= clockNow));
  const task3Expired = Boolean(task3Unlocked && !task3Completed && (!task3Record?.due_at || new Date(task3Record.due_at).getTime() <= clockNow));
  const task4Expired = Boolean(task4Unlocked && !task4Completed && (!task4Record?.due_at || new Date(task4Record.due_at).getTime() <= clockNow));

  useEffect(() => {
    if (!internship || !user) return;

    const tasksToSync = getHrTasksNeedingTimerSync(
      [
        { taskNumber: 1, unlocked: true, completed: task1Completed, record: task1Record },
        { taskNumber: 2, unlocked: task2Unlocked, completed: task2Completed, record: task2Record },
        { taskNumber: 3, unlocked: task3Unlocked, completed: task3Completed, record: task3Record },
        { taskNumber: 4, unlocked: task4Unlocked, completed: task4Completed, record: task4Record },
      ],
      clockNow,
    ).filter((item) => {
      const syncKey = `${internship.id}:${item.taskNumber}:${item.previousDueAt ?? "null"}:${item.reason}`;
      return !timerSyncKeysRef.current.has(syncKey);
    });

    if (tasksToSync.length === 0) return;

    const activeSyncKeys = tasksToSync.map(
      (item) => `${internship.id}:${item.taskNumber}:${item.previousDueAt ?? "null"}:${item.reason}`,
    );
    activeSyncKeys.forEach((key) => timerSyncKeysRef.current.add(key));

    let cancelled = false;
    const startedAt = Date.now();
    void Promise.all(
      tasksToSync.map(({ taskNumber, durationDays, hasRow, previousDueAt }) => {
        const nextDueAt = computeHrTaskDueAt(durationDays, startedAt);
        if (!hasRow) {
          const meta = HR_TASK_DEFAULTS[taskNumber];
          return untypedSupabase
            .from("hr_task_submissions")
            .upsert(
              {
                internship_id: internship.id,
                user_id: user.id,
                task_number: taskNumber,
                title: meta.title,
                target_count: meta.targetCount,
                due_at: nextDueAt,
              },
              { onConflict: "internship_id,task_number" },
            )
            .select("task_number");
        }
        const query = untypedSupabase
          .from("hr_task_submissions")
          .update({ due_at: nextDueAt })
          .eq("internship_id", internship.id)
          .eq("task_number", taskNumber);
        return (previousDueAt === null ? query.is("due_at", null) : query.eq("due_at", previousDueAt)).select("task_number");
      }),
    )
      .then(async (results) => {
        const failed = results.find(({ error }) => error);
        if (failed?.error) throw failed.error;
        if (!cancelled && results.some(({ data }) => (data?.length ?? 0) > 0)) {
          const restartedTasks = tasksToSync.filter((t) => t.reason === "restart").map((t) => `Task ${t.taskNumber}`);
          if (restartedTasks.length > 0) {
            toast.info(`${restartedTasks.join(", ")} deadline elapsed without completion — timer restarted from day 1.`);
          }
          await loadWorkspace();
        }
      })
      .catch((error: unknown) => {
        activeSyncKeys.forEach((key) => timerSyncKeysRef.current.delete(key));
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "Could not start the task countdown.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    internship?.id,
    user?.id,
    loadWorkspace,
    task1Completed,
    task1Expired,
    task1Record?.due_at,
    task2Unlocked,
    task2Completed,
    task2Expired,
    task2Record?.due_at,
    task3Unlocked,
    task3Completed,
    task3Expired,
    task3Record?.due_at,
    task4Unlocked,
    task4Completed,
    task4Expired,
    task4Record?.due_at,
  ]);

  const completedTasksCount = [task1Completed, task2Completed, task3Completed, task4Completed].filter(Boolean).length;
  const overallProgress = Math.round((completedTasksCount / 4) * 100);

  const submitCandidate = async (taskNum: 1 | 2) => {
    if (!user || !internship) {
      toast.error("Please enroll in the HR Internship (₹299) to submit candidates.");
      return;
    }

    const fullName = taskNum === 1 ? task1Form.full_name : task2Form.full_name;
    const email = taskNum === 1 ? task1Form.email : task2Form.email;
    const phone = taskNum === 1 ? task1Form.phone : task2Form.phone;

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      toast.error("Candidate name, email, and phone number are required.");
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedPhone = phone.replace(/[^0-9]/g, "");
      if (normalizedPhone.length < 10) {
        toast.error("Enter a valid 10-digit phone number.");
        return;
      }

      const { data: dupes } = await untypedSupabase
        .from("candidates")
        .select("id")
        .or(`email_lower.eq.${normalizedEmail},phone_digits.eq.${normalizedPhone}`)
        .limit(1);

      if (dupes && dupes.length > 0) {
        toast.error("Duplicate candidate detected: email or phone is already submitted.");
        return;
      }

      const payload =
        taskNum === 1
          ? {
              internship_id: internship.id,
              hr_intern_id: user.id,
              task_number: 1,
              candidate_type: "paid_software_intern",
              full_name: fullName.trim(),
              email: email.trim(),
              phone: phone.trim(),
              program_interested: task1Form.internship_type,
              internship_category: task1Form.internship_type,
              hr_reference_id: hrRefId,
              hr_intern_name: hrInternName,
              application_date: task1Form.application_date,
              recruitment_status: task1Form.recruitment_status,
              payment_reference: task1Form.payment_reference.trim() || null,
              notes: task1Form.notes.trim() || null,
            }
          : {
              internship_id: internship.id,
              hr_intern_id: user.id,
              task_number: 2,
              candidate_type: "paid_hr_intern",
              full_name: fullName.trim(),
              email: email.trim(),
              phone: phone.trim(),
              program_interested: task2Form.internship_category,
              internship_category: task2Form.internship_category,
              hr_reference_id: hrRefId,
              hr_intern_name: hrInternName,
              application_date: task2Form.application_date,
              selection_status: task2Form.selection_status,
              onboarding_status: task2Form.onboarding_status,
              payment_reference: task2Form.payment_reference.trim() || null,
              notes: task2Form.notes.trim() || null,
            };

      const { error } = await untypedSupabase.from("candidates").insert(payload);
      if (error) {
        if (error.code === "23505") {
          toast.error("Duplicate candidate blocked: this email or phone is already registered.");
          return;
        }
        throw error;
      }

      toast.success(`Task ${taskNum} paid candidate submitted! Tracking approval & onboarding.`);
      if (taskNum === 1) {
        setTask1Form((p) => ({ ...p, full_name: "", email: "", phone: "", payment_reference: "", notes: "" }));
      } else {
        setTask2Form((p) => ({ ...p, full_name: "", email: "", phone: "", payment_reference: "", notes: "" }));
      }
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit candidate");
    } finally {
      setSubmitting(false);
    }
  };

  const requestTaskReview = async (taskNum: 1 | 2 | 3) => {
    if (!internship) return;
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase
        .from("hr_task_submissions")
        .update({ status: "submitted", submitted_at: new Date().toISOString() })
        .eq("internship_id", internship.id)
        .eq("task_number", taskNum);
      if (error) throw error;
      toast.success(`Task ${taskNum} submitted for Admin verification!`);
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectTask3 = async (option: Task3Option) => {
    if (!user || !internship || task3Selection || !task3Unlocked) return;
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("task3_selections").insert({
        internship_id: internship.id,
        user_id: user.id,
        selected_option: option,
        locked: true,
        status: "selected",
      });
      if (error) throw error;
      toast.success("Task 3 option confirmed and locked! Only Admin approval can unlock a change.");
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Task 3 selection");
    } finally {
      setSubmitting(false);
    }
  };

  const submitProject = async () => {
    if (!user || !internship) return;
    if (!projectForm.title.trim() || !projectForm.description.trim() || !projectForm.repo_url.trim()) {
      toast.error("Project name, description, and GitHub/source code URL are required.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("internship_projects").insert({
        internship_id: internship.id,
        user_id: user.id,
        program_type: "hr",
        title: projectForm.title.trim(),
        description: projectForm.description.trim(),
        tech_stack: projectForm.tech_stack.split(",").map((s) => s.trim()).filter(Boolean),
        repo_url: projectForm.repo_url.trim(),
        live_url: projectForm.live_url.trim() || null,
        doc_url: projectForm.doc_url.trim() || null,
      });
      if (error) throw error;
      await untypedSupabase.from("task3_selections").update({ status: "submitted" }).eq("internship_id", internship.id);
      await requestTaskReview(3);
      setProjectForm({ title: "", description: "", tech_stack: "", repo_url: "", live_url: "", doc_url: "" });
      toast.success("Working project submitted for Admin verification!");
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit project");
    } finally {
      setSubmitting(false);
    }
  };

  const addInterviewer = async () => {
    if (!user || !internship) return;
    if (!interviewerForm.full_name.trim() || !interviewerForm.email.trim() || !interviewerForm.phone.trim() || !interviewerForm.domain.trim()) {
      toast.error("Interviewer name, email, phone, and technical expertise are required.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("interviewers").insert({
        internship_id: internship.id,
        hr_intern_id: user.id,
        full_name: interviewerForm.full_name.trim(),
        email: interviewerForm.email.trim(),
        phone: interviewerForm.phone.trim(),
        company: interviewerForm.company.trim() || "Industry Panel",
        designation: interviewerForm.designation.trim() || "Technical Interviewer",
        domain: interviewerForm.domain.trim(),
        experience_years: parseInt(interviewerForm.experience_years, 10) || 2,
        availability: interviewerForm.availability.trim() || null,
      });
      if (error) {
        if (error.code === "23505") {
          toast.error("Duplicate interviewer detected: email or phone already exists.");
          return;
        }
        throw error;
      }
      toast.success("Interviewer submitted for verification!");
      setInterviewerForm((p) => ({ ...p, full_name: "", email: "", phone: "", company: "", designation: "" }));
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add interviewer");
    } finally {
      setSubmitting(false);
    }
  };

  const addClient = async () => {
    if (!user || !internship) return;
    if (!clientForm.company_name.trim() || !clientForm.contact_person.trim() || !clientForm.email.trim() || !clientForm.phone.trim() || !clientForm.service_scope.trim()) {
      toast.error("Client company, contact person, email, phone, and required services are required.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await untypedSupabase.from("clients").insert({
        internship_id: internship.id,
        hr_intern_id: user.id,
        company_name: clientForm.company_name.trim(),
        contact_person: clientForm.contact_person.trim(),
        email: clientForm.email.trim(),
        phone: clientForm.phone.trim(),
        service_scope: clientForm.service_scope.trim(),
        meeting_details: clientForm.meeting_details.trim() || null,
        deal_value_inr: parseInt(clientForm.deal_value_inr, 10) || 0,
      });
      if (error) throw error;
      await untypedSupabase.from("task3_selections").update({ status: "submitted" }).eq("internship_id", internship.id);
      await requestTaskReview(3);
      setClientForm({ company_name: "", contact_person: "", email: "", phone: "", service_scope: "", meeting_details: "", deal_value_inr: "" });
      toast.success("Client submitted for company verification & onboarding!");
      await loadWorkspace();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit client");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (softwareOnlyRedirect) {
    return <Navigate to={defaultTab === "tasks" ? "/dashboard/software-tasks" : "/dashboard/software"} replace />;
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-bold">HR Internship — Live Tasks</h2>
          <p className="text-muted-foreground text-sm">
            Complete each task in order. Upcoming tasks remain locked and undisclosed until you complete the current milestone.
          </p>
        </div>
        {internship ? (
          <Badge className="bg-primary/10 text-primary border-primary/20 px-3 py-1.5 font-mono">
            HR Reference ID: {hrRefId}
          </Badge>
        ) : (
          <Button asChild variant="accent">
            <Link to="/internships/enroll?program=hr">Activate HR Internship (₹299)</Link>
          </Button>
        )}
      </div>

      {!internship && (
        <Alert className="border-primary/30 bg-primary/5">
          <UserCheck className="h-4 w-4 text-primary" />
          <AlertTitle>Enroll in an HR Internship (1–6 months · ₹299) to Unlock Task Submissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground mt-1">
            <span>
              Enroll now to activate your HR Reference ID, Offer Letter, ID Card, and unlock sequential task execution.
            </span>
            <Button asChild size="sm" variant="accent">
              <Link to="/internships/enroll?program=hr">Enroll for ₹299</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Overall Progress Bar (strictly non-disclosing for locked tasks) */}
      <Card className="shadow-card">
        <CardContent className="pt-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Overall Progress</span>
            <span className="text-sm text-muted-foreground">{completedTasksCount} / 4 tasks completed</span>
          </div>
          <Progress value={overallProgress} className="h-2.5" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${task1Completed ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              {task1Completed ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Unlock className="h-4 w-4 shrink-0" />}
              <span className="font-medium truncate">Task 1 ({task1ApprovedOnboarded}/2)</span>
            </div>
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${!task2Unlocked ? "bg-muted text-muted-foreground" : task2Completed ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              {!task2Unlocked ? <Lock className="h-4 w-4 shrink-0" /> : task2Completed ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Unlock className="h-4 w-4 shrink-0" />}
              <span className="font-medium truncate">
                {task2Unlocked ? `Task 2 (${task2ApprovedOnboarded}/8)` : "Task 2: Locked"}
              </span>
            </div>
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${!task3Unlocked ? "bg-muted text-muted-foreground" : task3Completed ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              {!task3Unlocked ? <Lock className="h-4 w-4 shrink-0" /> : task3Completed ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Unlock className="h-4 w-4 shrink-0" />}
              <span className="font-medium truncate">{task3Unlocked ? "Task 3: Active" : "Task 3: Locked"}</span>
            </div>
            <div className={`p-2 rounded-lg border flex items-center gap-2 ${task4Completed ? "bg-healthcare/10 border-healthcare/30 text-healthcare" : "bg-primary/5 border-primary/30 text-primary"}`}>
              {task4Completed ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Unlock className="h-4 w-4 shrink-0" />}
              <span className="font-medium truncate">Task 4 ({task4Progress.fullyPaidCount}/5)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue={defaultTab} className="space-y-6">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="tasks">Live Tasks (Sequential)</TabsTrigger>
          <TabsTrigger value="overview">Profile &amp; HR Training</TabsTrigger>
          <TabsTrigger value="hr-sw-projects">HR Assigned Projects</TabsTrigger>
          <TabsTrigger value="documents">Offer Letter, ID Card &amp; Certificate</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-6">
          <div className="stipend-shimmer sticky top-0 z-20 rounded-2xl border border-amber-400/70 bg-gradient-to-r from-amber-50 via-orange-50/90 to-yellow-100 px-4 py-3.5 shadow-lg ring-1 ring-orange-400/20 backdrop-blur dark:border-amber-500/40 dark:from-amber-950/95 dark:via-orange-950/85 dark:to-yellow-950/90">
            <div className="pointer-events-none absolute -left-8 -top-10 h-28 w-28 rounded-full bg-amber-400/25 blur-2xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-10 right-12 h-28 w-28 rounded-full bg-orange-500/20 blur-2xl" aria-hidden="true" />
            <div className="relative flex items-center gap-3 sm:gap-4">
              <div className="relative shrink-0">
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 opacity-50 blur-sm animate-pulse" aria-hidden="true" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white shadow-md">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="stipend-marquee-mask overflow-hidden" aria-hidden="true">
                  <div className="stipend-marquee flex w-max items-center gap-8 whitespace-nowrap">
                    {[0, 1].map((copy) => (
                      <div key={copy} className="flex items-center gap-8">
                        <span className="flex items-center gap-2 text-sm font-extrabold text-amber-950 dark:text-amber-100">
                          <Sparkles className="h-4 w-4 text-orange-500" />
                          Performance-Based Stipend Opportunity:
                          <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 to-amber-500 px-2.5 py-0.5 text-xs font-black tracking-wide text-white shadow-sm">
                            ₹20,000 – ₹25,000
                          </span>
                        </span>
                        <span className="text-orange-400">✦</span>
                        <span className="flex items-center gap-1.5 text-xs font-bold text-orange-900 dark:text-amber-200">
                          <Rocket className="h-3.5 w-3.5 text-rose-500" />
                          Fast-Track Full-Time Offer (FTE) Conversion
                        </span>
                        <span className="text-orange-400">✦</span>
                        <span className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                          <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          Complete Sequential Tasks On Time &amp; Unlock Top Performer Rewards
                        </span>
                        <span className="text-orange-400">✦</span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-amber-900/85 dark:text-amber-200/85">
                  <span className="font-semibold text-orange-700 dark:text-amber-300">Hover to pause</span>
                  <span>·</span>
                  <span>Eligibility depends on task quality, deadline completion, and Admin approval.</span>
                </p>
                <span className="sr-only">
                  Performance-based stipend opportunity: ₹20,000–₹25,000. Eligibility depends on task quality, deadline completion, and Admin approval.
                </span>
              </div>
              <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                <Badge className="border-0 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                  ₹20K–₹25K Reward
                </Badge>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-orange-800/80 dark:text-amber-300/80">
                  Merit + FTE Track
                </span>
              </div>
            </div>
          </div>
          <Card className="border-primary/20 bg-primary/[0.03] shadow-sm">
            <CardContent className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
              {[
                { label: "Task 1", task: task1Record, days: HR_TASK_DURATION_DAYS[1], unlocked: Boolean(internship), completed: task1Completed },
                { label: "Task 2", task: task2Record, days: HR_TASK_DURATION_DAYS[2], unlocked: task2Unlocked, completed: task2Completed },
                { label: "Task 3", task: task3Record, days: HR_TASK_DURATION_DAYS[3], unlocked: task3Unlocked, completed: task3Completed },
                { label: "Task 4", task: task4Record, days: HR_TASK_DURATION_DAYS[4], unlocked: task4Unlocked, completed: task4Completed },
              ].map(({ label, task, days, unlocked, completed }) => (
                <div key={label} className="rounded-lg border bg-background/80 p-2.5">
                  <p className="text-xs font-semibold">{unlocked ? label + " · " + days + " days allotted" : label + " · Locked"}</p>
                  <p className="mt-1 text-xs tabular-nums text-primary">
                    {!unlocked
                      ? (label === "Task 1" ? "Enroll to unlock this timer" : "Complete the previous task to unlock")
                      : completed
                      ? "Completed"
                      : formatHrTaskCountdown({
                          unlocked,
                          completed,
                          dueAt: task?.due_at,
                          durationDays: days,
                          now: clockNow,
                        })}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
          {/* TASK 1 – 2 PAID SOFTWARE INTERNS */}
          <Card className={`shadow-card ${!task1Completed ? "border-2 border-primary" : "border-healthcare/40"}`}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold shrink-0 ${task1Completed ? "bg-healthcare text-white" : "bg-primary text-primary-foreground"}`}>
                    {task1Completed ? <CheckCircle2 className="h-5 w-5" /> : "1"}
                  </div>
                  <div>
                    <CardTitle className="text-lg">TASK 1 — Paid Software Intern Recruitment</CardTitle>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      <Badge variant="outline" className="text-xs gap-1"><Clock className="h-3 w-3" /> Duration: 5 Days</Badge>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs tabular-nums">
                        {formatHrTaskCountdown({
                          unlocked: Boolean(internship),
                          completed: task1Completed,
                          dueAt: task1Record?.due_at,
                          durationDays: HR_TASK_DURATION_DAYS[1],
                          now: clockNow,
                          lockedLabel: "Enroll to unlock",
                        })}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">Target: 2 Paid Software Interns</Badge>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                        {task1ApprovedOnboarded} / 2 Approved &amp; Onboarded
                      </Badge>
                    </div>
                  </div>
                </div>
                {statusBadge(task1Record?.status || (task1Completed ? "approved" : "in_progress"))}
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="bg-muted/40 rounded-lg p-4 border text-sm space-y-2">
                <p className="font-semibold">Objective: Recruit at least 2 paid Software interns</p>
                <p className="text-xs text-muted-foreground">
                  Completion condition: At least <strong>2 distinct candidates</strong> must be approved and onboarded by Admin to unlock Task 2.
                </p>
                <ol className="grid sm:grid-cols-2 gap-1.5 pt-2 text-xs">
                  {TASK1_STEPS.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="h-4 w-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{idx + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid md:grid-cols-2 gap-3 rounded-xl border p-4 bg-card">
                <div>
                  <Label>Candidate Name *</Label>
                  <Input value={task1Form.full_name} onChange={(e) => setTask1Form({ ...task1Form, full_name: e.target.value })} placeholder="Full name" className="mt-1" disabled={!internship} />
                </div>
                <div>
                  <Label>Email Address *</Label>
                  <Input type="email" value={task1Form.email} onChange={(e) => setTask1Form({ ...task1Form, email: e.target.value })} placeholder="candidate@example.com" className="mt-1" disabled={!internship} />
                </div>
                <div>
                  <Label>Phone Number *</Label>
                  <Input value={task1Form.phone} onChange={(e) => setTask1Form({ ...task1Form, phone: e.target.value })} placeholder="+91 9876543210" className="mt-1" disabled={!internship} />
                </div>
                <div>
                  <Label>Internship Type *</Label>
                  <Select value={task1Form.internship_type} onValueChange={(v) => setTask1Form({ ...task1Form, internship_type: v })} disabled={!internship}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Paid Software Internship (₹4,999)">Paid Software Internship (₹4,999)</SelectItem>
                      <SelectItem value="Paid Full-Stack Track">Paid Full-Stack Track</SelectItem>
                      <SelectItem value="Paid AI/ML Track">Paid AI/ML Track</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>HR Reference ID</Label>
                  <Input value={hrRefId} disabled className="mt-1 bg-muted font-mono text-xs" />
                </div>
                <div>
                  <Label>Referring HR Intern Name</Label>
                  <Input value={hrInternName} disabled className="mt-1 bg-muted text-xs" />
                </div>
                <div>
                  <Label>Application Date</Label>
                  <Input type="date" value={task1Form.application_date} onChange={(e) => setTask1Form({ ...task1Form, application_date: e.target.value })} className="mt-1" disabled={!internship} />
                </div>
                <div>
                  <Label>Recruitment Status</Label>
                  <Select value={task1Form.recruitment_status} onValueChange={(v) => setTask1Form({ ...task1Form, recruitment_status: v })} disabled={!internship}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="submitted">Submitted</SelectItem>
                      <SelectItem value="screening">Preliminary Screening Done</SelectItem>
                      <SelectItem value="coordinated">Coordinated with Recruitment Team</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Payment Reference</Label>
                  <Input value={task1Form.payment_reference} onChange={(e) => setTask1Form({ ...task1Form, payment_reference: e.target.value })} placeholder="Razorpay ID / order ref" className="mt-1" disabled={!internship} />
                </div>
                <div>
                  <Label>Screening Notes</Label>
                  <Input value={task1Form.notes} onChange={(e) => setTask1Form({ ...task1Form, notes: e.target.value })} placeholder="Screening call notes" className="mt-1" disabled={!internship} />
                </div>
                <div className="md:col-span-2 flex flex-wrap justify-between items-center gap-2 pt-2">
                  <Button onClick={() => submitCandidate(1)} disabled={submitting || !internship} className="gap-2">
                    <UserPlus className="h-4 w-4" /> Submit Paid Software Candidate
                  </Button>
                  {internship && task1Candidates.length >= 2 && task1Record?.status !== "approved" && (
                    <Button variant="accent" onClick={() => requestTaskReview(1)} disabled={submitting} className="gap-2">
                      <Send className="h-4 w-4" /> Request Task 1 Approval ({task1Candidates.length} submitted)
                    </Button>
                  )}
                </div>
              </div>

              {task1Candidates.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">Task 1 Candidates ({task1Candidates.length})</h4>
                  {task1Candidates.map((c) => (
                    <div key={c.id} className="p-3 rounded-lg border flex flex-wrap justify-between items-center gap-2 text-xs bg-muted/20">
                      <div>
                        <p className="font-semibold text-sm">{c.full_name} <span className="font-normal text-muted-foreground">({c.program_interested})</span></p>
                        <p className="text-muted-foreground">{c.email} · {c.phone} · Ref: {c.hr_reference_id || hrRefId} · Applied: {c.application_date || "-"}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <Badge variant="outline" className="capitalize">{c.recruitment_status || "submitted"}</Badge>
                        {statusBadge(c.verification_status)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* TASK 2 – COMPLETELY NOT DISCLOSED WHILE LOCKED */}
          {!task2Unlocked ? (
            <Card className="shadow-card bg-muted/20 border-dashed opacity-85">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold shrink-0">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">TASK 2 — Mystery Milestone (Locked)</CardTitle>
                      <CardDescription>This task is confidential and hidden until Task 1 is completed.</CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="gap-1"><Lock className="h-3 w-3" /> Locked</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 px-4 rounded-xl border border-dashed bg-card/70 space-y-2">
                  <Sparkles className="h-8 w-8 text-primary mx-auto opacity-80" />
                  <h4 className="font-semibold text-base">Complete Task 1 to Reveal Task 2</h4>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Get <strong>2 distinct paid Software interns</strong> approved &amp; onboarded ({task1ApprovedOnboarded}/2 complete) to unlock and reveal your next mission!
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className={`shadow-card ${!task2Completed ? "border-2 border-primary" : "border-healthcare/40"}`}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold shrink-0 ${task2Completed ? "bg-healthcare text-white" : "bg-primary text-primary-foreground"}`}>
                      {task2Completed ? <CheckCircle2 className="h-5 w-5" /> : "2"}
                    </div>
                    <div>
                      <CardTitle className="text-lg">TASK 2 — Paid HR Intern Recruitment</CardTitle>
                      <div className="flex flex-wrap gap-2 mt-1.5">
                        <Badge variant="outline" className="text-xs gap-1"><Clock className="h-3 w-3" /> Duration: 10 Days</Badge>
                        <Badge className="bg-primary/10 text-primary border-primary/20 text-xs tabular-nums">
                          {formatHrTaskCountdown({
                            unlocked: task2Unlocked,
                            completed: task2Completed,
                            dueAt: task2Record?.due_at,
                            durationDays: HR_TASK_DURATION_DAYS[2],
                            now: clockNow,
                          })}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">Target: 8–10 Paid HR Interns</Badge>
                        <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                          {task2ApprovedOnboarded} / 8 Approved &amp; Onboarded
                        </Badge>
                      </div>
                    </div>
                  </div>
                  {statusBadge(task2Record?.status || (task2Completed ? "approved" : "in_progress"))}
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="bg-muted/40 rounded-lg p-4 border text-sm space-y-2">
                  <p className="font-semibold">Objective: Recruit 8–10 paid HR interns (₹299 enrollment)</p>
                  <p className="text-xs text-muted-foreground">
                    Completion condition: At least <strong>8 distinct paid HR interns</strong> must be approved and onboarded by Admin to unlock Task 3.
                  </p>
                  <ol className="grid sm:grid-cols-2 gap-1.5 pt-1 text-xs">
                    {TASK2_STEPS.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="h-4 w-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{idx + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid md:grid-cols-2 gap-3 rounded-xl border p-4 bg-card">
                  <div><Label>Candidate Name *</Label><Input value={task2Form.full_name} onChange={(e) => setTask2Form({ ...task2Form, full_name: e.target.value })} className="mt-1" /></div>
                  <div><Label>Email *</Label><Input type="email" value={task2Form.email} onChange={(e) => setTask2Form({ ...task2Form, email: e.target.value })} className="mt-1" /></div>
                  <div><Label>Phone *</Label><Input value={task2Form.phone} onChange={(e) => setTask2Form({ ...task2Form, phone: e.target.value })} className="mt-1" /></div>
                  <div>
                    <Label>Internship Category *</Label>
                    <Select value={task2Form.internship_category} onValueChange={(v) => setTask2Form({ ...task2Form, internship_category: v })}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Paid HR Internship (₹299)">Paid HR Internship (₹299)</SelectItem>
                        <SelectItem value="Paid Talent Acquisition Cohort">Paid Talent Acquisition Cohort</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>HR Reference ID</Label><Input value={hrRefId} disabled className="mt-1 bg-muted font-mono text-xs" /></div>
                  <div><Label>HR Intern Name</Label><Input value={hrInternName} disabled className="mt-1 bg-muted text-xs" /></div>
                  <div><Label>Application Date</Label><Input type="date" value={task2Form.application_date} onChange={(e) => setTask2Form({ ...task2Form, application_date: e.target.value })} className="mt-1" /></div>
                  <div><Label>Payment Reference</Label><Input value={task2Form.payment_reference} onChange={(e) => setTask2Form({ ...task2Form, payment_reference: e.target.value })} placeholder="Razorpay ID / order ref" className="mt-1" /></div>
                  <div>
                    <Label>Selection Status</Label>
                    <Select value={task2Form.selection_status} onValueChange={(v) => setTask2Form({ ...task2Form, selection_status: v })}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="submitted">Submitted</SelectItem>
                        <SelectItem value="interview_coordinated">Interview Coordinated</SelectItem>
                        <SelectItem value="selected">Selected</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Onboarding Status</Label>
                    <Select value={task2Form.onboarding_status} onValueChange={(v) => setTask2Form({ ...task2Form, onboarding_status: v })}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending Verification</SelectItem>
                        <SelectItem value="payment_submitted">Payment Submitted</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-2"><Label>Screening Notes</Label><Input value={task2Form.notes} onChange={(e) => setTask2Form({ ...task2Form, notes: e.target.value })} className="mt-1" /></div>
                  <div className="md:col-span-2 flex flex-wrap justify-between gap-2 pt-2">
                    <Button onClick={() => submitCandidate(2)} disabled={submitting} className="gap-2">
                      <UserPlus className="h-4 w-4" /> Submit Paid HR Candidate
                    </Button>
                    {task2Candidates.length >= 8 && task2Record?.status !== "approved" && (
                      <Button variant="accent" onClick={() => requestTaskReview(2)} disabled={submitting} className="gap-2">
                        <Send className="h-4 w-4" /> Request Task 2 Approval ({task2Candidates.length}/10)
                      </Button>
                    )}
                  </div>
                </div>

                {task2Candidates.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">Task 2 Paid HR Candidates ({task2Candidates.length})</h4>
                    {task2Candidates.map((c) => (
                      <div key={c.id} className="p-3 rounded-lg border flex flex-wrap justify-between items-center gap-2 text-xs bg-muted/20">
                        <div>
                          <p className="font-semibold text-sm">{c.full_name} <span className="font-normal text-muted-foreground">({c.internship_category || c.program_interested})</span></p>
                          <p className="text-muted-foreground">{c.email} · {c.phone} · Ref: {c.hr_reference_id || hrRefId}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <Badge variant="outline">{c.selection_status || "submitted"}</Badge>
                          {statusBadge(c.verification_status)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* TASK 3 – COMPLETELY NOT DISCLOSED WHILE LOCKED */}
          {!task3Unlocked ? (
            <Card className="shadow-card bg-muted/20 border-dashed opacity-85">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold shrink-0">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">TASK 3 — Final Mystery Milestone (Locked)</CardTitle>
                      <CardDescription>Options and requirements are confidential until Task 2 is completed.</CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="gap-1"><Lock className="h-3 w-3" /> Locked</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 px-4 rounded-xl border border-dashed bg-card/70 space-y-2">
                  <Sparkles className="h-8 w-8 text-accent mx-auto opacity-80" />
                  <h4 className="font-semibold text-base">Complete Task 2 to Unlock &amp; Reveal Final Milestone</h4>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Task 3 options will be unlocked and revealed once Task 2 is completed and approved!
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className={`shadow-card ${!task3Completed ? "border-2 border-primary" : "border-healthcare/40"}`}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold shrink-0 ${task3Completed ? "bg-healthcare text-white" : "bg-primary text-primary-foreground"}`}>
                      {task3Completed ? <CheckCircle2 className="h-5 w-5" /> : "3"}
                    </div>
                    <div>
                      <CardTitle className="text-lg">TASK 3 — Select Any One Option</CardTitle>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        <Badge variant="outline" className="text-xs gap-1"><Clock className="h-3 w-3" /> Duration: 5 Days</Badge>
                        <Badge className="bg-primary/10 text-primary border-primary/20 text-xs tabular-nums">
                          {formatHrTaskCountdown({
                            unlocked: task3Unlocked,
                            completed: task3Completed,
                            dueAt: task3Record?.due_at,
                            durationDays: HR_TASK_DURATION_DAYS[3],
                            now: clockNow,
                          })}
                        </Badge>
                      </div>
                      <CardDescription>
                        Choose exactly ONE milestone: Working Project Submission, 100 Interviewers (80 verified), or Client Onboarding.
                      </CardDescription>
                    </div>
                  </div>
                  {statusBadge(task3Record?.status || (task3Completed ? "approved" : "in_progress"))}
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {!task3Selection ? (
                  <div className="grid md:grid-cols-3 gap-4">
                    {TASK3_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <Card key={opt.value} className="border-2 hover:border-primary transition-all flex flex-col justify-between">
                          <CardHeader>
                            <div className="flex items-center justify-between mb-2">
                              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Icon className="h-5 w-5" />
                              </div>
                              <Badge variant="secondary">{opt.badge}</Badge>
                            </div>
                            <CardTitle className="text-base">{opt.title}</CardTitle>
                            <CardDescription className="text-xs">{opt.subtitle}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <p className="text-[11px] text-primary font-medium">{opt.completionText}</p>
                            <Button onClick={() => handleSelectTask3(opt.value)} disabled={submitting} className="w-full">
                              Confirm &amp; Lock Option
                            </Button>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-primary/5 border border-primary/20">
                      <div className="flex items-center gap-3">
                        <Lock className="h-5 w-5 text-primary shrink-0" />
                        <div>
                          <p className="font-semibold text-sm">
                            Locked Selection: {TASK3_OPTIONS.find((o) => o.value === task3Selection.selected_option)?.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Locked on {new Date(task3Selection.selected_at).toLocaleDateString("en-IN")} · Changes require Admin approval
                          </p>
                        </div>
                      </div>
                      {statusBadge(task3Selection.status)}
                    </div>

                    {task3Selection.selected_option === "working_project" && (
                      <div className="space-y-4">
                        <div className="grid md:grid-cols-2 gap-3 rounded-xl border p-4 bg-muted/20">
                          <div><Label>Project Name *</Label><Input value={projectForm.title} onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })} className="mt-1" /></div>
                          <div><Label>Technology Stack *</Label><Input value={projectForm.tech_stack} onChange={(e) => setProjectForm({ ...projectForm, tech_stack: e.target.value })} placeholder="React, TypeScript, Supabase" className="mt-1" /></div>
                          <div><Label>GitHub Repository / Source Code URL *</Label><Input value={projectForm.repo_url} onChange={(e) => setProjectForm({ ...projectForm, repo_url: e.target.value })} placeholder="https://github.com/..." className="mt-1" /></div>
                          <div><Label>Working Demonstration URL *</Label><Input value={projectForm.live_url} onChange={(e) => setProjectForm({ ...projectForm, live_url: e.target.value })} placeholder="https://demo... or Loom/YouTube" className="mt-1" /></div>
                          <div className="md:col-span-2"><Label>Project Description *</Label><Textarea value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} rows={3} className="mt-1" /></div>
                          <div className="md:col-span-2 flex justify-end">
                            <Button onClick={submitProject} disabled={submitting} className="gap-2">
                              <FileCheck className="h-4 w-4" /> Submit Working Project for Verification
                            </Button>
                          </div>
                        </div>
                        {projects.map((p) => (
                          <div key={p.id} className="p-4 rounded-lg border flex flex-wrap justify-between gap-2 text-sm">
                            <div>
                              <p className="font-semibold">{p.title}</p>
                              <p className="text-xs text-muted-foreground">{p.description}</p>
                              {p.admin_feedback && <p className="text-xs text-primary mt-1">Admin Feedback: {p.admin_feedback}</p>}
                            </div>
                            {statusBadge(p.verification_status)}
                          </div>
                        ))}
                      </div>
                    )}

                    {task3Selection.selected_option === "recruit_interviewers" && (
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span>Verified Interviewers Progress (Target: 100 recruited · 80 verified &amp; approved)</span>
                            <span className="font-semibold">{verifiedInterviewersCount} / 80 verified ({interviewers.length}/100 submitted)</span>
                          </div>
                          <Progress value={Math.min(100, (verifiedInterviewersCount / 80) * 100)} className="h-2" />
                        </div>

                        <div className="grid md:grid-cols-3 gap-3 rounded-xl border p-4 bg-muted/20">
                          <div><Label>Interviewer Name *</Label><Input value={interviewerForm.full_name} onChange={(e) => setInterviewerForm({ ...interviewerForm, full_name: e.target.value })} className="mt-1" /></div>
                          <div><Label>Email *</Label><Input type="email" value={interviewerForm.email} onChange={(e) => setInterviewerForm({ ...interviewerForm, email: e.target.value })} className="mt-1" /></div>
                          <div><Label>Phone Number *</Label><Input value={interviewerForm.phone} onChange={(e) => setInterviewerForm({ ...interviewerForm, phone: e.target.value })} className="mt-1" /></div>
                          <div><Label>Technical Expertise *</Label><Input value={interviewerForm.domain} onChange={(e) => setInterviewerForm({ ...interviewerForm, domain: e.target.value })} placeholder="Java / React / Data Science" className="mt-1" /></div>
                          <div><Label>Experience (Years) *</Label><Input type="number" value={interviewerForm.experience_years} onChange={(e) => setInterviewerForm({ ...interviewerForm, experience_years: e.target.value })} className="mt-1" /></div>
                          <div><Label>Availability *</Label><Input value={interviewerForm.availability} onChange={(e) => setInterviewerForm({ ...interviewerForm, availability: e.target.value })} className="mt-1" /></div>
                          <div><Label>Company</Label><Input value={interviewerForm.company} onChange={(e) => setInterviewerForm({ ...interviewerForm, company: e.target.value })} className="mt-1" /></div>
                          <div><Label>Designation</Label><Input value={interviewerForm.designation} onChange={(e) => setInterviewerForm({ ...interviewerForm, designation: e.target.value })} className="mt-1" /></div>
                          <div className="flex items-end gap-2">
                            <Button onClick={addInterviewer} disabled={submitting} className="w-full gap-1.5">
                              <Plus className="h-4 w-4" /> Add Interviewer
                            </Button>
                          </div>
                        </div>

                        {interviewers.length >= 80 && (
                          <Button variant="accent" onClick={() => requestTaskReview(3)} disabled={submitting}>
                            Request Final Task 3 Approval ({verifiedInterviewersCount}/80 Verified)
                          </Button>
                        )}

                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {interviewers.map((iv) => (
                            <div key={iv.id} className="p-3 rounded-lg border flex flex-wrap justify-between items-center gap-2 text-xs">
                              <div>
                                <p className="font-semibold text-sm">{iv.full_name} · {iv.domain} ({iv.experience_years || 0} yrs)</p>
                                <p className="text-muted-foreground">{iv.email} · {iv.phone} · Availability: {iv.availability || "Flexible"}</p>
                              </div>
                              {statusBadge(iv.verification_status)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {task3Selection.selected_option === "client_onboarding" && (
                      <div className="space-y-4">
                        <div className="grid md:grid-cols-2 gap-3 rounded-xl border p-4 bg-muted/20">
                          <div><Label>Client / Company Name *</Label><Input value={clientForm.company_name} onChange={(e) => setClientForm({ ...clientForm, company_name: e.target.value })} className="mt-1" /></div>
                          <div><Label>Contact Person *</Label><Input value={clientForm.contact_person} onChange={(e) => setClientForm({ ...clientForm, contact_person: e.target.value })} className="mt-1" /></div>
                          <div><Label>Business Email *</Label><Input type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="mt-1" /></div>
                          <div><Label>Phone Number *</Label><Input value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className="mt-1" /></div>
                          <div><Label>Required Services *</Label><Input value={clientForm.service_scope} onChange={(e) => setClientForm({ ...clientForm, service_scope: e.target.value })} placeholder="Campus Hiring / Software Dev / AI Solutions" className="mt-1" /></div>
                          <div><Label>Meeting Details *</Label><Input value={clientForm.meeting_details} onChange={(e) => setClientForm({ ...clientForm, meeting_details: e.target.value })} placeholder="Date, mode, stakeholders attended" className="mt-1" /></div>
                          <div className="md:col-span-2 flex justify-end">
                            <Button onClick={addClient} disabled={submitting} className="gap-2">
                              <Building2 className="h-4 w-4" /> Submit Client for Verification &amp; Onboarding
                            </Button>
                          </div>
                        </div>
                        {clients.map((cl) => (
                          <div key={cl.id} className="p-4 rounded-lg border flex flex-wrap justify-between gap-2 text-sm">
                            <div>
                              <p className="font-semibold">{cl.company_name} ({cl.contact_person})</p>
                              <p className="text-xs text-muted-foreground">{cl.email} · {cl.phone} · Services: {cl.service_scope}</p>
                              {cl.meeting_details && <p className="text-xs text-muted-foreground">Meeting: {cl.meeting_details}</p>}
                            </div>
                            {statusBadge(cl.onboarding_status)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* TASK 4 – STUDENT PROJECT ACQUISITION (5 MANDATORY) */}
          <Card className={`shadow-card ${!task4Completed ? "border-2 border-primary" : "border-healthcare/40"}`}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold shrink-0 ${task4Completed ? "bg-healthcare text-white" : "bg-primary text-primary-foreground"}`}>
                    {task4Completed ? <CheckCircle2 className="h-5 w-5" /> : "4"}
                  </div>
                  <div>
                    <CardTitle className="text-lg">TASK 4 — Student Project Acquisition (Minimum 5 Projects)</CardTitle>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {task4Unlocked && <Badge variant="outline" className="text-xs gap-1"><Clock className="h-3 w-3" /> Duration: 10 Days</Badge>}
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs tabular-nums">
                        {formatHrTaskCountdown({
                          unlocked: task4Unlocked,
                          completed: task4Completed,
                          dueAt: task4Record?.due_at,
                          durationDays: HR_TASK_DURATION_DAYS[4],
                          now: clockNow,
                          lockedLabel: "Complete Task 3 to unlock",
                        })}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">Target: At Least 5 Paid Projects</Badge>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                        {task4Progress.fullyPaidCount} / 5 Verified ({task4Progress.submittedCount} Pending Review)
                      </Badge>
                    </div>
                  </div>
                </div>
                {statusBadge(task4Completed ? "approved" : task4Progress.advancePaidCount > 0 ? "in_progress" : "pending")}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="bg-muted/40 rounded-lg p-4 border text-sm space-y-2">
                <p className="font-semibold">Objective: Register at least 5 student projects (₹4,000 / ₹6,000 / ₹9,000)</p>
                <p className="text-xs text-muted-foreground">
                  Register projects and verify payment proofs on the Registration page, or look up any Project ID and linked login details in the HR Project Dashboard. Once 5 student projects are verified as paid and Tasks 1–3 are complete (or after 1 month internship duration), your Completion Certificate unlocks.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button asChild size="sm" className="gap-1.5">
                    <Link to="/dashboard/hr/student-projects">
                      <FolderPlus className="h-4 w-4" /> Open Student Project Registration Page
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <Link to="/dashboard/hr/project-dashboard">
                      <FileCheck className="h-4 w-4" /> Open HR Project Dashboard
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <Link to="/dashboard/hr/assigned-projects">
                      <Briefcase className="h-4 w-4" /> Assign Project to Software Intern
                    </Link>
                  </Button>
                </div>
              </div>

              {studentProjects.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">Student Projects Reflection ({studentProjects.length})</h4>
                  {studentProjects.map((sp) => (
                    <div key={sp.id} className="p-3 rounded-lg border flex flex-wrap justify-between items-center gap-2 text-xs bg-muted/20">
                      <div>
                        <p className="font-semibold text-sm">
                          <span className="font-mono text-xs text-primary mr-2">{sp.project_code}</span>
                          {sp.project_title}
                        </p>
                        <p className="text-muted-foreground">
                          {sp.student_name} · {sp.college} · ₹{sp.amount_inr.toLocaleString("en-IN")} · {sp.duration_days || 3} days
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={
                            sp.payment_status === "fully_paid"
                              ? "bg-healthcare text-white"
                              : sp.payment_status === "payment_submitted"
                              ? "bg-amber-500 text-white"
                              : sp.payment_status === "advance_paid"
                              ? "bg-amber-500 text-white"
                              : ""
                          }
                          variant={sp.payment_status === "awaiting_advance" ? "outline" : "default"}
                        >
                          {sp.payment_status === "fully_paid"
                            ? "Paid · Verified"
                            : sp.payment_status === "payment_submitted"
                            ? "Screenshot Submitted · HR Review"
                            : sp.payment_status === "advance_paid"
                            ? "Advance Paid (50%)"
                            : "Awaiting Payment"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* PROFILE & TRAINING */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="shadow-card">
              <CardHeader><CardTitle className="text-base">HR Intern Profile &amp; Reference</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-semibold">{hrInternName}</p>
                <p className="text-muted-foreground">{user?.email}</p>
                <p className="font-mono text-xs pt-1">HR Reference ID: <strong>{hrRefId}</strong></p>
                <p className="text-xs text-muted-foreground">
                  Start: {internship?.start_date || "Upon Enrollment"} · End: {internship?.end_date || "-"}
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-card">
              <CardHeader><CardTitle className="text-base">Performance-Based Stipend &amp; FTE Notice</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <p>Stipend opportunity of <strong>₹20,000–₹25,000</strong> is performance-based and merit-evaluated.</p>
                <p>Requires verified completion of sequential tasks and Admin approval.</p>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Briefcase className="h-5 w-5 text-primary" /> HR Training Modules</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              {HR_TRAINING_MODULES.map((m) => (
                <div key={m.title} className="rounded-xl border p-4 bg-muted/20">
                  <h4 className="font-semibold text-sm mb-1">{m.title}</h4>
                  <p className="text-xs text-muted-foreground">{m.desc}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* HR ASSIGNED PROJECTS (TO SOFTWARE INTERNS) */}
        <TabsContent value="hr-sw-projects">
          <HrProjectAssignmentWorkspace
            userId={user?.id || ""}
            userName={hrInternName}
            isAdmin={isAdmin}
            hrInternship={internship}
          />
        </TabsContent>

        {/* DOCUMENTS */}
        <TabsContent value="documents">
          {internship ? (
            <InternDocumentsPanel
              internName={hrInternName}
              internEmail={user?.email || ""}
              internMobile={profile?.mobile}
              internship={internship}
              programType="hr"
              documents={documents}
              invoices={invoices}
              certificates={certificates}
              allTasksCompleted={task1Completed && task2Completed && task3Completed && task4Completed}
              completionCategory={task3Selection?.selected_option === "working_project" ? "project" : "internship"}
              pendingTasksSummary={`Complete all 4 tasks including at least 5 paid student projects in Task 4 (${completedTasksCount}/4 completed).`}
            />
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Enroll in the HR Internship (₹299) to unlock your Offer Letter, ID Card, Invoice, and Certificate.
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default HRInternDashboard;
