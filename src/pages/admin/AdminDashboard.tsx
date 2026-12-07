import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchStats();
    void fetchApplications();
  }, []);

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
    </div>
  );
};

export default AdminDashboard;
