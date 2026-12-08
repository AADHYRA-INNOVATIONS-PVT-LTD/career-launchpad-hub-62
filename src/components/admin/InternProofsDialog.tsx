import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, ExternalLink, FileText, Image as ImageIcon, ShieldCheck, User } from "lucide-react";
import {
  INTERN_PROOF_FIELDS,
  countUploadedProofs,
  getInternProofSignedUrl,
  isImageFilePath,
  isPdfFilePath,
} from "@/lib/internProofs";
import type { InternEnrollmentDocumentsRecord, InternProofKey } from "@/types/internship";

export interface InternProofsViewerTarget {
  internCode?: string | null;
  fullName: string;
  email?: string | null;
  mobile?: string | null;
  qualification?: string | null;
  programType: "hr" | "software";
  college?: string | null;
  city?: string | null;
  bloodGroup?: string | null;
  address?: string | null;
  docs: InternEnrollmentDocumentsRecord | null;
}

interface InternProofsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: InternProofsViewerTarget | null;
}

export const InternProofsDialog = ({ open, onOpenChange, target }: InternProofsDialogProps) => {
  const [signedUrls, setSignedUrls] = useState<Partial<Record<InternProofKey, string>>>({});
  const [loadingUrls, setLoadingUrls] = useState(false);

  useEffect(() => {
    if (!open || !target?.docs) {
      setSignedUrls({});
      return;
    }

    let cancelled = false;
    setLoadingUrls(true);

    (async () => {
      const resolved: Partial<Record<InternProofKey, string>> = {};
      await Promise.all(
        INTERN_PROOF_FIELDS.map(async (spec) => {
          const storagePath = target.docs?.[spec.pathColumn];
          if (storagePath) {
            const url = await getInternProofSignedUrl(String(storagePath));
            if (url) resolved[spec.key] = url;
          }
        }),
      );
      if (!cancelled) {
        setSignedUrls(resolved);
        setLoadingUrls(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, target]);

  if (!target) return null;

  const docs = target.docs;
  const uploadedCount = countUploadedProofs(docs);
  const photoUrl = signedUrls.passport_photo;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Intern Verification Proofs — {target.fullName}
          </DialogTitle>
          <DialogDescription>
            {target.programType === "hr" ? "HR Internship" : "Software Internship"}
            {target.internCode ? ` · ID: ${target.internCode}` : ""}
            {` · ${uploadedCount}/${INTERN_PROOF_FIELDS.length} documents uploaded`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Candidate Snapshot */}
          <div className="flex flex-col sm:flex-row gap-4 rounded-xl border bg-muted/30 p-4">
            <div className="h-24 w-20 shrink-0 rounded-lg border bg-background overflow-hidden flex items-center justify-center">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={`${target.fullName} passport photo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm flex-1">
              <div>
                <span className="text-xs text-muted-foreground block">Full Name</span>
                <span className="font-medium">{docs?.full_name || target.fullName}</span>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block">Email / Mobile</span>
                <span className="font-medium">
                  {docs?.email || target.email || "-"} · {docs?.mobile || target.mobile || "-"}
                </span>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block">Qualification &amp; College</span>
                <span className="font-medium">
                  {docs?.qualification || target.qualification || "-"} · {docs?.college || target.college || "-"}
                </span>
              </div>
              <div>
                <span className="text-xs text-muted-foreground block">City / Blood Group</span>
                <span className="font-medium">
                  {docs?.city || target.city || "-"} · {docs?.blood_group || target.bloodGroup || "-"}
                </span>
              </div>
              {(docs?.address || target.address) && (
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground block">Address</span>
                  <span className="font-medium">{docs?.address || target.address}</span>
                </div>
              )}
              {docs?.course_specialization && (
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground block">Course Specialization</span>
                  <span className="font-medium">{docs.course_specialization}</span>
                </div>
              )}
            </div>
          </div>

          {/* 4 Document Cards */}
          {loadingUrls ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading encrypted document links...
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {INTERN_PROOF_FIELDS.map((spec) => {
                const path = docs?.[spec.pathColumn] ?? null;
                const fileName = docs?.[spec.nameColumn] ?? null;
                const url = signedUrls[spec.key];
                const isImg = isImageFilePath(path);
                const isPdf = isPdfFilePath(path);

                return (
                  <div key={spec.key} className="rounded-xl border p-4 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm flex items-center gap-1.5">
                          {isImg ? <ImageIcon className="h-4 w-4 text-primary" /> : <FileText className="h-4 w-4 text-primary" />}
                          {spec.label}
                        </span>
                        <Badge variant={path ? "default" : "secondary"}>
                          {path ? "Uploaded" : "Missing"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate" title={fileName || undefined}>
                        {fileName || "Not submitted during enrollment"}
                      </p>
                    </div>

                    {url && isImg && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border overflow-hidden bg-muted/30 h-36"
                      >
                        <img src={url} alt={spec.label} className="h-full w-full object-contain" />
                      </a>
                    )}

                    {url && !isImg && (
                      <div className="rounded-lg border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
                        {isPdf ? "PDF Document Ready" : "Document File Ready"}
                      </div>
                    )}

                    <div className="pt-1">
                      {url ? (
                        <Button variant="outline" size="sm" className="w-full gap-1.5" asChild>
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" /> View / Download {spec.label}
                          </a>
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" className="w-full" disabled>
                          {path ? "Signed link unavailable" : "No file uploaded"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
