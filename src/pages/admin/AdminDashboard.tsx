import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
import { countUploadedProofs, fetchInternEnrollmentDocumentsByProgram } from "@/lib/internProofs";
import { InternProofsDialog, type InternProofsViewerTarget } from "@/components/admin/InternProofsDialog";
import { AMBASSADOR_LEADER_QUOTE, loadAmbassadorState } from "@/lib/ambassadorStore";
import type { InternEnrollmentDocumentsRecord, InternshipRecord } from "@/types/internship";
import {
  Users,
  BookOpen,
  CreditCard,
  Award,
  ClipboardCheck,
  TrendingUp,
  UserCheck,
  Code2,
  ArrowRight,
  Eye,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface DashboardStats {
  totalStudents: number;
  totalCourses: number;
  totalPayments: number;
  totalCertificates: number;
  totalInterviews: number;
  passedInterviews: number;
  hrInterns: number;
  softwareInterns: number;
  pendingCandidates: number;
}

interface ApplicationRow {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  course: string;
  vertical: string;
  status: string;
  created_at: string;
}

const AdminDashboard = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalCourses: 0,
    totalPayments: 0,
    totalCertificates: 0,
    totalInterviews: 0,
    passedInterviews: 0,
    hrInterns: 0,
    softwareInterns: 0,
    pendingCandidates: 0,
  });
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [enrollmentDocs, setEnrollmentDocs] = useState<InternEnrollmentDocumentsRecord[]>([]);
  const [internCodeByUserProgram, setInternCodeByUserProgram] = useState<Record<string, string>>({});
  const [proofTrackFilter, setProofTrackFilter] = useState<"all" | "hr" | "software">("all");
  const [viewerTarget, setViewerTarget] = useState<InternProofsViewerTarget | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchStats();
    void fetchApplications();
    void fetchEnrollmentProofs();
  }, []);

  const fetchEnrollmentProofs = async () => {
    const [docs, { data: internships }] = await Promise.all([
      fetchInternEnrollmentDocumentsByProgram(),
      untypedSupabase.from("internships").select("user_id, program_type, intern_code"),
    ]);
    setEnrollmentDocs(docs);
    const codeMap: Record<string, string> = {};
    for (const row of (internships || []) as Pick<InternshipRecord, "user_id" | "program_type" | "intern_code">[]) {
      if (row.user_id && row.program_type && row.intern_code) {
        codeMap[`${row.user_id}:${row.program_type}`] = row.intern_code;
      }
    }
    setInternCodeByUserProgram(codeMap);
  };

  const fetchStats = async () => {
    try {
      const [
        studentsRes,
        coursesRes,
        paymentsRes,
        certificatesRes,
        interviewsRes,
        passedRes,
        hrRes,
        swRes,
        candRes,
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("courses").select("id", { count: "exact", head: true }),
        supabase.from("course_payments").select("amount").in("status", ["success", "completed"]),
        supabase.from("certificates").select("id", { count: "exact", head: true }),
        supabase.from("interview_attempts").select("id", { count: "exact", head: true }),
        supabase.from("interview_attempts").select("id", { count: "exact", head: true }).eq("passed", true),
        untypedSupabase.from("internships").select("id", { count: "exact", head: true }).eq("program_type", "hr"),
        untypedSupabase.from("internships").select("id", { count: "exact", head: true }).eq("program_type", "software"),
        untypedSupabase.from("candidates").select("id", { count: "exact", head: true }).eq("verification_status", "submitted"),
      ]);

      const totalPaymentAmount = paymentsRes.data?.reduce((sum, p) => sum + (p.amount || 0), 0) || 0;

      setStats({
        totalStudents: studentsRes.count || 0,
        totalCourses: coursesRes.count || 0,
        totalPayments: totalPaymentAmount,
        totalCertificates: certificatesRes.count || 0,
        totalInterviews: interviewsRes.count || 0,
        passedInterviews: passedRes.count || 0,
        hrInterns: hrRes.count || 0,
        softwareInterns: swRes.count || 0,
        pendingCandidates: candRes.count || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchApplications = async () => {
    const { data, error } = await supabase
      .from("applications")
      .select("id, full_name, phone, email, course, vertical, status, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    if (!error && data) setApplications(data as ApplicationRow[]);
  };

  const statCards = [
    { title: "HR Interns (30D)", value: stats.hrInterns, icon: UserCheck, color: "text-hr", bgColor: "bg-hr/10" },
    { title: "Software Interns (6M)", value: stats.softwareInterns, icon: Code2, color: "text-tech", bgColor: "bg-tech/10" },
    { title: "Pending HR Candidates", value: stats.pendingCandidates, icon: ClipboardCheck, color: "text-accent", bgColor: "bg-accent/10" },
    { title: "Total Students", value: stats.totalStudents, icon: Users, color: "text-blue-500", bgColor: "bg-blue-500/10" },
    { title: "Active Courses", value: stats.totalCourses, icon: BookOpen, color: "text-green-500", bgColor: "bg-green-500/10" },
    { title: "Verified Revenue", value: `₹${stats.totalPayments.toLocaleString("en-IN")}`, icon: CreditCard, color: "text-yellow-600", bgColor: "bg-yellow-500/10" },
    { title: "Certificates Issued", value: stats.totalCertificates, icon: Award, color: "text-purple-500", bgColor: "bg-purple-500/10" },
    { title: "Total Interviews", value: stats.totalInterviews, icon: ClipboardCheck, color: "text-orange-500", bgColor: "bg-orange-500/10" },
    {
      title: "Interview Pass Rate",
      value: stats.totalInterviews > 0 ? `${Math.round((stats.passedInterviews / stats.totalInterviews) * 100)}%` : "0%",
      icon: TrendingUp,
      color: "text-teal-500",
      bgColor: "bg-teal-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Admin Control Center</h2>
        <p className="text-muted-foreground">Centralized HR, Software Internship, Payment, Training & Verification Operations</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.title} className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{loading ? "..." : stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Quick Management Modules</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "HR Interns", to: "/admin/hr" },
            { label: "Software Interns", to: "/admin/software" },
            { label: "Recruitment & Task Approvals", to: "/admin/recruitment" },
            { label: "Interviewers & Clients", to: "/admin/partners" },
            { label: "Trainers, Sessions & Attendance", to: "/admin/training" },
            { label: "Project Verification", to: "/admin/projects" },
            { label: "Payments & Invoices", to: "/admin/payments" },
            { label: "Google Sheets & Reports", to: "/admin/sheets" },
          ].map((link) => (
            <Button key={link.to} variant="outline" asChild className="justify-between">
              <Link to={link.to}>
                <span className="truncate">{link.label}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Uploaded Intern Enrollment Proofs ({enrollmentDocs.filter((d) => proofTrackFilter === "all" || d.program_type === proofTrackFilter).length})
            </CardTitle>
            <div className="flex gap-1.5">
              {(["all", "hr", "software"] as const).map((track) => (
                <Button
                  key={track}
                  type="button"
                  size="sm"
                  variant={proofTrackFilter === track ? "default" : "outline"}
                  onClick={() => setProofTrackFilter(track)}
                >
                  {track === "all" ? "All Tracks" : track === "hr" ? "HR" : "Software"}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {(() => {
            const visibleProofs = enrollmentDocs.filter(
              (d) => proofTrackFilter === "all" || d.program_type === proofTrackFilter,
            );
            if (visibleProofs.length === 0) {
              return (
                <p className="text-muted-foreground text-sm">
                  No {proofTrackFilter === "all" ? "intern" : proofTrackFilter.toUpperCase()} enrollment proofs uploaded yet.
                </p>
              );
            }
            return (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Intern</th>
                      <th className="py-2 pr-4 font-medium">Track &amp; ID</th>
                      <th className="py-2 pr-4 font-medium">Proofs Uploaded</th>
                      <th className="py-2 pr-4 font-medium">Updated</th>
                      <th className="py-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProofs.map((doc) => {
                      const internCode = internCodeByUserProgram[`${doc.user_id}:${doc.program_type}`] || null;
                      const count = countUploadedProofs(doc);
                      return (
                        <tr key={doc.id} className="border-b last:border-0">
                          <td className="py-2.5 pr-4">
                            <div className="font-medium">{doc.full_name || "Intern"}</div>
                            <div className="text-xs text-muted-foreground">
                              {doc.email || "-"} · {doc.mobile || "-"}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4">
                            <Badge variant="secondary" className="uppercase mr-2">{doc.program_type}</Badge>
                            <span className="font-mono text-xs">{internCode || "Pending"}</span>
                          </td>
                          <td className="py-2.5 pr-4">
                            <Badge className={count === 4 ? "bg-healthcare text-white" : ""} variant={count === 4 ? "default" : "outline"}>
                              {count}/4 (Aadhaar, Resume, Photo, PAN)
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                            {new Date(doc.updated_at).toLocaleString("en-IN")}
                          </td>
                          <td className="py-2.5 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="gap-1.5"
                              onClick={() => {
                                setViewerTarget({
                                  internCode,
                                  fullName: doc.full_name || "Intern",
                                  email: doc.email,
                                  mobile: doc.mobile,
                                  qualification: doc.qualification,
                                  programType: doc.program_type,
                                  college: doc.college,
                                  city: doc.city,
                                  bloodGroup: doc.blood_group,
                                  address: doc.address,
                                  docs: doc,
                                });
                                setViewerOpen(true);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5" /> View Proofs
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Ambassador Program Portal Quick Access */}
      {(() => {
        const ambState = loadAmbassadorState();
        const totalAmb = ambState.ambassadors.length;
        const activeAmb = ambState.ambassadors.filter((a) => a.status === "active").length;
        const pendingProj = ambState.projectRegistrations.filter((p) => p.status === "pending").length;
        return (
          <Card className="border-primary/20 bg-gradient-to-r from-[#0F1E5A] to-[#2563EB] text-white shadow-card">
            <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-amber-400/20 text-amber-300 border-amber-300/40">
                    Ambassador Program Portal
                  </Badge>
                  <span className="text-xs text-blue-100">
                    {totalAmb} Total · {activeAmb} Active · {pendingProj} Projects Pending
                  </span>
                </div>
                <p className="text-sm italic text-white/95">“{AMBASSADOR_LEADER_QUOTE}”</p>
              </div>
              <Button asChild className="bg-white text-[#0F1E5A] hover:bg-blue-50 font-semibold shrink-0 gap-2">
                <Link to="/admin/ambassadors">
                  Open Ambassador Portal <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        );
      })()}

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Recent Apply Now Submissions</CardTitle>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <p className="text-muted-foreground text-sm">No applications yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Contact</th>
                    <th className="py-2 pr-4 font-medium">Course</th>
                    <th className="py-2 pr-4 font-medium">Vertical</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((a) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{a.full_name}</td>
                      <td className="py-2 pr-4">
                        <div>{a.email}</div>
                        <div className="text-xs text-muted-foreground">{a.phone}</div>
                      </td>
                      <td className="py-2 pr-4">{a.course}</td>
                      <td className="py-2 pr-4"><Badge variant="secondary">{a.vertical}</Badge></td>
                      <td className="py-2 pr-4"><Badge>{a.status}</Badge></td>
                      <td className="py-2 text-muted-foreground text-xs">{new Date(a.created_at).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <InternProofsDialog
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        target={viewerTarget}
      />
    </div>
  );
};

export default AdminDashboard;
