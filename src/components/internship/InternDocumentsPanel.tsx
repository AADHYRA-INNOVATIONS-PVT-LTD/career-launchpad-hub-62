import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Award, CreditCard, Download, Eye, FileText, IdCard, Lock, ShieldCheck } from "lucide-react";
import type { InternDocument, InternshipRecord, InvoiceRecord, ProgramType } from "@/types/internship";
import {
  downloadCertificatePdf,
  downloadIdCardPdf,
  downloadInvoicePdf,
  downloadOfferLetterPdf,
} from "@/lib/pdfGenerators";
import {
  resolveInternshipCertificateUnlock,
  type CertificateCategory,
  type CertificateParams,
} from "@/lib/certificateTemplate";
import { CertificatePreview } from "@/components/internship/CertificatePreview";

interface CertificateLite {
  id: string;
  certificate_id: string;
  certificate_type: string;
  issue_date: string;
  verified: boolean | null;
}

interface InternDocumentsPanelProps {
  internName: string;
  internEmail: string;
  internMobile?: string | null;
  internship: InternshipRecord;
  programType: ProgramType;
  documents: InternDocument[];
  invoices: InvoiceRecord[];
  certificates: CertificateLite[];
  allTasksCompleted?: boolean;
  completionCategory?: CertificateCategory;
  pendingTasksSummary?: string;
}

export const InternDocumentsPanel = ({
  internName,
  internEmail,
  internMobile,
  internship,
  programType,
  documents,
  invoices,
  certificates,
  allTasksCompleted = false,
  completionCategory = "internship",
  pendingTasksSummary,
}: InternDocumentsPanelProps) => {
  const [certPreviewOpen, setCertPreviewOpen] = useState(false);
  const offerDoc = documents.find((d) => d.doc_type === "offer_letter");
  const idCardDoc = documents.find((d) => d.doc_type === "id_card");
  const latestInvoice = invoices.find((inv) => inv.program_type === programType) || invoices[0];
  const cert = certificates.find((c) => c.certificate_type === "internship") || certificates[0];

  const internCode = internship.intern_code || (programType === "hr" ? "ADH-HR-2026" : "ADH-SW-2026");
  const resolvedDurationMonths = Math.min(
    6,
    Math.max(1, Number(internship.duration_months) || (programType === "hr" ? 1 : 6)),
  );
  const durationLabel = `${resolvedDurationMonths} ${resolvedDurationMonths === 1 ? "Month" : "Months"}`;
  const programTitle =
    programType === "hr"
      ? `HR Internship Program (${durationLabel})`
      : `Software Internship Program (${durationLabel})`;
  const { unlocked: isCertificateUnlocked, hasOneMonthElapsed } = resolveInternshipCertificateUnlock({
    internship,
    hasIssuedCertificate: Boolean(cert),
    allTasksCompleted,
  });

  const certificateParams: CertificateParams = {
    certificateId: cert?.certificate_id || `ADH-CERT-${internCode}`,
    holderName: internName,
    programTitle,
    issueDate: cert?.issue_date || internship.end_date || new Date().toISOString().slice(0, 10),
    certificateType: cert?.certificate_type || completionCategory,
    completionCategory,
    startDate: internship.start_date || internship.created_at,
    endDate: internship.end_date || cert?.issue_date || new Date().toISOString().slice(0, 10),
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Offer Letter */}
      <Card className="shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Offer Letter
            </CardTitle>
            <Badge className="bg-healthcare/15 text-healthcare border-healthcare/20">Issued</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">{offerDoc?.doc_number || `OFR-${internCode}`}</p>
            <p>Official {programType === "hr" ? "HR" : "Software"} internship engagement letter</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadOfferLetterPdf({
                docNumber: offerDoc?.doc_number || `OFR-${internCode}`,
                internName,
                internCode,
                programType,
                durationMonths: resolvedDurationMonths,
                startDate: internship.start_date || new Date().toISOString().slice(0, 10),
                endDate: internship.end_date || new Date().toISOString().slice(0, 10),
                issuedAt: offerDoc?.issued_at || internship.created_at,
                email: internEmail,
                mobile: internMobile || undefined,
                college: internship.college || undefined,
                city: internship.city || undefined,
              })
            }
          >
            <Download className="h-4 w-4 mr-1.5" /> Download PDF
          </Button>
        </CardContent>
      </Card>

      {/* ID Card */}
      <Card className="shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <IdCard className="h-5 w-5 text-accent" /> Official Intern ID Card
            </CardTitle>
            <Badge className="bg-primary/10 text-primary border-primary/20">{internCode}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">{idCardDoc?.doc_number || `IDC-${internCode}`}</p>
            <p>Cohort: {internship.batch_name || (programType === "hr" ? "HR-Cohort-2026" : "Batch-2026-A")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" asChild>
              <Link to={`/dashboard/id-card?program=${programType}`}>Upload Photo</Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadIdCardPdf({
                  docNumber: idCardDoc?.doc_number || `IDC-${internCode}`,
                  internName,
                  internCode,
                  programType,
                  batchName: internship.batch_name || (programType === "hr" ? "HR-Cohort-2026" : "Batch-2026-A"),
                  validUntil: internship.end_date || "2026",
                  mobile: internMobile,
                })
              }
            >
              <Download className="h-4 w-4 mr-1.5" /> ID Card PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Invoice */}
      <Card className="shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" /> Fee Invoice
            </CardTitle>
            <Badge variant="secondary">{latestInvoice ? "Paid" : "Receipt"}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">{latestInvoice?.invoice_number || `INV-${internCode}`}</p>
            <p>
              Amount: ₹{(latestInvoice?.total_inr ?? (programType === "hr" ? 299 : 1)).toLocaleString("en-IN")}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadInvoicePdf({
                invoiceNumber: latestInvoice?.invoice_number || `INV-${internCode}`,
                issuedAt: latestInvoice?.issued_at || internship.created_at,
                internName,
                internEmail,
                internMobile: internMobile || undefined,
                internCode,
                programTitle,
                amountInr: latestInvoice?.total_inr ?? (programType === "hr" ? 299 : 1),
                razorpayPaymentId: latestInvoice?.billing_details?.razorpay_payment_id || null,
              })
            }
          >
            <Download className="h-4 w-4 mr-1.5" /> Invoice PDF
          </Button>
        </CardContent>
      </Card>

      {/* Completion Certificate */}
      <Card className="shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="h-5 w-5 text-healthcare" /> Completion Certificate
            </CardTitle>
            {cert?.verified ? (
              <Badge className="bg-healthcare text-white gap-1">
                <ShieldCheck className="h-3 w-3" /> Verified
              </Badge>
            ) : isCertificateUnlocked ? (
              <Badge className="bg-healthcare/15 text-healthcare border-healthcare/30 gap-1">
                <ShieldCheck className="h-3 w-3" />{" "}
                {allTasksCompleted
                  ? "Unlocked · All Tasks Completed"
                  : hasOneMonthElapsed
                  ? "Unlocked · 1 Month Completed"
                  : "Unlocked"}
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                <Lock className="h-3 w-3" /> Unlocks After 1 Month or All Tasks
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">
              {cert?.certificate_id || (isCertificateUnlocked ? certificateParams.certificateId : "Locked Until 1 Month / Tasks Completed")}
            </p>
            <p>
              {isCertificateUnlocked
                ? "QR & ID verifiable on aadhyrainnovations.in/verify"
                : pendingTasksSummary || "Unlocks automatically after 1 month duration or when all assigned tasks are completed."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isCertificateUnlocked && (
              <Button variant="secondary" size="sm" onClick={() => setCertPreviewOpen(true)}>
                <Eye className="h-4 w-4 mr-1.5" /> View
              </Button>
            )}
            <Button
              variant={isCertificateUnlocked ? "default" : "outline"}
              size="sm"
              disabled={!isCertificateUnlocked}
              onClick={() => void downloadCertificatePdf(certificateParams)}
            >
              <Download className="h-4 w-4 mr-1.5" /> Certificate PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={certPreviewOpen} onOpenChange={setCertPreviewOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Certificate of Completion Preview</DialogTitle>
          </DialogHeader>
          <CertificatePreview params={certificateParams} />
          <div className="flex justify-end pt-2">
            <Button onClick={() => void downloadCertificatePdf(certificateParams)}>
              <Download className="h-4 w-4 mr-2" /> Download Certificate PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
