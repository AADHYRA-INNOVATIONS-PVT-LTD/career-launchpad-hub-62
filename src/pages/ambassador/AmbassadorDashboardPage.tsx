import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Award,
  BarChart3,
  Briefcase,
  Camera,
  CheckCircle2,
  ClipboardList,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gift,
  History,
  IdCard,
  IndianRupee,
  Linkedin,
  Loader2,
  Lock,
  Medal,
  Menu,
  Sparkles,
  Trophy,
  Upload,
  User,
  Users,
  Video,
  Wallet,
  X,
  ArrowRight,
  FolderKanban,
  Home,
} from "lucide-react";
import { toast } from "sonner";
import aadhyraLogo from "@/assets/aadhyra-logo.png";
import {
  AMBASSADOR_LEADER_QUOTE,
  AMBASSADOR_REF_SESSION_KEY,
  AMBASSADOR_TASKS,
  AMBASSADOR_UPDATED_EVENT,
  PROJECT_COST_TIERS,
  REQUIRED_SOCIAL_PLATFORMS,
  SOCIAL_COMMUNITY_LINKS,
  TOTAL_AMBASSADOR_POINTS,
  computeAmbassadorEarnings,
  getActiveAmbassador,
  hasAllSocialFollowProofs,
  loadAmbassadorState,
  requestUpiPayout,
  submitCertificateLinkedInProof,
  submitProjectRegistration,
  submitTask1Text,
  submitTask2SocialProof,
  submitTask3Video,
  submitTask4CommunityVideo,
  syncAmbassadorPortalFromSupabase,
  updateAmbassadorProfile,
  type AmbassadorPortalState,
  type TaskProofImage,
} from "@/lib/ambassadorStore";
import {
  compressImageToDataUrl,
  formatDuration,
  saveVideoProofToIndexedDb,
  type StoredVideoMeta,
} from "@/lib/ambassadorMedia";
import {
  downloadAmbassadorIdCardPdf,
  downloadMilestoneCertificatePdf,
  generateAmbassadorIdCardDataUrl,
  generateAmbassadorPosterDataUrl,
  generateMilestoneCertificateDataUrl,
  triggerDataUrlDownload,
} from "@/lib/ambassadorAssets";
import { CrackersCelebration } from "@/components/ambassador/CrackersCelebration";
import { MilestoneProgressBar } from "@/components/ambassador/MilestoneProgressBar";

type PortalTab =
  | "tasks"
  | "profile"
  | "certificates"
  | "leaderboard"
  | "achievements"
  | "history"
  | "points"
  | "performance";

const NAV_ITEMS: Array<{ id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "tasks", label: "Tasks & Earn", icon: ClipboardList },
  { id: "profile", label: "Profile & ID", icon: User },
  { id: "certificates", label: "Certificates", icon: Award },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "achievements", label: "Achievements", icon: Medal },
  { id: "history", label: "History", icon: History },
  { id: "points", label: "Points", icon: Sparkles },
  { id: "performance", label: "Performance", icon: BarChart3 },
];

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const AmbassadorDashboardPage = () => {
  const navigate = useNavigate();
  const contentRef = useRef<HTMLDivElement>(null);
  const milestoneBarFillRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<AmbassadorPortalState>(() => loadAmbassadorState());
  const [activeTab, setActiveTab] = useState<PortalTab>("tasks");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [crackerBurstKey, setCrackerBurstKey] = useState(0);
  const [justCompletedMilestone, setJustCompletedMilestone] = useState<1 | 2 | 3 | 4 | 5 | null>(null);

  const celebrateMilestone = (milestone: 1 | 2 | 3 | 4 | 5) => {
    setJustCompletedMilestone(milestone);
    setCrackerBurstKey((k) => k + 1);
  };

  // Sync live with localStorage / other tabs / Supabase / Admin updates
  useEffect(() => {
    void syncAmbassadorPortalFromSupabase();
    const sync = () => setState(loadAmbassadorState());
    window.addEventListener(AMBASSADOR_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AMBASSADOR_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const ambassador = useMemo(() => getActiveAmbassador(state), [state]);

  const mySubmissions = useMemo(() => {
    if (!ambassador) return [];
    return state.taskSubmissions.filter((s) => s.ambassadorId === ambassador.id);
  }, [state.taskSubmissions, ambassador]);

  const completedTaskNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const s of mySubmissions) {
      if (s.status !== "rejected") {
        if (s.taskNumber === 2 && !hasAllSocialFollowProofs(s.proofImages)) continue;
        set.add(s.taskNumber);
      }
    }
    return set;
  }, [mySubmissions]);

  const myReferrals = useMemo(() => {
    if (!ambassador) return [];
    return state.studentReferrals.filter(
      (r) => r.ambassadorCode.toUpperCase() === ambassador.ambassadorCode.toUpperCase()
    );
  }, [state.studentReferrals, ambassador]);

  const myProjects = useMemo(() => {
    if (!ambassador) return [];
    return state.projectRegistrations.filter(
      (p) => p.ambassadorCode.toUpperCase() === ambassador.ambassadorCode.toUpperCase()
    );
  }, [state.projectRegistrations, ambassador]);

  const myCertificates = useMemo(() => {
    if (!ambassador) return [];
    return state.certificateUnlocks.filter((c) => c.ambassadorId === ambassador.id);
  }, [state.certificateUnlocks, ambassador]);

  const myPayouts = useMemo(() => {
    if (!ambassador) return [];
    return state.payoutRequests.filter((p) => p.ambassadorId === ambassador.id);
  }, [state.payoutRequests, ambassador]);

  const myHistory = useMemo(() => {
    if (!ambassador) return [];
    return state.history.filter((h) => h.ambassadorId === ambassador.id);
  }, [state.history, ambassador]);

  const earnings = useMemo(() => {
    if (!ambassador) {
      return {
        internshipEarnings: 0,
        projectEarnings: 0,
        totalApprovedEarnings: 0,
        totalRequestedOrPaid: 0,
        totalPaid: 0,
        availableBalance: 0,
        softwareCount: 0,
        hrCount: 0,
        approvedProjectCount: 0,
        pendingProjectCount: 0,
      };
    }
    return computeAmbassadorEarnings(state, ambassador.ambassadorCode);
  }, [state, ambassador]);

  // Task form states
  const [task1Text, setTask1Text] = useState("");
  const [task2Proofs, setTask2Proofs] = useState<TaskProofImage[]>([]);
  const [task3Meta, setTask3Meta] = useState<StoredVideoMeta | null>(null);
  const [task3Url, setTask3Url] = useState("");
  const [task3Notes, setTask3Notes] = useState("");
  const [task3Uploading, setTask3Uploading] = useState(false);
  const [task4Meta, setTask4Meta] = useState<StoredVideoMeta | null>(null);
  const [task4Url, setTask4Url] = useState("");
  const [task4Audience, setTask4Audience] = useState("50");
  const [task4Summary, setTask4Summary] = useState("");
  const [task4Uploading, setTask4Uploading] = useState(false);

  // Task 5 Internship Referral ID confirm modal
  const [refRedirectOpen, setRefRedirectOpen] = useState(false);
  const [refRedirectTrack, setRefRedirectTrack] = useState<"software" | "hr">("software");
  const [refIdInput, setRefIdInput] = useState("");

  // Task 5 Project Registration form
  const [projForm, setProjForm] = useState({
    clientOrStudentName: "",
    mobile: "",
    domain: "AI & Web Development",
    projectType: "student" as "student" | "client",
    duration: "6 Weeks",
    costInr: 5000 as 5000 | 7000 | 10000,
    teamMembers: "",
    projectDetails: "",
    referralCode: "",
  });

  // UPI Payout form
  const [upiInput, setUpiInput] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");

  // Profile edit state + previews
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    mobile: "",
    college: "",
    department: "",
    yearOfStudy: "",
    city: "",
    linkedinUrl: "",
    instagramHandle: "",
    upiId: "",
  });
  const [idCardPreview, setIdCardPreview] = useState<string | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const profilePhotoRef = useRef<HTMLInputElement>(null);

  // Certificate Modal (preview → LinkedIn redirect → upload proof → unlock download)
  const [certModalMilestone, setCertModalMilestone] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [certPreviewUrl, setCertPreviewUrl] = useState<string | null>(null);
  const [certLoading, setCertLoading] = useState(false);
  const [certLinkedinUrl, setCertLinkedinUrl] = useState("");
  const [certProofUrl, setCertProofUrl] = useState<string | null>(null);
  const [certProofKb, setCertProofKb] = useState(0);
  const certProofInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!ambassador) return;
    setRefIdInput(ambassador.ambassadorCode);
    setProjForm((prev) => ({ ...prev, referralCode: ambassador.ambassadorCode }));
    setUpiInput(ambassador.upiId || "");
    setProfileForm({
      fullName: ambassador.fullName,
      mobile: ambassador.mobile,
      college: ambassador.college,
      department: ambassador.department,
      yearOfStudy: ambassador.yearOfStudy,
      city: ambassador.city,
      linkedinUrl: ambassador.linkedinUrl,
      instagramHandle: ambassador.instagramHandle,
      upiId: ambassador.upiId,
    });
    const t1 = mySubmissions.find((s) => s.taskNumber === 1);
    if (t1?.textResponse && !task1Text) setTask1Text(t1.textResponse);
    const t2 = mySubmissions.find((s) => s.taskNumber === 2);
    if (t2?.proofImages?.length && task2Proofs.length === 0) setTask2Proofs(t2.proofImages);
  }, [ambassador?.id]);

  // Load ID card & poster previews when Profile tab opens
  useEffect(() => {
    if (activeTab !== "profile" || !ambassador) return;
    let active = true;
    generateAmbassadorIdCardDataUrl(ambassador).then((u) => active && setIdCardPreview(u));
    generateAmbassadorPosterDataUrl(ambassador).then((u) => active && setPosterPreview(u));
    return () => {
      active = false;
    };
  }, [activeTab, ambassador]);

  // Generate certificate preview when modal opens
  useEffect(() => {
    if (!certModalMilestone || !ambassador) return;
    let active = true;
    setCertLoading(true);
    setCertPreviewUrl(null);
    const existing = myCertificates.find((c) => c.milestoneNumber === certModalMilestone);
    setCertLinkedinUrl(existing?.linkedinPostUrl || "");
    setCertProofUrl(existing?.linkedinProofDataUrl || null);
    setCertProofKb(existing?.linkedinProofSizeKb || 0);
    generateMilestoneCertificateDataUrl(ambassador, certModalMilestone)
      .then((u) => active && setCertPreviewUrl(u))
      .finally(() => active && setCertLoading(false));
    return () => {
      active = false;
    };
  }, [certModalMilestone, ambassador?.id, ambassador?.photoDataUrl]);

  if (!ambassador) {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center p-6">
        <Card className="max-w-md w-full text-center p-8">
          <Award className="h-12 w-12 text-blue-600 mx-auto mb-3" />
          <h1 className="font-heading text-2xl font-bold mb-2">Join the Ambassador Program</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Complete quick onboarding to get your unique Ambassador ID, official poster, QR ID card, and portal dashboard.
          </p>
          <Link to="/ambassador/onboarding">
            <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
              Start Onboarding <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const progressPct = Math.round((ambassador.points / TOTAL_AMBASSADOR_POINTS) * 100);

  // Smooth GSAP tab reveal & animated bottom milestone bar progress
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".dash-tab-reveal",
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: "power3.out", clearProps: "transform" }
      );
      if (milestoneBarFillRef.current) {
        gsap.to(milestoneBarFillRef.current, {
          scaleX: Math.max(0, Math.min(1, ambassador.points / TOTAL_AMBASSADOR_POINTS)),
          duration: 0.85,
          ease: "power3.out",
        });
      }
    }, contentRef);

    return () => ctx.revert();
  }, [activeTab, ambassador.points]);

  const jumpToTask = (taskNumber: number) => {
    setActiveTab("tasks");
    setTimeout(() => {
      const el = document.getElementById(`amb-task-${taskNumber}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  };

  const handleCopyCode = async (text = ambassador.ambassadorCode) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${text}`);
    } catch {
      toast.info(text);
    }
  };

  // Task 1 submit
  const handleTask1Submit = () => {
    if (task1Text.trim().length < 25) {
      toast.error("Please write at least 25 characters about AADHYRA Innovations.");
      return;
    }
    submitTask1Text(ambassador.id, task1Text);
    celebrateMilestone(1);
    toast.success("Task 1 submitted! +10 pts awarded & Milestone 1 Certificate unlocked.");
  };

  // Task 2 proof upload
  const handleTask2File = async (
    platform: TaskProofImage["platform"],
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const c = await compressImageToDataUrl(file, 680, 0.58);
      setTask2Proofs((prev) => [
        ...prev.filter((p) => p.platform !== platform),
        { platform, dataUrl: c.dataUrl, sizeKb: c.sizeKb, fileName: file.name },
      ]);
      toast.success(`${platform} screenshot attached (${c.sizeKb} KB compressed).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process screenshot.");
    }
  };

  const missingTask2Platforms = REQUIRED_SOCIAL_PLATFORMS.filter(
    (platform) => !task2Proofs.some((p) => p.platform === platform && Boolean(p.dataUrl))
  );
  const uploadedTask2Count = REQUIRED_SOCIAL_PLATFORMS.length - missingTask2Platforms.length;
  const isTask2Ready = missingTask2Platforms.length === 0;

  const handleTask2Submit = () => {
    if (!isTask2Ready) {
      toast.error(
        `Upload follow proof for all 3 platforms first. Missing: ${missingTask2Platforms.join(", ")}.`
      );
      return;
    }
    const saved = submitTask2SocialProof(ambassador.id, task2Proofs);
    if (!saved) {
      toast.error("Please upload follow proof for Instagram, Facebook, and LinkedIn before submitting.");
      return;
    }
    celebrateMilestone(2);
    toast.success("Task 2 submitted! +20 pts awarded & Milestone 2 Certificate unlocked.");
  };

  // Task 3 video upload (IndexedDB minimal storage)
  const handleTask3File = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setTask3Uploading(true);
      const meta = await saveVideoProofToIndexedDb(`t3-${ambassador.id}`, file);
      setTask3Meta(meta);
      toast.success(`Video stored in minimal storage (${meta.sizeMb} MB, ${formatDuration(meta.durationSec)}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not store video.");
    } finally {
      setTask3Uploading(false);
    }
  };

  const handleTask3Submit = () => {
    if (!task3Meta && !task3Url.trim()) {
      toast.error("Please upload your 5–10 min video proof or provide a video link.");
      return;
    }
    submitTask3Video(ambassador.id, task3Meta, task3Url, task3Notes);
    celebrateMilestone(3);
    toast.success("Task 3 submitted! +20 pts awarded & Milestone 3 Certificate unlocked.");
  };

  // Task 4 video upload
  const handleTask4File = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setTask4Uploading(true);
      const meta = await saveVideoProofToIndexedDb(`t4-${ambassador.id}`, file);
      setTask4Meta(meta);
      toast.success(`Awareness video stored (${meta.sizeMb} MB).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not store video.");
    } finally {
      setTask4Uploading(false);
    }
  };

  const handleTask4Submit = () => {
    if (!task4Meta && !task4Url.trim()) {
      toast.error("Please upload your campus awareness video proof or provide a link.");
      return;
    }
    submitTask4CommunityVideo(
      ambassador.id,
      task4Meta,
      task4Url,
      Number(task4Audience) || 1,
      task4Summary
    );
    celebrateMilestone(4);
    toast.success("Task 4 submitted! +30 pts awarded & Milestone 4 Certificate unlocked.");
  };

  // Task 5 internship referral redirect (saves Ambassador Referral ID)
  const openInternshipReferralRedirect = (track: "software" | "hr") => {
    setRefRedirectTrack(track);
    setRefIdInput(ambassador.ambassadorCode);
    setRefRedirectOpen(true);
  };

  const confirmInternshipRedirect = () => {
    const code = refIdInput.trim().toUpperCase();
    if (!code) {
      toast.error("Please enter the Ambassador Referral ID before redirecting.");
      return;
    }
    try {
      sessionStorage.setItem(AMBASSADOR_REF_SESSION_KEY, code);
    } catch {
      // Ignore storage error
    }
    setRefRedirectOpen(false);
    navigate(`/internships/enroll?program=${refRedirectTrack}&ref=${encodeURIComponent(code)}`);
  };

  // Task 5 project registration submission
  const handleProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projForm.clientOrStudentName.trim() || !projForm.mobile.trim() || !projForm.projectDetails.trim()) {
      toast.error("Please complete student/client name, mobile number, and project details.");
      return;
    }
    submitProjectRegistration({
      ambassadorCode: projForm.referralCode || ambassador.ambassadorCode,
      clientOrStudentName: projForm.clientOrStudentName,
      mobile: projForm.mobile,
      domain: projForm.domain,
      projectType: projForm.projectType,
      duration: projForm.duration,
      costInr: projForm.costInr,
      teamMembers: projForm.teamMembers,
      projectDetails: projForm.projectDetails,
      deliverables: ["Source Code", "PPT", "Manual"],
    });
    setProjForm({
      ...projForm,
      clientOrStudentName: "",
      mobile: "",
      teamMembers: "",
      projectDetails: "",
    });
    toast.success("Project submitted to Admin Portal for validation! Commission credits once approved.");
  };

  // UPI payout request
  const handleRequestPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payoutAmount || earnings.availableBalance);
    if (!upiInput.trim() || !upiInput.includes("@")) {
      toast.error("Please enter a valid UPI ID (e.g., name@okaxis).");
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0 || amt > earnings.availableBalance) {
      toast.error(`Enter an amount up to your available balance (${formatINR(earnings.availableBalance)}).`);
      return;
    }
    requestUpiPayout(ambassador.id, upiInput, amt);
    setPayoutAmount("");
    toast.success("Payout request sent to Admin! You will receive money within 10 days after verification.");
  };

  // Profile update
  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAmbassadorProfile(ambassador.id, profileForm);
    toast.success("Profile updated successfully.");
  };

  const handleProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const c = await compressImageToDataUrl(file, 720, 0.72);
    updateAmbassadorProfile(ambassador.id, { photoDataUrl: c.dataUrl });
    toast.success("Profile photo updated — ID Card & Poster refreshed!");
  };

  // Certificate proof & LinkedIn redirect
  const handleCertShareLinkedIn = async (milestone: 1 | 2 | 3 | 4 | 5) => {
    const def = AMBASSADOR_TASKS.find((t) => t.number === milestone)!;
    try {
      await navigator.clipboard.writeText(def.linkedinCaption);
      toast.success("Caption copied! Post on LinkedIn and upload your proof screenshot here to unlock download.");
    } catch {
      toast.info("Opening LinkedIn...");
    }
    window.open(
      `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(def.linkedinCaption)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCertProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !certModalMilestone) return;
    try {
      const c = await compressImageToDataUrl(file, 720, 0.6);
      setCertProofUrl(c.dataUrl);
      setCertProofKb(c.sizeKb);
      submitCertificateLinkedInProof(
        ambassador.id,
        certModalMilestone,
        c.dataUrl,
        c.sizeKb,
        certLinkedinUrl
      );
      toast.success("LinkedIn post proof verified! Your certificate download is now unlocked.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload proof.");
    }
  };

  const isCertDownloadUnlocked = (milestone: 1 | 2 | 3 | 4 | 5) => {
    if (!completedTaskNumbers.has(milestone)) return false;
    const found = myCertificates.find((c) => c.milestoneNumber === milestone);
    return Boolean(found && found.linkedinProofDataUrl && found.status !== "rejected");
  };

  const leaderboard = [...state.ambassadors].sort((a, b) => b.points - a.points);

  const taskPointsChart = AMBASSADOR_TASKS.map((t) => ({
    name: `T${t.number}`,
    Earned: completedTaskNumbers.has(t.number) ? t.points : 0,
    Max: t.points,
  }));

  const earningsPieData = [
    { name: "Software Internships", value: earnings.internshipEarnings || 0 },
    { name: "Projects", value: earnings.projectEarnings || 0 },
  ].filter((d) => d.value > 0);

  const achievements = [
    { title: "First Voice", desc: "Completed Task 1 brand story (10 pts)", unlocked: completedTaskNumbers.has(1), icon: Sparkles },
    { title: "Community Connector", desc: "Followed Instagram, Facebook & LinkedIn (20 pts)", unlocked: completedTaskNumbers.has(2), icon: Users },
    { title: "Video Storyteller", desc: "Submitted 5–10 min promo video (20 pts)", unlocked: completedTaskNumbers.has(3), icon: Video },
    { title: "Campus Catalyst", desc: "Spread awareness to college students (30 pts)", unlocked: completedTaskNumbers.has(4), icon: Crown },
    { title: "Opportunity Builder", desc: "Generated verified referral or project (40 pts)", unlocked: completedTaskNumbers.has(5), icon: Briefcase },
    { title: "Master Student Leader", desc: "Achieved full 120 / 120 Ambassador points", unlocked: ambassador.points >= 120, icon: Trophy },
  ];

  const SidebarBody = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <img src={aadhyraLogo} alt="AADHYRA" className="h-9 w-9 rounded-lg object-contain" />
          <div className="min-w-0">
            <p className="font-heading font-bold text-sm text-slate-900 truncate">AADHYRA</p>
            <p className="text-[11px] text-blue-600 font-semibold truncate">Ambassador Portal</p>
          </div>
        </Link>
        <button className="lg:hidden p-1" onClick={() => setMobileNavOpen(false)}>
          <X className="h-5 w-5 text-slate-500" />
        </button>
      </div>

      {/* Active Ambassador Switcher / Summary */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70">
        <p className="text-xs font-bold text-slate-900 truncate">{ambassador.fullName}</p>
        <p className="text-[11px] text-slate-500 truncate">{ambassador.college}</p>
        <button
          onClick={() => void handleCopyCode()}
          className="mt-2 w-full flex items-center justify-between text-[11px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5"
        >
          <span className="truncate">{ambassador.ambassadorCode}</span>
          <Copy className="h-3 w-3 shrink-0" />
        </button>
        <div className="mt-3">
          <div className="flex justify-between text-[11px] font-semibold text-slate-600 mb-1">
            <span>Points</span>
            <span>{ambassador.points} / {TOTAL_AMBASSADOR_POINTS}</span>
          </div>
          <Progress value={progressPct} className="h-2" />
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1.5">
        <Link to="/ambassador/onboarding" className="block">
          <Button variant="outline" size="sm" className="w-full justify-start gap-2 text-xs">
            <IdCard className="h-3.5 w-3.5" /> New Ambassador / Poster
          </Button>
        </Link>
        <Link to="/student-ambassador" className="block">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-xs text-slate-600">
            <Home className="h-3.5 w-3.5" /> Back to Program Page
          </Button>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex">
      {/* Full-viewport canvas burning crackers / fireworks celebration */}
      <CrackersCelebration burstKey={crackerBurstKey} />

      {/* Desktop Sidebar */}
      <div className="hidden lg:block shrink-0 h-screen sticky top-0">
        <SidebarBody />
      </div>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 h-full">
            <SidebarBody />
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-heading text-base sm:text-lg font-bold text-slate-900 truncate">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                AADHYRA Student Ambassador Program
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Badge className="bg-blue-50 text-blue-700 border-blue-200 font-bold">
              {ambassador.points} / {TOTAL_AMBASSADOR_POINTS} pts
            </Badge>
            <Badge className="hidden sm:inline-flex bg-emerald-50 text-emerald-700 border-emerald-200 font-bold">
              Earned: {formatINR(earnings.totalApprovedEarnings)}
            </Badge>
          </div>
        </header>

        <main ref={contentRef} className="flex-1 p-4 lg:p-6 space-y-6 max-w-6xl w-full mx-auto pb-16">
          {/* Prominent Leadership Quote Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-[#0F1E5A] via-[#1E3A8A] to-[#2563EB] text-white p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300 mb-1">
                AADHYRA – Campus to Career
              </p>
              <p className="font-heading text-sm sm:text-base font-semibold italic leading-relaxed">
                “{AMBASSADOR_LEADER_QUOTE}”
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <Badge className="bg-white/15 text-white border-white/25 font-mono text-xs px-3 py-1.5">
                {ambassador.ambassadorCode}
              </Badge>
            </div>
          </div>

          {/* ── TAB 1: TASKS & EARNING OPPORTUNITIES ── */}
          {activeTab === "tasks" && (
            <div className="space-y-6">
              {/* Unique Animated 5-Milestone Task Bar with Tick & Crackers */}
              <MilestoneProgressBar
                completedTaskNumbers={completedTaskNumbers}
                points={ambassador.points}
                justCompletedMilestone={justCompletedMilestone}
                isProofUploaded={isCertDownloadUnlocked}
                onReplayCrackers={() => setCrackerBurstKey((k) => k + 1)}
                onSelectMilestone={(task, done) =>
                  done ? setCertModalMilestone(task.number) : jumpToTask(task.number)
                }
              />

              {/* Summary Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Total Points</p>
                    <p className="font-heading text-2xl font-extrabold text-blue-700 mt-1">
                      {ambassador.points} <span className="text-sm text-slate-400 font-normal">/ 120</span>
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Tasks Completed</p>
                    <p className="font-heading text-2xl font-extrabold text-slate-900 mt-1">
                      {completedTaskNumbers.size} <span className="text-sm text-slate-400 font-normal">/ 5</span>
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Verified Intern Referrals</p>
                    <p className="font-heading text-2xl font-extrabold text-emerald-600 mt-1">
                      {earnings.softwareCount + earnings.hrCount}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-slate-500">Available for UPI Payout</p>
                    <p className="font-heading text-2xl font-extrabold text-amber-600 mt-1">
                      {formatINR(earnings.availableBalance)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* TASK 1 — Tell About AADHYRA Innovations (10 pts) */}
              <Card id="amb-task-1" className="dash-tab-reveal border-slate-200/80 shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-blue-100 text-blue-700 border-blue-200">Task 1 · 10 pts</Badge>
                      {completedTaskNumbers.has(1) && (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completed</Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">Tell About AADHYRA Innovations</CardTitle>
                    <CardDescription>
                      Write your own authentic description about AADHYRA Innovations. Visible in Admin View.
                    </CardDescription>
                  </div>
                  {completedTaskNumbers.has(1) && (
                    <Button size="sm" variant="outline" onClick={() => setCertModalMilestone(1)} className="shrink-0 gap-1.5">
                      <Award className="h-4 w-4 text-amber-600" /> Certificate
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={4}
                    placeholder="Share how AADHYRA Innovations helps students move from Campus to Career through internships, AI labs, and real-world projects..."
                    value={task1Text}
                    onChange={(e) => setTask1Text(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button onClick={handleTask1Submit} className="bg-blue-600 hover:bg-blue-700 text-white">
                      {completedTaskNumbers.has(1) ? "Update Submission" : "Submit Task 1 (+10 pts)"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* TASK 2 — Follow Social Community (20 pts) */}
              <Card id="amb-task-2" className="dash-tab-reveal border-slate-200/80 shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-blue-100 text-blue-700 border-blue-200">Task 2 · 20 pts</Badge>
                      {completedTaskNumbers.has(2) && (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completed</Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">Follow the Social Community</CardTitle>
                    <CardDescription>
                      Follow AADHYRA on Instagram, Facebook &amp; LinkedIn and upload all 3 screenshots (auto-compressed for minimal storage) before submitting.
                    </CardDescription>
                  </div>
                  {completedTaskNumbers.has(2) && (
                    <Button size="sm" variant="outline" onClick={() => setCertModalMilestone(2)} className="shrink-0 gap-1.5">
                      <Award className="h-4 w-4 text-amber-600" /> Certificate
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-3 gap-3">
                    {(
                      [
                        { name: "Instagram" as const, url: SOCIAL_COMMUNITY_LINKS.instagram },
                        { name: "Facebook" as const, url: SOCIAL_COMMUNITY_LINKS.facebook },
                        { name: "LinkedIn" as const, url: SOCIAL_COMMUNITY_LINKS.linkedin },
                      ] as const
                    ).map((s) => {
                      const proof = task2Proofs.find((p) => p.platform === s.name);
                      return (
                        <div
                          key={s.name}
                          className={`rounded-xl border p-4 space-y-3 transition-colors ${
                            proof
                              ? "border-emerald-300 bg-emerald-50/40"
                              : "border-slate-200 bg-slate-50/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-sm text-slate-900">{s.name}</span>
                              {proof ? (
                                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px] px-1.5 py-0">
                                  ✓ Uploaded
                                </Badge>
                              ) : (
                                <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0">
                                  Required
                                </Badge>
                              )}
                            </div>
                            <a
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 shrink-0"
                            >
                              Follow <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <label className="flex items-center justify-center gap-2 border border-dashed border-blue-300 rounded-lg py-2.5 px-3 text-xs font-medium text-blue-700 bg-white cursor-pointer hover:bg-blue-50">
                            <Upload className="h-3.5 w-3.5" />
                            {proof ? `Uploaded (${proof.sizeKb} KB)` : "Upload Proof"}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => void handleTask2File(s.name, e)}
                            />
                          </label>
                          {proof && (
                            <img
                              src={proof.dataUrl}
                              alt={`${s.name} proof`}
                              className="w-full h-24 object-cover rounded-lg border border-emerald-200"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    {isTask2Ready ? (
                      <Badge className="w-fit bg-emerald-100 text-emerald-700 border-emerald-200">
                        3 / 3 Uploaded — Ready to Submit
                      </Badge>
                    ) : (
                      <Badge className="w-fit bg-amber-50 text-amber-800 border-amber-200">
                        {uploadedTask2Count} / 3 Uploaded — Upload {missingTask2Platforms.join(" & ")} to submit
                      </Badge>
                    )}
                    <Button
                      onClick={handleTask2Submit}
                      disabled={!isTask2Ready}
                      className="bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {completedTaskNumbers.has(2) ? "Update Proof" : "Submit Task 2 (+20 pts)"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* TASK 3 — Feedback / Promotion Video 5–10 mins (20 pts) */}
              <Card id="amb-task-3" className="dash-tab-reveal border-slate-200/80 shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-blue-100 text-blue-700 border-blue-200">Task 3 · 20 pts</Badge>
                      {completedTaskNumbers.has(3) && (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completed</Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">Feedback or Promotion Video (5–10 mins)</CardTitle>
                    <CardDescription>
                      Upload your video proof to minimal local storage (IndexedDB) or attach an unlisted YouTube/Drive link.
                    </CardDescription>
                  </div>
                  {completedTaskNumbers.has(3) && (
                    <Button size="sm" variant="outline" onClick={() => setCertModalMilestone(3)} className="shrink-0 gap-1.5">
                      <Award className="h-4 w-4 text-amber-600" /> Certificate
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-blue-200 rounded-xl p-6 bg-blue-50/40 cursor-pointer hover:bg-blue-50 text-center">
                      {task3Uploading ? (
                        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                      ) : (
                        <Video className="h-6 w-6 text-blue-600" />
                      )}
                      <span className="text-sm font-semibold text-slate-800">
                        {task3Meta ? task3Meta.fileName : "Upload Video Proof (MP4 / WebM)"}
                      </span>
                      <span className="text-xs text-slate-500">
                        {task3Meta
                          ? `${task3Meta.sizeMb} MB · Duration ${formatDuration(task3Meta.durationSec)}`
                          : "Stored efficiently in minimal storage (IndexedDB)"}
                      </span>
                      <input type="file" accept="video/*" className="hidden" onChange={(e) => void handleTask3File(e)} />
                    </label>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Or Video Link (YouTube / Drive)</Label>
                        <Input
                          placeholder="https://youtu.be/..."
                          value={task3Url}
                          onChange={(e) => setTask3Url(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Brief Note</Label>
                        <Input
                          placeholder="What does your video cover?"
                          value={task3Notes}
                          onChange={(e) => setTask3Notes(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleTask3Submit} className="bg-blue-600 hover:bg-blue-700 text-white">
                      {completedTaskNumbers.has(3) ? "Update Video" : "Submit Task 3 (+20 pts)"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* TASK 4 — Community Guidance & Awareness (30 pts) */}
              <Card id="amb-task-4" className="dash-tab-reveal border-slate-200/80 shadow-sm">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-blue-100 text-blue-700 border-blue-200">Task 4 · 30 pts</Badge>
                      {completedTaskNumbers.has(4) && (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completed</Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">Community Guidance &amp; College Awareness</CardTitle>
                    <CardDescription>
                      Spread awareness about AADHYRA Innovations among college students and upload video proof.
                    </CardDescription>
                  </div>
                  {completedTaskNumbers.has(4) && (
                    <Button size="sm" variant="outline" onClick={() => setCertModalMilestone(4)} className="shrink-0 gap-1.5">
                      <Award className="h-4 w-4 text-amber-600" /> Certificate
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-indigo-200 rounded-xl p-6 bg-indigo-50/40 cursor-pointer hover:bg-indigo-50 text-center">
                      {task4Uploading ? (
                        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                      ) : (
                        <Video className="h-6 w-6 text-indigo-600" />
                      )}
                      <span className="text-sm font-semibold text-slate-800">
                        {task4Meta ? task4Meta.fileName : "Upload Awareness Video Proof"}
                      </span>
                      <span className="text-xs text-slate-500">
                        {task4Meta
                          ? `${task4Meta.sizeMb} MB · ${formatDuration(task4Meta.durationSec)}`
                          : "Minimal storage via IndexedDB"}
                      </span>
                      <input type="file" accept="video/*" className="hidden" onChange={(e) => void handleTask4File(e)} />
                    </label>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Students Reached</Label>
                          <Input
                            type="number"
                            min={1}
                            value={task4Audience}
                            onChange={(e) => setTask4Audience(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Video Link (optional)</Label>
                          <Input
                            placeholder="https://..."
                            value={task4Url}
                            onChange={(e) => setTask4Url(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Session Summary</Label>
                        <Input
                          placeholder="Department/class covered & key questions..."
                          value={task4Summary}
                          onChange={(e) => setTask4Summary(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleTask4Submit} className="bg-blue-600 hover:bg-blue-700 text-white">
                      {completedTaskNumbers.has(4) ? "Update Awareness Proof" : "Submit Task 4 (+30 pts)"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* TASK 5 — EARNING OPPORTUNITIES (40 pts) */}
              <Card id="amb-task-5" className="dash-tab-reveal border-2 border-blue-200 shadow-md">
                <CardHeader className="flex flex-row items-start justify-between gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-blue-600 text-white">Task 5 · 40 pts</Badge>
                      {completedTaskNumbers.has(5) && (
                        <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completed</Badge>
                      )}
                    </div>
                    <CardTitle className="text-xl">Earning Opportunities &amp; Referrals</CardTitle>
                    <CardDescription>
                      Refer friends using your Ambassador ID ({ambassador.ambassadorCode}). Software Internship: <strong>₹500</strong> · Projects: <strong>₹5k→₹500</strong>, <strong>₹7k→₹700</strong>, <strong>₹10k→₹1,000</strong>.
                    </CardDescription>
                  </div>
                  {completedTaskNumbers.has(5) && (
                    <Button size="sm" variant="outline" onClick={() => setCertModalMilestone(5)} className="shrink-0 gap-1.5 bg-white">
                      <Award className="h-4 w-4 text-amber-600" /> Certificate
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-6 space-y-8">
                  {/* Category 1: HR & Software Internship Referrals */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-heading text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Briefcase className="h-5 w-5 text-blue-600" /> Category 1: HR &amp; Software Internship Referrals
                      </h3>
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
                        Software Internship = ₹500 / paid enrollment
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-900">Software Internship Track</p>
                          <p className="text-xs text-slate-600 mt-1">
                            After enrolling &amp; completing payment with your Referral ID, the student count &amp; <strong>₹500</strong> referral are added automatically.
                          </p>
                        </div>
                        <Button
                          onClick={() => openInternshipReferralRedirect("software")}
                          className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                        >
                          Refer Software Internship <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-900">HR Internship Track</p>
                          <p className="text-xs text-slate-600 mt-1">
                            Enter your Referral ID before redirecting to the HR Internship Apply Now enrollment flow. Verified enrollments count in your dashboard.
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => openInternshipReferralRedirect("hr")}
                          className="border-blue-200 text-blue-700 hover:bg-blue-50 gap-2"
                        >
                          Refer HR Internship <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {myReferrals.length > 0 && (
                      <div className="rounded-xl border border-slate-200 overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="text-left p-3">Student</th>
                              <th className="text-left p-3">Track</th>
                              <th className="text-left p-3">Payment Ref</th>
                              <th className="text-right p-3">Referral</th>
                              <th className="text-right p-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {myReferrals.map((r) => (
                              <tr key={r.id}>
                                <td className="p-3 font-medium text-slate-900">{r.studentName}</td>
                                <td className="p-3 uppercase font-semibold">{r.programType}</td>
                                <td className="p-3 font-mono text-slate-500">{r.paymentId}</td>
                                <td className="p-3 text-right font-bold text-emerald-700">{formatINR(r.commissionInr)}</td>
                                <td className="p-3 text-right">
                                  <Badge className="bg-emerald-100 text-emerald-700 border-0 capitalize">{r.status}</Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Category 2: Student & Client Projects */}
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-heading text-lg font-bold text-slate-900 flex items-center gap-2">
                        <FolderKanban className="h-5 w-5 text-indigo-600" /> Category 2: Student &amp; Client Project Registration
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {["Source Code", "PPT", "Manual"].map((d) => (
                          <Badge key={d} variant="outline" className="text-[11px] bg-indigo-50 text-indigo-700 border-indigo-200">
                            Includes {d}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      {PROJECT_COST_TIERS.map((tier) => (
                        <button
                          type="button"
                          key={tier.costInr}
                          onClick={() => setProjForm({ ...projForm, costInr: tier.costInr })}
                          className={`rounded-xl border-2 p-3 text-left transition-all ${
                            projForm.costInr === tier.costInr
                              ? "border-blue-600 bg-blue-50/70"
                              : "border-slate-200 hover:border-blue-200"
                          }`}
                        >
                          <p className="font-bold text-slate-900 text-sm">{tier.label}</p>
                          <p className="text-xs font-semibold text-emerald-700 mt-0.5">Earn {tier.rewardLabel}</p>
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleProjectSubmit} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50/70 rounded-xl p-4 border border-slate-200">
                      <div className="space-y-1">
                        <Label className="text-xs">Student / Client Name *</Label>
                        <Input
                          required
                          placeholder="Name or Team Name"
                          value={projForm.clientOrStudentName}
                          onChange={(e) => setProjForm({ ...projForm, clientOrStudentName: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Mobile Number *</Label>
                        <Input
                          required
                          placeholder="+91 98765 43210"
                          value={projForm.mobile}
                          onChange={(e) => setProjForm({ ...projForm, mobile: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Domain *</Label>
                        <Input
                          required
                          placeholder="AI / Web / IoT / Data Science"
                          value={projForm.domain}
                          onChange={(e) => setProjForm({ ...projForm, domain: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Project Type</Label>
                        <select
                          value={projForm.projectType}
                          onChange={(e) => setProjForm({ ...projForm, projectType: e.target.value as "student" | "client" })}
                          className="w-full h-10 rounded-md border border-input bg-white px-3 text-sm"
                        >
                          <option value="student">Student Project</option>
                          <option value="client">Client Project</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Duration</Label>
                        <Input
                          placeholder="e.g., 6 Weeks"
                          value={projForm.duration}
                          onChange={(e) => setProjForm({ ...projForm, duration: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Team Members</Label>
                        <Input
                          placeholder="e.g., Ravi, Meena, Arjun"
                          value={projForm.teamMembers}
                          onChange={(e) => setProjForm({ ...projForm, teamMembers: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Referral Ambassador ID *</Label>
                        <Input
                          required
                          value={projForm.referralCode}
                          onChange={(e) => setProjForm({ ...projForm, referralCode: e.target.value })}
                          className="font-mono"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs">Project Details (Deliverables: Source Code, PPT, Manual) *</Label>
                        <Input
                          required
                          placeholder="Describe scope, features, and submission deadline..."
                          value={projForm.projectDetails}
                          onChange={(e) => setProjForm({ ...projForm, projectDetails: e.target.value })}
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                        <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                          Submit Project for Admin Validation
                        </Button>
                      </div>
                    </form>

                    {myProjects.length > 0 && (
                      <div className="rounded-xl border border-slate-200 overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="text-left p-3">Name</th>
                              <th className="text-left p-3">Domain / Type</th>
                              <th className="text-right p-3">Cost</th>
                              <th className="text-right p-3">Referral</th>
                              <th className="text-right p-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {myProjects.map((p) => (
                              <tr key={p.id}>
                                <td className="p-3 font-medium text-slate-900">{p.clientOrStudentName}</td>
                                <td className="p-3 capitalize">{p.domain} · {p.projectType}</td>
                                <td className="p-3 text-right">{formatINR(p.costInr)}</td>
                                <td className="p-3 text-right font-bold text-emerald-700">{formatINR(p.commissionInr)}</td>
                                <td className="p-3 text-right">
                                  <Badge
                                    className={
                                      p.status === "approved"
                                        ? "bg-emerald-100 text-emerald-700 border-0"
                                        : p.status === "rejected"
                                        ? "bg-rose-100 text-rose-700 border-0"
                                        : "bg-amber-100 text-amber-800 border-0"
                                    }
                                  >
                                    {p.status}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* UPI Payout Request Panel */}
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-heading text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Wallet className="h-5 w-5 text-emerald-600" /> Collect Referral Earnings via UPI
                      </h3>
                      <span className="text-xs font-medium text-slate-600">
                        Money credited within <strong>10 days</strong> after admin verification
                      </span>
                    </div>

                    <form onSubmit={handleRequestPayout} className="grid sm:grid-cols-3 gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs">Your UPI ID *</Label>
                        <Input
                          required
                          placeholder="yourname@okaxis"
                          value={upiInput}
                          onChange={(e) => setUpiInput(e.target.value)}
                          className="bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Amount (Available: {formatINR(earnings.availableBalance)})</Label>
                        <Input
                          type="number"
                          min={1}
                          max={Math.max(1, earnings.availableBalance)}
                          placeholder={String(earnings.availableBalance || 500)}
                          value={payoutAmount}
                          onChange={(e) => setPayoutAmount(e.target.value)}
                          className="bg-white"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={earnings.availableBalance <= 0}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                      >
                        <IndianRupee className="h-4 w-4" /> Request UPI Payout
                      </Button>
                    </form>

                    {myPayouts.length > 0 && (
                      <div className="rounded-xl border border-slate-200 overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="text-left p-3">UPI ID</th>
                              <th className="text-right p-3">Amount</th>
                              <th className="text-left p-3">Expected By (10 Days)</th>
                              <th className="text-left p-3">Txn Ref</th>
                              <th className="text-right p-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {myPayouts.map((pay) => (
                              <tr key={pay.id}>
                                <td className="p-3 font-mono">{pay.upiId}</td>
                                <td className="p-3 text-right font-bold">{formatINR(pay.amountInr)}</td>
                                <td className="p-3">{pay.expectedPayoutDate}</td>
                                <td className="p-3 font-mono text-slate-500">{pay.transactionRef || "—"}</td>
                                <td className="p-3 text-right">
                                  <Badge
                                    className={
                                      pay.status === "paid"
                                        ? "bg-emerald-100 text-emerald-700 border-0"
                                        : pay.status === "processing"
                                        ? "bg-blue-100 text-blue-700 border-0"
                                        : pay.status === "rejected"
                                        ? "bg-rose-100 text-rose-700 border-0"
                                        : "bg-amber-100 text-amber-800 border-0"
                                    }
                                  >
                                    {pay.status}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── TAB 2: PROFILE, POSTER & UNIQUE SHARP ID CARD ── */}
          {activeTab === "profile" && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <Card className="lg:col-span-6">
                <CardHeader>
                  <CardTitle className="text-lg">Ambassador Profile</CardTitle>
                  <CardDescription>Keep your contact &amp; UPI details updated.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleProfileSave} className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 rounded-full overflow-hidden bg-blue-100 border border-blue-200 flex items-center justify-center shrink-0">
                        {ambassador.photoDataUrl ? (
                          <img src={ambassador.photoDataUrl} alt={ambassador.fullName} className="h-full w-full object-cover" />
                        ) : (
                          <User className="h-7 w-7 text-blue-600" />
                        )}
                      </div>
                      <div>
                        <input ref={profilePhotoRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handleProfilePhotoUpload(e)} />
                        <Button type="button" variant="outline" size="sm" onClick={() => profilePhotoRef.current?.click()} className="gap-1.5">
                          <Camera className="h-4 w-4" /> Update Photo
                        </Button>
                        <p className="text-[11px] text-slate-500 mt-1">Updates both Poster &amp; QR ID Card automatically.</p>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Full Name</Label>
                        <Input value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Mobile</Label>
                        <Input value={profileForm.mobile} onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">College</Label>
                        <Input value={profileForm.college} onChange={(e) => setProfileForm({ ...profileForm, college: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Department</Label>
                        <Input value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Year</Label>
                        <Input value={profileForm.yearOfStudy} onChange={(e) => setProfileForm({ ...profileForm, yearOfStudy: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">UPI ID for Payouts</Label>
                        <Input placeholder="name@okaxis" value={profileForm.upiId} onChange={(e) => setProfileForm({ ...profileForm, upiId: e.target.value })} />
                      </div>
                    </div>
                    <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                      Save Changes
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Sharp QR ID Card</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {idCardPreview && (
                      <img src={idCardPreview} alt="QR ID Card" className="w-full rounded-xl border border-slate-200 shadow-sm" />
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => idCardPreview && triggerDataUrlDownload(idCardPreview, `${ambassador.ambassadorCode}-ID.png`)}>
                        PNG
                      </Button>
                      <Button size="sm" className="flex-1 bg-slate-900 text-white" onClick={() => void downloadAmbassadorIdCardPdf(ambassador)}>
                        PDF
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Official Poster</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {posterPreview && (
                      <img src={posterPreview} alt="Official Poster" className="w-full rounded-xl border border-slate-200 shadow-sm" />
                    )}
                    <Button size="sm" className="w-full bg-blue-600 hover:bg-blue-700 text-white" onClick={() => posterPreview && triggerDataUrlDownload(posterPreview, `${ambassador.ambassadorCode}-Poster.png`)}>
                      <Download className="h-3.5 w-3.5 mr-1.5" /> Download Poster
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* ── TAB 3: CERTIFICATES (5 Distinct Categories — Strictly Locked Until Task Completed) ── */}
          {activeTab === "certificates" && (
            <div className="space-y-5">
              <div className="dash-tab-reveal flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 text-white p-5">
                <div>
                  <h2 className="font-heading text-lg font-bold flex items-center gap-2">
                    <Award className="h-5 w-5 text-amber-400" /> 5 Distinct Certificate Categories
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Every certificate starts locked. Complete its matching task to unlock, then post on LinkedIn &amp; upload proof to download.
                  </p>
                </div>
                <Badge className="bg-white/15 text-white border-white/25 font-semibold">
                  {AMBASSADOR_TASKS.filter((t) => completedTaskNumbers.has(t.number)).length} / 5 Unlocked
                </Badge>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {AMBASSADOR_TASKS.map((task) => {
                  const taskDone = completedTaskNumbers.has(task.number);
                  const proofDone = isCertDownloadUnlocked(task.number);
                  return (
                    <Card
                      key={task.number}
                      className={`dash-tab-reveal relative overflow-hidden rounded-2xl border-2 transition-all ${
                        proofDone
                          ? "border-emerald-400 shadow-lg shadow-emerald-500/10"
                          : taskDone
                          ? "border-blue-300 shadow-md"
                          : "border-slate-200 shadow-sm"
                      }`}
                    >
                      {/* Distinct Category Mini-Certificate Header */}
                      <div className={`relative h-32 p-4 bg-gradient-to-br ${task.accentGlow} text-white flex flex-col justify-between overflow-hidden`}>
                        <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-white/10" />
                        <div className="flex items-center justify-between relative z-10">
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] bg-white/20 backdrop-blur px-2.5 py-1 rounded-full">
                            M{task.number} · {task.points} pts
                          </span>
                          {proofDone ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="h-3 w-3" /> Verified
                            </span>
                          ) : taskDone ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-400 text-slate-950 px-2.5 py-1 rounded-full">
                              <Upload className="h-3 w-3" /> Proof Needed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-950/60 backdrop-blur px-2.5 py-1 rounded-full">
                              <Lock className="h-3 w-3" /> Locked
                            </span>
                          )}
                        </div>
                        <div className="relative z-10">
                          <p className="text-[10px] uppercase tracking-wider text-white/75 font-semibold">
                            {task.certificateCategory}
                          </p>
                          <p className="font-heading text-sm font-extrabold leading-tight mt-0.5">
                            {task.certificateTitle}
                          </p>
                        </div>

                        {/* Frosted Lock Overlay when Task is NOT completed */}
                        {!taskDone && (
                          <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[3px] flex flex-col items-center justify-center z-20 text-white">
                            <div className="h-11 w-11 rounded-full bg-white/15 border border-white/30 flex items-center justify-center mb-1.5 shadow-lg">
                              <Lock className="h-5 w-5" />
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Locked Certificate</span>
                          </div>
                        )}
                      </div>

                      <CardContent className="p-4 space-y-3 bg-white">
                        <div>
                          <p className="text-xs font-bold text-slate-800">Task {task.number}: {task.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{task.subtitle}</p>
                        </div>

                        {!taskDone ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full gap-2 border-slate-300 text-slate-700 hover:bg-slate-50"
                            onClick={() => jumpToTask(task.number)}
                          >
                            <Lock className="h-3.5 w-3.5" /> Complete Task {task.number} to Unlock
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => setCertModalMilestone(task.number)}
                            className={`w-full gap-2 ${
                              proofDone
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                : "bg-blue-600 hover:bg-blue-700 text-white"
                            }`}
                          >
                            {proofDone ? (
                              <>
                                <Download className="h-4 w-4" /> View &amp; Download Certificate
                              </>
                            ) : (
                              <>
                                <Linkedin className="h-4 w-4" /> Post &amp; Upload Proof to Download
                              </>
                            )}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── TAB 4: LEADERBOARD ── */}
          {activeTab === "leaderboard" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" /> Ambassador Leaderboard
                </CardTitle>
                <CardDescription>Ranked by total task points (max 120 pts).</CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs">
                    <tr>
                      <th className="text-left p-3">Rank</th>
                      <th className="text-left p-3">Ambassador</th>
                      <th className="text-left p-3">College</th>
                      <th className="text-left p-3">ID</th>
                      <th className="text-right p-3">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.map((row, idx) => (
                      <tr key={row.id} className={row.id === ambassador.id ? "bg-blue-50/60" : ""}>
                        <td className="p-3 font-bold">
                          {idx === 0 ? "🥇 #1" : idx === 1 ? "🥈 #2" : idx === 2 ? "🥉 #3" : `#${idx + 1}`}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          {row.fullName} {row.id === ambassador.id && <Badge className="ml-1.5 bg-blue-600 text-white text-[10px]">You</Badge>}
                        </td>
                        <td className="p-3 text-slate-600">{row.college}</td>
                        <td className="p-3 font-mono text-xs text-slate-500">{row.ambassadorCode}</td>
                        <td className="p-3 text-right font-extrabold text-blue-700">{row.points} / 120</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {/* ── TAB 5: ACHIEVEMENTS ── */}
          {activeTab === "achievements" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {achievements.map((ach) => {
                const Icon = ach.icon;
                return (
                  <Card key={ach.title} className={ach.unlocked ? "border-amber-200 bg-amber-50/40" : "opacity-65"}>
                    <CardContent className="p-5 flex items-start gap-4">
                      <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${ach.unlocked ? "bg-amber-500 text-white" : "bg-slate-200 text-slate-500"}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{ach.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{ach.desc}</p>
                        <Badge className={`mt-2 text-[10px] border-0 ${ach.unlocked ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                          {ach.unlocked ? "Unlocked" : "Locked"}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* ── TAB 6: HISTORY ── */}
          {activeTab === "history" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Activity History</CardTitle>
                <CardDescription>All tasks, referrals, projects, certificates &amp; payouts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {myHistory.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity recorded yet.</p>
                ) : (
                  myHistory.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-100 bg-slate-50/60">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {new Date(item.createdAt).toLocaleString("en-IN")}
                        </p>
                      </div>
                      {item.pointsDelta ? (
                        <Badge className="bg-blue-100 text-blue-700 border-0 shrink-0">+{item.pointsDelta} pts</Badge>
                      ) : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {/* ── TAB 7: POINTS ── */}
          {activeTab === "points" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Points Breakdown (10 + 20 + 20 + 30 + 40 = 120)</CardTitle>
                <CardDescription>Current Score: {ambassador.points} / {TOTAL_AMBASSADOR_POINTS} pts ({progressPct}%)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress value={progressPct} className="h-3" />
                <div className="space-y-2.5">
                  {AMBASSADOR_TASKS.map((t) => {
                    const done = completedTaskNumbers.has(t.number);
                    return (
                      <div key={t.number} className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className={`h-5 w-5 ${done ? "text-emerald-600" : "text-slate-300"}`} />
                          <div>
                            <p className="font-semibold text-sm text-slate-900">Task {t.number}: {t.title}</p>
                            <p className="text-xs text-slate-500">{t.certificateTitle}</p>
                          </div>
                        </div>
                        <Badge className={done ? "bg-emerald-100 text-emerald-700 border-0" : "bg-slate-100 text-slate-500 border-0"}>
                          {done ? `+${t.points}` : `0`} / {t.points} pts
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── TAB 8: PERFORMANCE ── */}
          {activeTab === "performance" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Task Points Progress</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={taskPointsChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="Max" fill="#E2E8F0" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Earned" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Referral Earnings Mix</CardTitle>
                </CardHeader>
                <CardContent className="h-64 flex flex-col items-center justify-center">
                  {earningsPieData.length === 0 ? (
                    <div className="text-center text-sm text-slate-500">
                      <Gift className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                      No approved referral earnings yet. Complete Task 5 referrals!
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={earningsPieData} dataKey="value" nameKey="name" outerRadius={80} label>
                          {earningsPieData.map((_, i) => (
                            <Cell key={i} fill={i === 0 ? "#2563EB" : "#10B981"} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => formatINR(val)} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── BOTTOM ATTRACTIVE 5-MILESTONE CERTIFICATE ROADMAP BAR (Stitch + GSAP) ── */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1538] via-[#132257] to-[#1E3A8A] p-6 sm:p-7 text-white shadow-2xl border border-blue-400/20 mt-8">
            <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-blue-500/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-amber-400/15 blur-3xl" />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300 mb-1">
                  <Award className="h-4 w-4" /> Prestige Milestone Track
                </div>
                <h3 className="font-heading text-lg sm:text-xl font-extrabold">
                  5-Milestone Certificate Roadmap
                </h3>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  All 5 category certificates start locked. Complete each task to unlock, then post on LinkedIn &amp; upload proof to download.
                </p>
              </div>
              <div className="flex items-center gap-3 bg-white/10 backdrop-blur border border-white/20 rounded-2xl px-4 py-2.5">
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-blue-200">Total Progress</p>
                  <p className="font-heading text-xl font-extrabold leading-none">
                    {ambassador.points} <span className="text-xs text-blue-200 font-medium">/ 120 pts</span>
                  </p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-extrabold text-xs shadow-lg">
                  {progressPct}%
                </div>
              </div>
            </div>

            {/* Animated Horizontal Milestone Track */}
            <div className="relative z-10">
              <div className="hidden md:block absolute top-[26px] left-[9%] right-[9%] h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  ref={milestoneBarFillRef}
                  className="h-full w-full bg-gradient-to-r from-blue-400 via-emerald-400 via-violet-400 via-rose-400 to-amber-400 origin-left scale-x-0 rounded-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3.5 relative z-10">
                {AMBASSADOR_TASKS.map((task) => {
                  const taskDone = completedTaskNumbers.has(task.number);
                  const proofDone = isCertDownloadUnlocked(task.number);
                  return (
                    <button
                      type="button"
                      key={task.number}
                      onClick={() =>
                        taskDone
                          ? setCertModalMilestone(task.number)
                          : jumpToTask(task.number)
                      }
                      className={`group text-left rounded-2xl p-3.5 border backdrop-blur-md transition-all duration-300 hover:-translate-y-1 ${
                        proofDone
                          ? "bg-emerald-500/20 border-emerald-400/70 shadow-lg shadow-emerald-500/20"
                          : taskDone
                          ? "bg-white/15 border-amber-300/70 shadow-lg shadow-blue-900/30"
                          : "bg-white/[0.06] border-white/15 hover:bg-white/[0.12]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div
                          className="h-9 w-9 rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/25"
                          style={{
                            background: proofDone
                              ? "#10B981"
                              : taskDone
                              ? task.accentPrimary
                              : "rgba(15,23,42,0.7)",
                          }}
                        >
                          {proofDone ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : taskDone ? (
                            <Upload className="h-4 w-4" />
                          ) : (
                            <Lock className="h-4 w-4 text-slate-300" />
                          )}
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">
                          {task.points} pts
                        </span>
                      </div>

                      <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200/90">
                        {task.categoryTag}
                      </p>
                      <p className="text-xs font-bold text-white leading-snug mt-0.5">
                        M{task.number}: {task.shortTitle}
                      </p>
                      <p
                        className={`text-[10px] font-semibold mt-1.5 ${
                          proofDone
                            ? "text-emerald-300"
                            : taskDone
                            ? "text-amber-300"
                            : "text-slate-300/80"
                        }`}
                      >
                        {proofDone
                          ? "✓ Ready to Download"
                          : taskDone
                          ? "Upload LinkedIn Proof →"
                          : "Locked — Complete Task"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ── MODAL: Internship Referral ID Confirmation Before Redirect ── */}
      <Dialog open={refRedirectOpen} onOpenChange={setRefRedirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Enter Ambassador Referral ID ({refRedirectTrack === "software" ? "Software" : "HR"} Internship)
            </DialogTitle>
            <DialogDescription>
              You will be redirected to the official Internship Enrollment page. Once the student completes payment, the referral count
              {refRedirectTrack === "software" ? " and ₹500 commission" : ""} will be added to your dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Ambassador Referral ID</Label>
              <Input
                value={refIdInput}
                onChange={(e) => setRefIdInput(e.target.value)}
                className="font-mono font-bold"
              />
            </div>
            <Button onClick={confirmInternshipRedirect} className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2">
              Proceed to {refRedirectTrack.toUpperCase()} Internship Apply Now <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: Milestone Certificate Preview → LinkedIn Post → Proof Upload → Download ── */}
      <Dialog open={certModalMilestone !== null} onOpenChange={(o) => !o && setCertModalMilestone(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {certModalMilestone && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Milestone {certModalMilestone}: {AMBASSADOR_TASKS.find((t) => t.number === certModalMilestone)?.certificateTitle}
                </DialogTitle>
                <DialogDescription>
                  Post your achievement on LinkedIn and upload the post proof screenshot to unlock certificate download.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 aspect-[1400/990] flex items-center justify-center">
                  {certLoading ? (
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
                  ) : certPreviewUrl ? (
                    <img src={certPreviewUrl} alt="Milestone Certificate Preview" className="w-full h-full object-contain" />
                  ) : null}
                </div>

                <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-800">1. Share on LinkedIn</p>
                    <Button
                      onClick={() => void handleCertShareLinkedIn(certModalMilestone)}
                      className="w-full bg-[#0A66C2] hover:bg-[#004182] text-white gap-2"
                    >
                      <Linkedin className="h-4 w-4" /> Post to LinkedIn <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-800">2. Upload Post Proof</p>
                    <input
                      ref={certProofInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleCertProofFile(e)}
                    />
                    <Button
                      variant="outline"
                      onClick={() => certProofInputRef.current?.click()}
                      className="w-full border-blue-300 text-blue-700 gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      {certProofUrl ? `Proof Uploaded (${certProofKb} KB)` : "Upload LinkedIn Proof"}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    disabled={!isCertDownloadUnlocked(certModalMilestone) || !certPreviewUrl}
                    variant="outline"
                    onClick={() =>
                      certPreviewUrl &&
                      triggerDataUrlDownload(
                        certPreviewUrl,
                        `${ambassador.ambassadorCode}-M${certModalMilestone}-Certificate.png`
                      )
                    }
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" /> Download PNG
                  </Button>
                  <Button
                    disabled={!isCertDownloadUnlocked(certModalMilestone)}
                    onClick={() => void downloadMilestoneCertificatePdf(ambassador, certModalMilestone)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                  >
                    {isCertDownloadUnlocked(certModalMilestone) ? (
                      <>
                        <Download className="h-4 w-4" /> Download Certificate (PDF)
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" /> Upload Proof to Unlock Download
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AmbassadorDashboardPage;
