import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  IndianRupee,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllProjectPortalAccounts,
  getProjectCategoryMeta,
  PROJECT_ACCOUNTS_UPDATED_EVENT,
  updateProjectAccountStatus,
  type ProjectLoginCategory,
  type ProjectPortalAccount,
} from "@/lib/projectAccountsStore";
import {
  fetchAllStudentProjects,
  getStudentProjectPaymentProofUrl,
  STUDENT_PROJECTS_UPDATED_EVENT,
} from "@/lib/studentProjectsStore";
import type { HrStudentProject } from "@/types/internship";

type AdminStudentProject = HrStudentProject & {
  payment_proof_signed_url?: string | null;
  advance_proof_signed_url?: string | null;
  balance_proof_signed_url?: string | null;
};

const categoryBadge = (category: ProjectLoginCategory) => {
  const meta = getProjectCategoryMeta(category);
  switch (category) {
    case "student":
      return (
        <Badge className="bg-primary/10 text-primary border-primary/20 gap-1">
          <GraduationCap className="h-3 w-3" /> {meta.shortLabel}
        </Badge>
      );
    case "client":
      return (
        <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 gap-1">
          <Briefcase className="h-3 w-3" /> {meta.shortLabel}
        </Badge>
      );
    case "company":
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1">
          <Building2 className="h-3 w-3" /> {meta.shortLabel}
        </Badge>
      );
  }
};

const AdminProjectDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<ProjectPortalAccount[]>([]);
  const [studentProjects, setStudentProjects] = useState<AdminStudentProject[]>([]);
  const [search, setSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProjectLoginCategory>("all");

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const queuedRefreshRef = useRef(false);
  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (inFlightRef.current) {
      queuedRefreshRef.current = true;
      return;
    }

    inFlightRef.current = true;
    if (!silent && !hasLoadedRef.current) {
      setLoading(true);
    }

    try {
      const [accList, prjList] = await Promise.all([
        fetchAllProjectPortalAccounts(),
        fetchAllStudentProjects(),
      ]);

      const enrichedProjects = await Promise.all(
        prjList.map(async (project) => {
          const [paymentSigned, advanceSigned, balanceSigned] = await Promise.all([
            getStudentProjectPaymentProofUrl(project.payment_proof_url).catch(() => null),
            getStudentProjectPaymentProofUrl(project.advance_proof_url).catch(() => null),
            getStudentProjectPaymentProofUrl(project.balance_proof_url).catch(() => null),
          ]);
          return {
            ...project,
            payment_proof_signed_url: paymentSigned,
            advance_proof_signed_url: advanceSigned,
            balance_proof_signed_url: balanceSigned,
          };
        }),
      );

      if (!mountedRef.current) return;
      setAccounts(accList);
      setStudentProjects(enrichedProjects);
      hasLoadedRef.current = true;
    } catch {
      if (mountedRef.current && !hasLoadedRef.current) {
        toast.error("Unable to load latest project records. Showing cached entries if available.");
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
        if (queuedRefreshRef.current) {
          queuedRefreshRef.current = false;
          void loadData({ silent: true });
        }
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadData();
    const onRefresh = () => void loadData({ silent: true });
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === "aadhyra_project_portal_accounts_v1" ||
        event.key === "aadhyra_hr_student_projects_v1"
      ) {
        onRefresh();
      }
    };
    window.addEventListener(PROJECT_ACCOUNTS_UPDATED_EVENT, onRefresh);
    window.addEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onRefresh);
    window.addEventListener("storage", onStorage);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(PROJECT_ACCOUNTS_UPDATED_EVENT, onRefresh);
      window.removeEventListener(STUDENT_PROJECTS_UPDATED_EVENT, onRefresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadData]);

  const toggleAccountStatus = async (acc: ProjectPortalAccount) => {
    const nextStatus = acc.status === "active" ? "suspended" : "active";
    try {
      await updateProjectAccountStatus(acc.project_account_id, nextStatus);
      toast.success(`${acc.project_account_id} marked ${nextStatus}.`);
      await loadData({ silent: true });
    } catch {
      toast.error(`Failed updating status for ${acc.project_account_id}.`);
    }
  };

  const studentAccounts = accounts.filter((a) => a.category === "student");
  const clientAccounts = accounts.filter((a) => a.category === "client");
  const companyAccounts = accounts.filter((a) => a.category === "company");

  const filteredAccounts = accounts.filter((acc) => {
    const matchesCat = categoryFilter === "all" || acc.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      acc.project_account_id.toLowerCase().includes(q) ||
      acc.full_name.toLowerCase().includes(q) ||
      acc.email.toLowerCase().includes(q) ||
      (acc.organization || "").toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const filteredProjects = studentProjects.filter((project) => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return true;
    return [
      project.project_code,
      project.project_portal_account_id,
      project.project_portal_user_id,
      project.student_user_id,
      project.hr_reference_id,
      project.hr_intern_id,
      project.hr_intern_name,
      project.hr_contact_email,
      project.student_name,
      project.contact_name,
      project.contact_email,
      project.mobile,
      project.project_title,
    ].some((value) => (value || "").toLowerCase().includes(q));
  });

  const paidRevenue = studentProjects.reduce(
    (sum, p) =>
      sum +
      (p.advance_paid_at ? p.advance_amount_inr : 0) +
      (p.balance_paid_at ? p.balance_amount_inr : 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold">Project Dashboard for Admin</h2>
          <p className="text-sm text-muted-foreground">
            Track Student (STP), Client (CLP), and Company (CMP) project logins, unique IDs, and HR Task 4 project payments.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Supabase Synced Registry
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="shadow-card">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> Total Project Logins
            </p>
            <p className="text-2xl font-bold mt-1">{accounts.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card border-primary/25">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <GraduationCap className="h-3.5 w-3.5 text-primary" /> Student Logins (STP)
            </p>
            <p className="text-2xl font-bold text-primary mt-1">{studentAccounts.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card border-sky-500/25">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Briefcase className="h-3.5 w-3.5 text-sky-600" /> Client Logins (CLP)
            </p>
            <p className="text-2xl font-bold text-sky-600 mt-1">{clientAccounts.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card border-amber-500/25">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5 text-amber-600" /> Company Logins (CMP)
            </p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{companyAccounts.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-card border-healthcare/25 bg-healthcare/5">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <IndianRupee className="h-3.5 w-3.5 text-healthcare" /> Collected Project Fees
            </p>
            <p className="text-2xl font-bold text-healthcare mt-1">
              ₹{paidRevenue.toLocaleString("en-IN")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="accounts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="accounts">Project Login IDs ({accounts.length})</TabsTrigger>
          <TabsTrigger value="student-projects">HR Task 4 Projects ({studentProjects.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">Registered Project Portal Accounts</CardTitle>
                  <CardDescription>
                    Every Student, Client, and Company login receives a separate sequential ID (`STP-001`, `CLP-001`, `CMP-001`).
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(["all", "student", "client", "company"] as const).map((cat) => (
                    <Button
                      key={cat}
                      size="sm"
                      variant={categoryFilter === cat ? "default" : "outline"}
                      onClick={() => setCategoryFilter(cat)}
                      className="capitalize text-xs"
                    >
                      {cat === "all"
                        ? "All"
                        : cat === "student"
                        ? "Student (STP)"
                        : cat === "client"
                        ? "Client (CLP)"
                        : "Company (CMP)"}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="relative pt-2 max-w-sm">
                <Search className="h-4 w-4 absolute left-3 top-5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by ID (STP-001), name, or email..."
                  className="pl-9"
                />
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredAccounts.length === 0 ? (
                <p className="text-center py-8 text-sm text-muted-foreground">
                  No project portal logins found for this filter yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project ID</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Mobile</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last Login</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAccounts.map((acc) => (
                        <TableRow key={acc.project_account_id}>
                          <TableCell className="font-mono font-bold text-primary">
                            {acc.project_account_id}
                          </TableCell>
                          <TableCell>{categoryBadge(acc.category)}</TableCell>
                          <TableCell className="font-medium">{acc.full_name}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{acc.email}</TableCell>
                          <TableCell className="text-xs">{acc.mobile || "-"}</TableCell>
                          <TableCell>
                            <Badge
                              className={acc.status === "active" ? "bg-healthcare text-white" : ""}
                              variant={acc.status === "active" ? "default" : "destructive"}
                            >
                              {acc.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(acc.last_login_at).toLocaleString("en-IN")}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void toggleAccountStatus(acc)}
                            >
                              {acc.status === "active" ? "Suspend" : "Activate"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="student-projects">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Layers className="h-5 w-5 text-primary" /> HR Task 4 — Student, Client &amp; Company Projects
              </CardTitle>
              <CardDescription>
                Search by project login ID (STP/CLP/CMP), project code, HR login ID/email, or project details. Payment proofs and review status stay with each record.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative mb-4 max-w-lg">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Search STP-001, STP-01-2026, HR ID/email, contact, or title" className="pl-9" />
              </div>
              {filteredProjects.length === 0 ? (
                <p className="text-center py-8 text-sm text-muted-foreground">
                  {studentProjects.length ? "No projects match this search." : "No HR Task 4 projects registered yet."}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project Code</TableHead>
                        <TableHead>Login ID / Category</TableHead>
                        <TableHead>Student / Client / Company</TableHead>
                        <TableHead>Project Title</TableHead>
                        <TableHead>Total Fee</TableHead>
                        <TableHead>Payments / Proofs</TableHead>
                        <TableHead>Work Status</TableHead>
                        <TableHead>HR Login / ID</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProjects.map((sp) => (
                        <TableRow key={sp.id}>
                          <TableCell className="font-mono text-xs font-semibold text-primary">
                            {sp.project_code}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono font-semibold">{sp.project_portal_account_id || "Not linked"}</span><br />
                            <span className="capitalize text-muted-foreground">{sp.project_category === "individual_client" ? "Client" : sp.project_category === "company" ? "Company" : "Student"}</span>
                          </TableCell>
                          <TableCell className="font-medium">
                            {sp.contact_name || sp.student_name}
                            {sp.mobile && <p className="text-xs text-muted-foreground">{sp.mobile}</p>}
                          </TableCell>
                          <TableCell className="text-sm">
                            {sp.project_title}
                            {sp.project_description && <p className="max-w-[260px] truncate text-xs text-muted-foreground">{sp.project_description}</p>}
                          </TableCell>
                          <TableCell className="font-semibold">
                            ₹{sp.amount_inr.toLocaleString("en-IN")}
                          </TableCell>
                          <TableCell className="space-y-1">
                            <Badge variant={sp.payment_status === "fully_paid" ? "default" : "outline"} className="capitalize">{sp.payment_status.replace(/_/g, " ")}</Badge>
                            {sp.advance_amount_inr > 0 && <p className="text-xs text-muted-foreground">₹{sp.advance_amount_inr.toLocaleString("en-IN")} advance · ₹{sp.balance_amount_inr.toLocaleString("en-IN")} balance</p>}
                            <div className="flex flex-col items-start gap-1 pt-1">
                              {sp.payment_proof_signed_url && <a className="flex items-center gap-1 text-xs text-primary hover:underline" href={sp.payment_proof_signed_url} target="_blank" rel="noreferrer"><ExternalLink className="h-3 w-3" /> Full proof</a>}
                              {sp.advance_proof_signed_url && <a className="flex items-center gap-1 text-xs text-primary hover:underline" href={sp.advance_proof_signed_url} target="_blank" rel="noreferrer"><ExternalLink className="h-3 w-3" /> Advance proof</a>}
                              {sp.balance_proof_signed_url && <a className="flex items-center gap-1 text-xs text-primary hover:underline" href={sp.balance_proof_signed_url} target="_blank" rel="noreferrer"><ExternalLink className="h-3 w-3" /> Balance proof</a>}
                            </div>
                          </TableCell>
                          <TableCell className="capitalize text-xs">{(sp.work_status || "not_started").replace(/_/g, " ")}</TableCell>
                          <TableCell className="text-xs">
                            {sp.hr_intern_name || "-"}<br />
                            <span className="font-mono text-muted-foreground">{sp.hr_reference_id || sp.hr_intern_id || "-"}</span>
                            {sp.hr_contact_email && <p className="text-muted-foreground">{sp.hr_contact_email}</p>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminProjectDashboard;
