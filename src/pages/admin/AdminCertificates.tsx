import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Search, Loader2, Award, Check, X, Download, FileText } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { untypedSupabase } from "@/lib/internshipDb";
import { downloadCertificatePdf, downloadIdCardPdf, downloadOfferLetterPdf } from "@/lib/pdfGenerators";
import type { InternDocument, ProgramType } from "@/types/internship";

interface Certificate {
  id: string;
  certificate_id: string;
  user_id: string;
  course_id: string;
  certificate_type: string;
  verified: boolean | null;
  issue_date: string;
  certificate_url: string | null;
  qr_code_url: string | null;
  created_at: string;
  profile?: { full_name: string };
  course?: { title: string };
}

const AdminCertificates = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [documents, setDocuments] = useState<Array<InternDocument & { holder_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [verifiedFilter, setVerifiedFilter] = useState<string>("all");
  const { toast } = useToast();

  useEffect(() => {
    void fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    try {
      const [{ data: certs, error }, { data: profiles }, { data: courses }, { data: docs }] = await Promise.all([
        supabase.from("certificates").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("user_id, full_name"),
        supabase.from("courses").select("id, title"),
        untypedSupabase.from("intern_documents").select("*").order("issued_at", { ascending: false }),
      ]);

      if (error) throw error;

      const certificatesWithData = (certs || []).map((cert) => ({
        ...cert,
        profile: profiles?.find((p) => p.user_id === cert.user_id) || undefined,
        course: courses?.find((c) => c.id === cert.course_id) || undefined,
      })) as Certificate[];

      setCertificates(certificatesWithData);
      setDocuments(
        ((docs || []) as InternDocument[]).map((d) => ({
          ...d,
          holder_name: profiles?.find((p) => p.user_id === d.user_id)?.full_name || "Intern",
        })),
      );
    } catch (error) {
      console.error("Error fetching certificates:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredCertificates = certificates.filter((cert) => {
    const matchesSearch =
      cert.profile?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cert.certificate_id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === "all" || cert.certificate_type === typeFilter;
    const matchesVerified =
      verifiedFilter === "all" ||
      (verifiedFilter === "verified" && cert.verified) ||
      (verifiedFilter === "pending" && !cert.verified);
    return matchesSearch && matchesType && matchesVerified;
  });

  const updateVerification = async (certificateId: string, verified: boolean) => {
    try {
      const { error } = await supabase.from("certificates").update({ verified }).eq("id", certificateId);
      if (error) throw error;

      setCertificates(certificates.map((c) => (c.id === certificateId ? { ...c, verified } : c)));
      toast({ title: verified ? "Certificate verified" : "Certificate unverified" });
    } catch (error: unknown) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Documents & Certificate Management</h2>
        <p className="text-muted-foreground">Manage Offer Letters, ID Cards, and verified Completion Certificates</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Certificates</CardTitle>
            <Award className="h-5 w-5 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{certificates.length}</div></CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Verified Certificates</CardTitle>
            <Check className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{certificates.filter((c) => c.verified).length}</div></CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Offer Letters & ID Cards</CardTitle>
            <FileText className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{documents.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="certificates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="certificates">Certificates ({certificates.length})</TabsTrigger>
          <TabsTrigger value="documents">Offer Letters & ID Cards ({documents.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="certificates">
          <Card className="shadow-card">
            <CardHeader>
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <CardTitle className="flex items-center gap-2"><Award className="h-5 w-5" /> All Certificates</CardTitle>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 w-full sm:w-48" />
                  </div>
                  <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="completion">Course Completion</SelectItem>
                      <SelectItem value="internship">Internship</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={verifiedFilter} onValueChange={setVerifiedFilter}>
                    <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Status" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="verified">Verified</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Certificate ID</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Course / Program</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Issue Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCertificates.length === 0 ? (
                        <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No certificates found</TableCell></TableRow>
                      ) : (
                        filteredCertificates.map((cert) => (
                          <TableRow key={cert.id}>
                            <TableCell className="font-mono text-xs">{cert.certificate_id}</TableCell>
                            <TableCell className="font-medium">{cert.profile?.full_name || "Unknown"}</TableCell>
                            <TableCell>{cert.course?.title || "-"}</TableCell>
                            <TableCell><Badge variant="outline" className="capitalize">{cert.certificate_type}</Badge></TableCell>
                            <TableCell>{format(new Date(cert.issue_date), "MMM d, yyyy")}</TableCell>
                            <TableCell>{cert.verified ? <Badge className="bg-green-500 text-white">Verified</Badge> : <Badge variant="outline">Pending</Badge>}</TableCell>
                            <TableCell className="text-right space-x-1">
                              {cert.verified ? (
                                <Button variant="ghost" size="sm" onClick={() => updateVerification(cert.id, false)}><X className="h-4 w-4 mr-1" />Revoke</Button>
                              ) : (
                                <Button variant="ghost" size="sm" onClick={() => updateVerification(cert.id, true)} className="text-green-600"><Check className="h-4 w-4 mr-1" />Verify</Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  downloadCertificatePdf({
                                    certificateId: cert.certificate_id,
                                    holderName: cert.profile?.full_name || "Learner",
                                    programTitle: cert.course?.title || "Aadhyra Program",
                                    issueDate: cert.issue_date,
                                    certificateType: cert.certificate_type,
                                  })
                                }
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="shadow-card">
            <CardHeader><CardTitle>Issued Offer Letters, ID Cards & Invoices</CardTitle></CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No intern documents issued yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Document #</TableHead>
                      <TableHead>Intern</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead className="text-right">PDF</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map((doc) => {
                      const progType = ((doc.metadata?.program_type as ProgramType) || "hr");
                      const internCode = String(doc.metadata?.intern_code || doc.doc_number);
                      return (
                        <TableRow key={doc.id}>
                          <TableCell className="font-mono text-xs">{doc.doc_number}</TableCell>
                          <TableCell className="font-medium text-sm">{doc.holder_name}</TableCell>
                          <TableCell><Badge variant="outline" className="capitalize">{doc.doc_type.replace("_", " ")}</Badge></TableCell>
                          <TableCell className="text-xs">{doc.title}</TableCell>
                          <TableCell className="text-xs">{format(new Date(doc.issued_at), "MMM d, yyyy")}</TableCell>
                          <TableCell className="text-right">
                            {(doc.doc_type === "offer_letter" || doc.doc_type === "id_card") && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (doc.doc_type === "offer_letter") {
                                    downloadOfferLetterPdf({
                                      docNumber: doc.doc_number,
                                      internName: doc.holder_name,
                                      internCode,
                                      programType: progType,
                                      startDate: String(doc.metadata?.start_date || new Date().toISOString().slice(0, 10)),
                                      endDate: "End of Cohort",
                                      issuedAt: doc.issued_at,
                                    });
                                  } else {
                                    downloadIdCardPdf({
                                      docNumber: doc.doc_number,
                                      internName: doc.holder_name,
                                      internCode,
                                      programType: progType,
                                      batchName: progType === "hr" ? "HR-Cohort-2026" : "Batch-2026-A",
                                      validUntil: String(doc.metadata?.valid_until || "2026"),
                                    });
                                  }
                                }}
                              >
                                <Download className="h-4 w-4 mr-1" /> PDF
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminCertificates;
