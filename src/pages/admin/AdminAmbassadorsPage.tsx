import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  Eye,
  FolderKanban,
  IdCard,
  IndianRupee,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  Video,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AMBASSADOR_LEADER_QUOTE,
  AMBASSADOR_TASKS,
  AMBASSADOR_UPDATED_EVENT,
  adminReviewTaskSubmission,
  adminToggleAmbassadorStatus,
  adminVerifyCertificate,
  loadAmbassadorState,
  syncAmbassadorPortalFromSupabase,
  updatePayoutStatus,
  validateProjectRegistration,
  type AmbassadorPortalState,
  type AmbassadorRecord,
} from "@/lib/ambassadorStore";
import { formatDuration, loadVideoProofUrl } from "@/lib/ambassadorMedia";
import {
  downloadMilestoneCertificatePdf,
  generateAmbassadorIdCardDataUrl,
} from "@/lib/ambassadorAssets";

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const AdminAmbassadorsPage = () => {
  const [state, setState] = useState<AmbassadorPortalState>(() => loadAmbassadorState());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [syncing, setSyncing] = useState(false);
  const [supabaseConnected, setSupabaseConnected] = useState<boolean | null>(null);

  // View ID Card / Poster proof modal
  const [selectedAmbassador, setSelectedAmbassador] = useState<AmbassadorRecord | null>(null);
  const [idCardModalUrl, setIdCardModalUrl] = useState<string | null>(null);

  // Inline video playback modal for Task 3 & Task 4 proofs
  const [videoModalUrl, setVideoModalUrl] = useState<string | null>(null);
  const [videoModalTitle, setVideoModalTitle] = useState("");

  // Transaction reference map for payouts
  const [txRefs, setTxRefs] = useState<Record<string, string>>({});

  const refreshFromSupabase = async (showToast = false) => {
    setSyncing(true);
    const ok = await syncAmbassadorPortalFromSupabase();
    setSupabaseConnected(ok);
    setState(loadAmbassadorState());
    setSyncing(false);
    if (showToast) {
      if (ok) toast.success("Synced with live Supabase Ambassador tables.");
      else toast.info("Showing local synced state — apply Supabase migration to enable live cloud sync.");
    }
  };

  useEffect(() => {
    void refreshFromSupabase(false);
    const sync = () => setState(loadAmbassadorState());
    window.addEventListener(AMBASSADOR_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AMBASSADOR_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!selectedAmbassador) {
      setIdCardModalUrl(null);
      return;
    }
    let active = true;
    generateAmbassadorIdCardDataUrl(selectedAmbassador).then(
      (url) => active && setIdCardModalUrl(url)
    );
    return () => {
      active = false;
    };
  }, [selectedAmbassador]);

  const kpis = useMemo(() => {
    const totalAmbassadors = state.ambassadors.length;
    const activeAmbassadors = state.ambassadors.filter((a) => a.status === "active").length;
    const studentRegs = state.studentReferrals.length;
    const projectRegs = state.projectRegistrations.length;
    const pendingProjects = state.projectRegistrations.filter((p) => p.status === "pending").length;
    const certsIssued = state.certificateUnlocks.length;
    const pendingPayouts = state.payoutRequests.filter(
      (p) => p.status === "pending" || p.status === "processing"
    ).length;
    return {
      totalAmbassadors,
      activeAmbassadors,
      studentRegs,
      projectRegs,
      pendingProjects,
      certsIssued,
      pendingPayouts,
    };
  }, [state]);

  const filteredAmbassadors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.ambassadors.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.college.toLowerCase().includes(q) ||
        a.ambassadorCode.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q)
      );
    });
  }, [state.ambassadors, search, statusFilter]);

  const handleOpenVideo = async (videoKey: string, title: string) => {
    const url = await loadVideoProofUrl(videoKey);
    if (!url) {
      toast.error("Video blob is not available in this browser session.");
      return;
    }
    setVideoModalTitle(title);
    setVideoModalUrl(url);
  };

  const handleValidateProject = (projectId: string, approve: boolean) => {
    validateProjectRegistration(
      projectId,
      approve,
      approve ? "Validated by Admin — commission credited." : "Rejected after review."
    );
    toast.success(
      approve
        ? "Project approved! Referral & commission credited to the ambassador dashboard."
        : "Project registration marked rejected."
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Header + Quote Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F1E5A] via-[#1E3A8A] to-[#2563EB] text-white p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge className="bg-amber-400/20 text-amber-300 border-amber-300/40">
              Ambassador Program Portal
            </Badge>
            <Badge className="bg-white/15 text-white border-white/25 gap-1">
              <Database className="h-3 w-3" />
              {supabaseConnected === true
                ? "Supabase Connected"
                : supabaseConnected === false
                ? "Local + Ready for Migration"
                : "Checking Supabase..."}
            </Badge>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
            Admin — Student Ambassador Management
          </h1>
          <p className="text-blue-100 text-sm sm:text-base italic mt-2">
            “{AMBASSADOR_LEADER_QUOTE}”
          </p>
        </div>

        <Button
          variant="outline"
          disabled={syncing}
          onClick={() => void refreshFromSupabase(true)}
          className="bg-white/10 border-white/30 text-white hover:bg-white/20 gap-2 shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          Refresh Sync
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: "Total Ambassadors", val: kpis.totalAmbassadors, icon: Users, tint: "text-blue-600 bg-blue-50" },
          { label: "Active Ambassadors", val: kpis.activeAmbassadors, icon: UserCheck, tint: "text-emerald-600 bg-emerald-50" },
          { label: "Student Registrations", val: kpis.studentRegs, icon: ClipboardCheck, tint: "text-indigo-600 bg-indigo-50" },
          { label: "Project Registrations", val: kpis.projectRegs, sub: `${kpis.pendingProjects} pending`, icon: FolderKanban, tint: "text-amber-600 bg-amber-50" },
          { label: "Certificates Issued", val: kpis.certsIssued, icon: Award, tint: "text-purple-600 bg-purple-50" },
          { label: "Pending UPI Payouts", val: kpis.pendingPayouts, icon: Wallet, tint: "text-rose-600 bg-rose-50" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label}>
              <CardContent className="p-4">
                <div className={`h-9 w-9 rounded-lg flex items-center justify-center mb-2.5 ${card.tint}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <p className="font-heading text-2xl font-extrabold text-slate-900">{card.val}</p>
                <p className="text-xs text-slate-500 font-medium">{card.label}</p>
                {card.sub && <p className="text-[11px] text-amber-600 font-semibold mt-0.5">{card.sub}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 6 Management Tabs */}
      <Tabs defaultValue="ambassadors" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1.5 bg-slate-100 p-1.5">
          <TabsTrigger value="ambassadors">Ambassadors ({state.ambassadors.length})</TabsTrigger>
          <TabsTrigger value="tasks">Task Proofs ({state.taskSubmissions.length})</TabsTrigger>
          <TabsTrigger value="referrals">Student Registrations ({state.studentReferrals.length})</TabsTrigger>
          <TabsTrigger value="projects">Project Registrations ({state.projectRegistrations.length})</TabsTrigger>
          <TabsTrigger value="certificates">Certificates ({state.certificateUnlocks.length})</TabsTrigger>
          <TabsTrigger value="payouts">UPI Payouts ({state.payoutRequests.length})</TabsTrigger>
        </TabsList>

        {/* TAB 1: AMBASSADORS */}
        <TabsContent value="ambassadors">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Ambassador Directory</CardTitle>
                <CardDescription>View QR ID Cards, LinkedIn poster proofs, points &amp; active status.</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Search name, college, ID..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 w-56"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
                  className="h-10 rounded-md border border-input bg-white px-3 text-sm"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="text-left p-3">Ambassador</th>
                    <th className="text-left p-3">Unique ID</th>
                    <th className="text-left p-3">College</th>
                    <th className="text-right p-3">Points</th>
                    <th className="text-left p-3">UPI ID</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAmbassadors.map((amb) => (
                    <tr key={amb.id}>
                      <td className="p-3">
                        <p className="font-semibold text-slate-900">{amb.fullName}</p>
                        <p className="text-xs text-slate-500">{amb.email} · {amb.mobile}</p>
                      </td>
                      <td className="p-3 font-mono text-xs font-bold text-blue-700">{amb.ambassadorCode}</td>
                      <td className="p-3 text-slate-600">{amb.college}</td>
                      <td className="p-3 text-right font-bold">{amb.points} / 120</td>
                      <td className="p-3 font-mono text-xs text-slate-600">{amb.upiId || "—"}</td>
                      <td className="p-3">
                        <Badge className={amb.status === "active" ? "bg-emerald-100 text-emerald-700 border-0" : "bg-slate-200 text-slate-600 border-0"}>
                          {amb.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right space-x-2 whitespace-nowrap">
                        <Button size="sm" variant="outline" onClick={() => setSelectedAmbassador(amb)} className="gap-1">
                          <IdCard className="h-3.5 w-3.5" /> ID / Proof
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            adminToggleAmbassadorStatus(amb.id, amb.status === "active" ? "inactive" : "active")
                          }
                        >
                          {amb.status === "active" ? "Set Inactive" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: TASK PROOFS (Tasks 1–4) */}
        <TabsContent value="tasks">
          <div className="space-y-4">
            {state.taskSubmissions.map((sub) => {
              const amb = state.ambassadors.find((a) => a.id === sub.ambassadorId);
              const def = AMBASSADOR_TASKS.find((t) => t.number === sub.taskNumber);
              return (
                <Card key={sub.id}>
                  <CardContent className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-blue-100 text-blue-700 border-0">
                          Task {sub.taskNumber} · {sub.pointsAwarded} pts
                        </Badge>
                        <Badge
                          className={
                            sub.status === "approved"
                              ? "bg-emerald-100 text-emerald-700 border-0"
                              : sub.status === "rejected"
                              ? "bg-rose-100 text-rose-700 border-0"
                              : "bg-amber-100 text-amber-800 border-0"
                          }
                        >
                          {sub.status}
                        </Badge>
                        <span className="font-semibold text-sm text-slate-900">
                          {amb?.fullName || sub.ambassadorCode}
                        </span>
                        <span className="font-mono text-xs text-slate-500">{sub.ambassadorCode}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-500">{def?.title}</p>

                      {sub.textResponse && (
                        <p className="text-sm text-slate-700 bg-slate-50 rounded-lg border border-slate-200 p-3">
                          {sub.textResponse}
                        </p>
                      )}

                      {sub.collegeAudienceCount && (
                        <p className="text-xs font-semibold text-indigo-700">
                          College Students Reached: {sub.collegeAudienceCount}
                        </p>
                      )}

                      {/* Task 2 compressed screenshot proofs */}
                      {sub.proofImages && sub.proofImages.length > 0 && (
                        <div className="flex flex-wrap gap-3 pt-1">
                          {sub.proofImages.map((img) => (
                            <div key={img.platform} className="w-32 rounded-lg border border-slate-200 overflow-hidden bg-white">
                              <img src={img.dataUrl} alt={img.platform} className="w-full h-20 object-cover" />
                              <p className="text-[10px] font-semibold p-1.5 text-center truncate">
                                {img.platform} ({img.sizeKb} KB)
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Task 3 & 4 video proof */}
                      {(sub.videoMeta || sub.externalVideoUrl) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {sub.videoMeta && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void handleOpenVideo(sub.videoMeta!.videoKey, `Task ${sub.taskNumber} — ${amb?.fullName}`)
                              }
                              className="gap-1.5"
                            >
                              <Video className="h-4 w-4 text-blue-600" />
                              Play Video ({sub.videoMeta.sizeMb} MB, {formatDuration(sub.videoMeta.durationSec)})
                            </Button>
                          )}
                          {sub.externalVideoUrl && (
                            <a
                              href={sub.externalVideoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                            >
                              Open Video Link <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                        onClick={() => {
                          adminReviewTaskSubmission(sub.id, "approved", "Approved by Admin");
                          toast.success("Submission approved.");
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                        onClick={() => {
                          adminReviewTaskSubmission(sub.id, "rejected", "Please resubmit clearer proof.");
                          toast.info("Submission rejected.");
                        }}
                      >
                        <XCircle className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* TAB 3: STUDENT REGISTRATIONS (HR & Software Internship Referrals) */}
        <TabsContent value="referrals">
          <Card>
            <CardHeader>
              <CardTitle>Student Internship Registrations</CardTitle>
              <CardDescription>
                Enrolled &amp; paid HR and Software interns referred using Ambassador Referral IDs. Software = ₹500 commission.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="text-left p-3">Student</th>
                    <th className="text-left p-3">Track</th>
                    <th className="text-left p-3">Referral Ambassador ID</th>
                    <th className="text-left p-3">Payment ID</th>
                    <th className="text-right p-3">Paid</th>
                    <th className="text-right p-3">Commission</th>
                    <th className="text-right p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.studentReferrals.map((r) => (
                    <tr key={r.id}>
                      <td className="p-3">
                        <p className="font-semibold text-slate-900">{r.studentName}</p>
                        <p className="text-xs text-slate-500">{r.studentEmail} · {r.studentMobile}</p>
                      </td>
                      <td className="p-3 uppercase font-bold text-xs">{r.programType}</td>
                      <td className="p-3 font-mono text-xs text-blue-700 font-bold">{r.ambassadorCode}</td>
                      <td className="p-3 font-mono text-xs text-slate-500">{r.paymentId}</td>
                      <td className="p-3 text-right">{formatINR(r.amountPaidInr)}</td>
                      <td className="p-3 text-right font-bold text-emerald-700">{formatINR(r.commissionInr)}</td>
                      <td className="p-3 text-right">
                        <Badge className="bg-emerald-100 text-emerald-700 border-0 capitalize">{r.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: PROJECT REGISTRATIONS (Validate & Credit ₹500 / ₹700 / ₹1,000) */}
        <TabsContent value="projects">
          <div className="space-y-4">
            {state.projectRegistrations.map((proj) => (
              <Card key={proj.id}>
                <CardContent className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-bold text-slate-900">{proj.clientOrStudentName}</span>
                      <Badge variant="outline" className="capitalize">{proj.projectType} project</Badge>
                      <Badge className="font-mono bg-blue-50 text-blue-700 border-blue-200">
                        Ref: {proj.ambassadorCode}
                      </Badge>
                      <Badge
                        className={
                          proj.status === "approved"
                            ? "bg-emerald-100 text-emerald-700 border-0"
                            : proj.status === "rejected"
                            ? "bg-rose-100 text-rose-700 border-0"
                            : "bg-amber-100 text-amber-800 border-0"
                        }
                      >
                        {proj.status}
                      </Badge>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs text-slate-600">
                      <p><strong>Mobile:</strong> {proj.mobile}</p>
                      <p><strong>Domain:</strong> {proj.domain}</p>
                      <p><strong>Duration:</strong> {proj.duration}</p>
                      <p><strong>Team:</strong> {proj.teamMembers || "—"}</p>
                    </div>
                    <p className="text-sm text-slate-700">{proj.projectDetails}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge className="bg-slate-900 text-white">Cost: {formatINR(proj.costInr)}</Badge>
                      <Badge className="bg-emerald-600 text-white">
                        Referral Reward: {formatINR(proj.commissionInr)}
                      </Badge>
                      {proj.deliverables.map((d) => (
                        <Badge key={d} variant="outline" className="text-[11px]">{d}</Badge>
                      ))}
                    </div>
                  </div>
                  {proj.status === "pending" && (
                    <div className="flex gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => handleValidateProject(proj.id, true)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Validate &amp; Credit {formatINR(proj.commissionInr)}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleValidateProject(proj.id, false)}
                        className="text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 5: CERTIFICATE MANAGEMENT */}
        <TabsContent value="certificates">
          <Card>
            <CardHeader>
              <CardTitle>Certificate Management</CardTitle>
              <CardDescription>Verify LinkedIn post proofs submitted to unlock milestone certificates.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="text-left p-3">Certificate Code</th>
                    <th className="text-left p-3">Ambassador</th>
                    <th className="text-left p-3">Milestone</th>
                    <th className="text-left p-3">LinkedIn Proof</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.certificateUnlocks.map((cert) => {
                    const amb = state.ambassadors.find((a) => a.id === cert.ambassadorId);
                    return (
                      <tr key={cert.id}>
                        <td className="p-3 font-mono text-xs font-bold">{cert.certificateCode}</td>
                        <td className="p-3">{amb?.fullName || cert.ambassadorCode}</td>
                        <td className="p-3">Milestone {cert.milestoneNumber}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            {cert.linkedinProofDataUrl && (
                              <img src={cert.linkedinProofDataUrl} alt="Proof" className="h-9 w-9 rounded object-cover border" />
                            )}
                            {cert.linkedinPostUrl ? (
                              <a href={cert.linkedinPostUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1">
                                Post Link <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-xs text-slate-500">{cert.linkedinProofSizeKb} KB proof</span>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge className={cert.status === "verified" ? "bg-emerald-100 text-emerald-700 border-0" : cert.status === "rejected" ? "bg-rose-100 text-rose-700 border-0" : "bg-blue-100 text-blue-700 border-0"}>
                            {cert.status}
                          </Badge>
                        </td>
                        <td className="p-3 text-right space-x-2 whitespace-nowrap">
                          <Button size="sm" variant="outline" onClick={() => adminVerifyCertificate(cert.id, "verified")}>
                            Verify
                          </Button>
                          {amb && (
                            <Button
                              size="sm"
                              onClick={() => void downloadMilestoneCertificatePdf(amb, cert.milestoneNumber)}
                              className="bg-slate-900 text-white gap-1"
                            >
                              <Download className="h-3.5 w-3.5" /> PDF
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 6: UPI PAYOUTS (10-Day Processing) */}
        <TabsContent value="payouts">
          <Card>
            <CardHeader>
              <CardTitle>UPI Payout Requests (10-Day Cycle)</CardTitle>
              <CardDescription>Verify UPI ID &amp; update status so ambassadors track payouts live in their dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="text-left p-3">Ambassador</th>
                    <th className="text-left p-3">UPI ID</th>
                    <th className="text-right p-3">Amount</th>
                    <th className="text-left p-3">Due By (10 Days)</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3">Process</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.payoutRequests.map((pay) => (
                    <tr key={pay.id}>
                      <td className="p-3">
                        <p className="font-semibold text-slate-900">{pay.ambassadorName}</p>
                        <p className="text-xs font-mono text-slate-500">{pay.ambassadorCode}</p>
                      </td>
                      <td className="p-3 font-mono text-xs font-bold text-slate-800">{pay.upiId}</td>
                      <td className="p-3 text-right font-extrabold text-emerald-700">{formatINR(pay.amountInr)}</td>
                      <td className="p-3 text-xs">{pay.expectedPayoutDate}</td>
                      <td className="p-3">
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
                      <td className="p-3 text-right">
                        {pay.status === "paid" ? (
                          <span className="text-xs font-mono text-slate-500">{pay.transactionRef || "Paid"}</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <Input
                              placeholder="UTR / Txn Ref"
                              value={txRefs[pay.id] || ""}
                              onChange={(e) => setTxRefs({ ...txRefs, [pay.id]: e.target.value })}
                              className="h-8 w-32 text-xs"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                updatePayoutStatus(pay.id, "processing", txRefs[pay.id] || "");
                                toast.info("Marked processing.");
                              }}
                            >
                              Process
                            </Button>
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                              onClick={() => {
                                updatePayoutStatus(pay.id, "paid", txRefs[pay.id] || `UPI-${Date.now().toString().slice(-6)}`);
                                toast.success("Payout marked PAID!");
                              }}
                            >
                              <IndianRupee className="h-3.5 w-3.5" /> Paid
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Ambassador ID Card & Poster Proof Modal */}
      <Dialog open={Boolean(selectedAmbassador)} onOpenChange={(o) => !o && setSelectedAmbassador(null)}>
        <DialogContent className="max-w-2xl">
          {selectedAmbassador && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedAmbassador.fullName} — {selectedAmbassador.ambassadorCode}</DialogTitle>
                <DialogDescription>{selectedAmbassador.college} · {selectedAmbassador.department}</DialogDescription>
              </DialogHeader>
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <p className="text-xs font-bold mb-2">Sharp QR ID Card</p>
                  {idCardModalUrl && (
                    <img src={idCardModalUrl} alt="ID Card" className="w-full rounded-xl border" />
                  )}
                </div>
                <div className="space-y-3">
                  <p className="text-xs font-bold">LinkedIn Poster Proof</p>
                  {selectedAmbassador.posterProofDataUrl ? (
                    <img src={selectedAmbassador.posterProofDataUrl} alt="Poster proof" className="w-full rounded-xl border max-h-64 object-cover" />
                  ) : (
                    <div className="rounded-xl border border-dashed p-6 text-center text-xs text-slate-500">
                      <Eye className="h-5 w-5 mx-auto mb-1 text-slate-300" />
                      No poster proof uploaded yet.
                    </div>
                  )}
                  {selectedAmbassador.posterLinkedinUrl && (
                    <a
                      href={selectedAmbassador.posterLinkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                    >
                      View LinkedIn Post <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Video Playback Modal */}
      <Dialog open={Boolean(videoModalUrl)} onOpenChange={(o) => !o && setVideoModalUrl(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{videoModalTitle}</DialogTitle>
            <DialogDescription>Uploaded video proof played directly from minimal storage.</DialogDescription>
          </DialogHeader>
          {videoModalUrl && (
            <video src={videoModalUrl} controls className="w-full rounded-xl bg-black max-h-[60vh]" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminAmbassadorsPage;
