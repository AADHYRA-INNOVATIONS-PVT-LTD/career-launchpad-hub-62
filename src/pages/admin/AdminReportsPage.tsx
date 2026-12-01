import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Loader2, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { exportRowsToCsv, untypedSupabase } from "@/lib/internshipDb";
import { downloadReportPdf } from "@/lib/pdfGenerators";
import type { AuditLogRecord } from "@/types/internship";

const AdminReportsPage = () => {
  const [loading, setLoading] = useState(true);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await untypedSupabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      setAuditLogs((data || []) as AuditLogRecord[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const exportEntity = async (entity: "enrollments" | "payments" | "candidates" | "certificates", format: "csv" | "pdf") => {
    setExporting(`${entity}-${format}`);
    try {
      if (entity === "enrollments") {
        const { data } = await untypedSupabase.from("internships").select("intern_code, program_type, status, start_date, end_date, stipend_status");
        const headers = ["Intern Code", "Program", "Status", "Start Date", "End Date", "Stipend Status"];
        const rows = (data || []).map((r: Record<string, string>) => [r.intern_code || "-", r.program_type || "-", r.status, r.start_date || "-", r.end_date || "-", r.stipend_status || "-"]);
        if (format === "csv") exportRowsToCsv(headers, rows, "intern_enrollments");
        else downloadReportPdf("Internship Enrollments Report", headers, rows, "intern_enrollments");
      } else if (entity === "payments") {
        const { data } = await supabase.from("course_payments").select("id, amount, status, razorpay_order_id, razorpay_payment_id, created_at");
        const headers = ["ID", "Amount INR", "Status", "Order ID", "Payment ID", "Date"];
        const rows = (data || []).map((r) => [r.id, r.amount, r.status, r.razorpay_order_id || "-", r.razorpay_payment_id || "-", r.created_at]);
        if (format === "csv") exportRowsToCsv(headers, rows, "payments_report");
        else downloadReportPdf("Payments Report", headers, rows, "payments_report");
      } else if (entity === "candidates") {
        const { data } = await untypedSupabase.from("candidates").select("full_name, email, phone, task_number, candidate_type, verification_status, created_at");
        const headers = ["Name", "Email", "Phone", "Task #", "Type", "Status", "Submitted"];
        const rows = (data || []).map((r: Record<string, string | number>) => [r.full_name, r.email, r.phone, r.task_number, r.candidate_type, r.verification_status, r.created_at]);
        if (format === "csv") exportRowsToCsv(headers, rows, "hr_candidates_report");
        else downloadReportPdf("HR Recruitment Candidates Report", headers, rows, "hr_candidates_report");
      } else {
        const { data } = await supabase.from("certificates").select("certificate_id, certificate_type, issue_date, verified");
        const headers = ["Certificate ID", "Type", "Issue Date", "Verified"];
        const rows = (data || []).map((r) => [r.certificate_id, r.certificate_type, r.issue_date, r.verified ? "Yes" : "No"]);
        if (format === "csv") exportRowsToCsv(headers, rows, "certificates_report");
        else downloadReportPdf("Certificates Report", headers, rows, "certificates_report");
      }
      toast.success(`Exported ${entity} (${format.toUpperCase()})`);
    } finally {
      setExporting(null);
    }
  };

  const filteredLogs = auditLogs.filter(
    (l) =>
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Reports, Exports & Audit Logs</h2>
        <p className="text-muted-foreground text-sm">Download operational CSV/PDF reports and inspect security audit logs</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { key: "enrollments" as const, title: "Intern Enrollments", desc: "HR & Software cohorts" },
          { key: "payments" as const, title: "Payments & Orders", desc: "Razorpay verified ledger" },
          { key: "candidates" as const, title: "HR Candidates", desc: "Task 1 & Task 2 submissions" },
          { key: "certificates" as const, title: "Certificates", desc: "Issued & verified IDs" },
        ].map((item) => (
          <Card key={item.key} className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{item.title}</CardTitle>
              <CardDescription className="text-xs">{item.desc}</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" disabled={!!exporting} onClick={() => exportEntity(item.key, "csv")}>
                <Download className="h-3.5 w-3.5 mr-1" /> CSV
              </Button>
              <Button size="sm" className="flex-1" disabled={!!exporting} onClick={() => exportEntity(item.key, "pdf")}>
                <Download className="h-3.5 w-3.5 mr-1" /> PDF
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" /> Audit Logs ({filteredLogs.length})
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Filter action or entity..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
          ) : filteredLogs.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">No audit logs recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Entity ID</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell><Badge variant="outline">{log.action}</Badge></TableCell>
                    <TableCell className="text-sm">{log.entity_type}</TableCell>
                    <TableCell className="font-mono text-xs">{log.entity_id || "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {log.new_data ? JSON.stringify(log.new_data) : "-"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(log.created_at).toLocaleString("en-IN")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminReportsPage;
