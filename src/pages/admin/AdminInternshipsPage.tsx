import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Award, CheckCircle2, Download, Eye, FileText, IdCard, Loader2, Search, ShieldCheck, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { exportRowsToCsv, untypedSupabase } from "@/lib/internshipDb";
import { countUploadedProofs, fetchInternEnrollmentDocumentsByProgram } from "@/lib/internProofs";
import { InternProofsDialog, type InternProofsViewerTarget } from "@/components/admin/InternProofsDialog";
import { downloadCertificatePdf, downloadIdCardPdf, downloadOfferLetterPdf, downloadReportPdf } from "@/lib/pdfGenerators";
import type { InternEnrollmentDocumentsRecord, InternshipRecord, ProgramType, TrainerRecord } from "@/types/internship";

interface AdminInternRow extends InternshipRecord {
  profile_name: string;
  profile_mobile: string | null;
  profile_qualification?: string | null;
  enrollment_docs: InternEnrollmentDocumentsRecord | null;
}

const AdminInternshipsPage = ({ programType }: { programType: ProgramType }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AdminInternRow[]>([]);
  const [trainers, setTrainers] = useState<TrainerRecord[]>([]);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewerTarget, setViewerTarget] = useState<InternProofsViewerTarget | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  const isHr = programType === "hr";
  const pageTitle = isHr ? "HR Internship Management" : "Software Internship Management";
  const pageSubtitle = isHr
    ? "Manage HR interns, uploaded KYC proofs, HR Intern IDs, stipend/FTE eligibility & credentials"
    : "Manage Software interns, uploaded KYC proofs, Software Intern IDs, trainer assignments & completion";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: interns }, { data: profiles }, { data: trainerRows }, docRows] = await Promise.all([
        untypedSupabase
          .from("internships")
          .select("*, trainer:trainers(*)")
          .eq("program_type", programType)
          .order("created_at", { ascending: false }),
        supabase.from("profiles").select("user_id, full_name, mobile, qualification"),
        untypedSupabase.from("trainers").select("*").eq("is_active", true).order("full_name"),
        fetchInternEnrollmentDocumentsByProgram(programType),
      ]);

      const merged = ((interns || []) as InternshipRecord[]).map((intern) => {
        const p = profiles?.find((pr) => pr.user_id === intern.user_id);
        const docs =
          docRows.find((d) => d.internship_id === intern.id) ||
          docRows.find((d) => d.user_id === intern.user_id) ||
          null;
        return {
          ...intern,
          profile_name: docs?.full_name || p?.full_name || "Intern",
          profile_mobile: docs?.mobile || p?.mobile || null,
          profile_qualification: docs?.qualification || p?.qualification || null,
          enrollment_docs: docs,
        };
      });
      setRows(merged);
      setTrainers((trainerRows || []) as TrainerRecord[]);
    } finally {
      setLoading(false);
    }
  }, [programType]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateInternField = async (internId: string, patch: Record<string, unknown>, auditAction: string) => {
    setBusyId(internId);
    try {
      const { error } = await untypedSupabase.from("internships").update(patch).eq("id", internId);
      if (error) throw error;
      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: auditAction,
        entity_type: "internships",
        entity_id: internId,
        new_data: patch,
      });
      toast.success("Intern record updated.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  const issueCertificate = async (row: AdminInternRow) => {
    setBusyId(row.id);
    try {
      const certId = `ADH-CERT-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      const { error: certErr } = await untypedSupabase.from("certificates").insert({
        user_id: row.user_id,
        course_id: row.course_id,
        internship_id: row.id,
        program_type: programType,
        certificate_type: "internship",
        certificate_id: certId,
        verified: true,
      });
      if (certErr) throw certErr;

      await untypedSupabase.from("intern_documents").insert({
        user_id: row.user_id,
        internship_id: row.id,
        doc_type: "certificate",
        doc_number: certId,
        title: `${isHr ? "HR" : "Software"} Internship Completion Certificate`,
        metadata: { intern_code: row.intern_code },
      });

      await untypedSupabase
        .from("internships")
        .update({ status: "completed", completion_percentage: 100 })
        .eq("id", row.id);

      await untypedSupabase.from("audit_logs").insert({
        actor_id: user?.id ?? null,
        action: "certificate_issued",
        entity_type: "certificates",
        entity_id: certId,
        new_data: { user_id: row.user_id, program_type: programType },
      });

      toast.success(`Verified certificate ${certId} issued!`);
      downloadCertificatePdf({
        certificateId: certId,
        holderName: row.profile_name,
        programTitle: isHr ? "HR Internship Program (30 Days)" : "Software Internship Program (6 Months)",
        issueDate: new Date().toISOString().slice(0, 10),
        certificateType: "internship",
        completionCategory: "internship",
        startDate: row.start_date,
        endDate: row.end_date,
      });
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to issue certificate");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = rows.filter(
    (r) =>
      r.profile_name.toLowerCase().includes(search.toLowerCase()) ||
      (r.intern_code || "").toLowerCase().includes(search.toLowerCase()),
  );

  const exportCsv = () => {
    exportRowsToCsv(
      ["Intern Code", "Name", "Mobile", "Batch", "Status", "Start", "End", "Stipend Status", "FTE Status"],
      filtered.map((r) => [
        r.intern_code || "-",
        r.profile_name,
        r.profile_mobile || "-",
        r.batch_name || "-",
        r.status,
        r.start_date || "-",
        r.end_date || "-",
        r.stipend_status,
        r.fte_status,
      ]),
      `${programType}_interns_${new Date().toISOString().slice(0, 10)}`,
    );
  };

  const exportPdf = () => {
    downloadReportPdf(
      pageTitle,
      ["Intern ID", "Name", "Batch", "Status", "Start Date", "Stipend Status"],
      filtered.map((r) => [
        r.intern_code || "-",
        r.profile_name,
        r.batch_name || "-",
        r.status,
        r.start_date || "-",
        r.stipend_status,
      ]),
      `${programType}_interns_report`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-bold">{pageTitle}</h2>
          <p className="text-muted-foreground text-sm">{pageSubtitle}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4 mr-1.5" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf}>
            <Download className="h-4 w-4 mr-1.5" /> PDF
          </Button>
        </div>
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserCheck className="h-5 w-5 text-primary" /> Enrolled Interns ({filtered.length})
            </CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search name or Intern ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              No {isHr ? "HR" : "Software"} interns enrolled yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Intern ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>KYC Proofs</TableHead>
                    {!isHr && <TableHead>Trainer</TableHead>}
                    <TableHead>Status</TableHead>
                    <TableHead>Stipend / FTE</TableHead>
                    <TableHead className="text-right">Documents & Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs font-semibold">{row.intern_code || "-"}</TableCell>
                      <TableCell>
                        <p className="font-medium text-sm">{row.profile_name}</p>
                        <p className="text-xs text-muted-foreground">{row.profile_mobile || "-"}</p>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const uploaded = countUploadedProofs(row.enrollment_docs);
                          return (
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={uploaded === 4 ? "default" : uploaded > 0 ? "secondary" : "outline"}
                                className={uploaded === 4 ? "bg-healthcare text-white" : ""}
                              >
                                <ShieldCheck className="h-3 w-3 mr-1" />
                                {uploaded}/4
                              </Badge>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs gap-1"
                                onClick={() => {
                                  setViewerTarget({
                                    internCode: row.intern_code,
                                    fullName: row.profile_name,
                                    email: row.enrollment_docs?.email || null,
                                    mobile: row.profile_mobile,
                                    qualification: row.profile_qualification || null,
                                    programType,
                                    college: row.college,
                                    city: row.city,
                                    docs: row.enrollment_docs,
                                  });
                                  setViewerOpen(true);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" /> View Proofs
                              </Button>
                            </div>
                          );
                        })()}
                      </TableCell>
                      {!isHr && (
                        <TableCell>
                          <Select
                            value={row.trainer_id || ""}
                            onValueChange={(val) => updateInternField(row.id, { trainer_id: val }, "assign_trainer")}
                          >
                            <SelectTrigger className="w-44 h-8 text-xs">
                              <SelectValue placeholder="Assign trainer" />
                            </SelectTrigger>
                            <SelectContent>
                              {trainers.map((t) => (
                                <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                      )}
                      <TableCell>
                        <Badge className={row.status === "completed" ? "bg-healthcare text-white" : ""}>{row.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={row.stipend_status}
                          onValueChange={(val) => updateInternField(row.id, { stipend_status: val }, "update_stipend_status")}
                        >
                          <SelectTrigger className="w-40 h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="performance_based">Performance-Based</SelectItem>
                            <SelectItem value="eligible">Stipend Approved</SelectItem>
                            <SelectItem value="disbursed">Stipend Disbursed</SelectItem>
                            <SelectItem value="not_eligible">Not Eligible</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Download Offer Letter"
                          onClick={() =>
                            downloadOfferLetterPdf({
                              docNumber: `OFR-${row.intern_code || "ADH"}`,
                              internName: row.profile_name,
                              internCode: row.intern_code || "ADH-INT",
                              programType,
                              startDate: row.start_date || new Date().toISOString().slice(0, 10),
                              endDate: row.end_date || new Date().toISOString().slice(0, 10),
                              issuedAt: row.created_at,
                            })
                          }
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Download ID Card"
                          onClick={() =>
                            downloadIdCardPdf({
                              docNumber: `IDC-${row.intern_code || "ADH"}`,
                              internName: row.profile_name,
                              internCode: row.intern_code || "ADH-INT",
                              programType,
                              batchName: row.batch_name || "Cohort-2026",
                              validUntil: row.end_date || "2026",
                              mobile: row.profile_mobile,
                            })
                          }
                        >
                          <IdCard className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => issueCertificate(row)}
                          className="gap-1"
                        >
                          {row.status === "completed" ? <CheckCircle2 className="h-3.5 w-3.5 text-healthcare" /> : <Award className="h-3.5 w-3.5" />}
                          Issue Cert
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

      <InternProofsDialog
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        target={viewerTarget}
      />
    </div>
  );
};

export default AdminInternshipsPage;
