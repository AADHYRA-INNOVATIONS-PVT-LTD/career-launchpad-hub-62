import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileCheck,
  IndianRupee,
  Loader2,
  Search,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { loadRazorpayCheckoutScript } from "@/lib/internshipDb";
import {
  fetchStudentProjectByCode,
  getStudentProjectPaymentProofUrl,
  submitStudentProjectPayment,
} from "@/lib/studentProjectsStore";
import type { HrStudentProject, StudentProjectPaymentStage } from "@/types/internship";

const stageLabel = (stage: StudentProjectPaymentStage) =>
  stage === "full" ? "Full Payment" : stage === "advance" ? "50% Advance" : "50% Balance";

async function getPaymentFunctionError(error: unknown): Promise<string> {
  if (!error || typeof error !== "object") return "The payment service rejected the request.";
  const functionError = error as { message?: string; context?: unknown };
  const response = functionError.context as Response | undefined;
  if (response && typeof response.clone === "function") {
    try {
      const body = await response.clone().json() as { error?: string; message?: string };
      if (body.error || body.message) return body.error || body.message || "The payment service rejected the request.";
    } catch {
      // Fall through to the Supabase error message when the response is not JSON.
    }
  }
  return functionError.message || "The payment service rejected the request.";
}

const StudentProjectPaymentPage = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const initialCode = params.get("projectCode")?.trim().toUpperCase() || "";
  const [lookupCode, setLookupCode] = useState(initialCode);
  const [project, setProject] = useState<HrStudentProject | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [references, setReferences] = useState<Partial<Record<StudentProjectPaymentStage, string>>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadProject = useCallback(async (code: string) => {
    setLoading(true);
    try {
      const record = code.trim() ? await fetchStudentProjectByCode(code) : null;
      setProject(record);
      if (record?.payment_proof_url) {
        setProofUrl(await getStudentProjectPaymentProofUrl(record.payment_proof_url));
      } else if (record?.payment_status === "advance_submitted" && record.advance_proof_url) {
        setProofUrl(await getStudentProjectPaymentProofUrl(record.advance_proof_url));
      } else if (record?.payment_status === "balance_submitted" && record.balance_proof_url) {
        setProofUrl(await getStudentProjectPaymentProofUrl(record.balance_proof_url));
      } else {
        setProofUrl(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadProject(initialCode); }, [initialCode, loadProject]);

  const category = project?.project_category ?? "college_student";
  const isSplitPayment = category !== "college_student";
  const expectedProjectLoginPrefix = category === "college_student" ? "STP-" : category === "individual_client" ? "CLP-" : "CMP-";
  const isCurrentUserLinked = Boolean(user && project && (
    (project.project_portal_user_id === user.id && project.project_portal_account_id?.toUpperCase().startsWith(expectedProjectLoginPrefix)) ||
    (category === "college_student" && project.student_user_id === user.id)
  ));
  const isFullyPaid = project?.payment_status === "fully_paid" && Boolean(project.payment_verified_at);
  const stage = useMemo<StudentProjectPaymentStage>(() => {
    if (!project || !isSplitPayment) return "full";
    if (project.payment_status === "payment_rejected") return project.payment_rejected_stage || "advance";
    if (["advance_paid", "awaiting_balance", "balance_submitted"].includes(project.payment_status) || project.balance_paid_at) return "balance";
    return "advance";
  }, [isSplitPayment, project]);
  const status = project?.payment_status;
  const waitingForReview = status === "payment_submitted" || status === "advance_submitted" || status === "balance_submitted";
  const rejectedForThisStage = status === "payment_rejected" && project?.payment_rejected_stage === stage;
  const capturedReference = stage === "full"
    ? project?.payment_reference
    : stage === "advance"
      ? project?.advance_payment_id || project?.payment_reference
      : project?.balance_payment_id || project?.payment_reference;
  const paymentReference = references[stage] || capturedReference || "";
  const amountDue = !project ? 0 : stage === "full"
    ? project.amount_inr
    : stage === "advance"
      ? project.advance_amount_inr
      : project.balance_amount_inr;

  useEffect(() => {
    if (!user || !project) return;
    const saved = window.sessionStorage.getItem(`project-payment-${user.id}-${project.project_code}-${stage}`);
    if (saved) setReferences((current) => ({ ...current, [stage]: saved }));
  }, [project?.project_code, stage, user]);

  const handleLookup = (event: React.FormEvent) => {
    event.preventDefault();
    const code = lookupCode.trim().toUpperCase();
    if (!code) return;
    setLookupCode(code);
    setParams({ projectCode: code });
  };

  const startPayment = async () => {
    if (!project || !user) {
      toast.error("Sign in with the matching project login before paying.");
      return;
    }
    if (!isCurrentUserLinked) {
      toast.error("This project is not linked to your " + portalCategory.toUpperCase() + " login. Ask HR to link the correct project ID.");
      return;
    }
    if (amountDue < 2) {
      toast.error(isSplitPayment
        ? "This project fee is too low for Razorpay. Ask HR to set the client/company total to at least ₹4."
        : "Razorpay project payments must be at least ₹2.");
      return;
    }
    setSubmitting(true);
    try {
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded) throw new Error("Could not load Razorpay Checkout. Check your internet connection.");

      const { data: orderPayload, error: orderError } = await supabase.functions.invoke("create-razorpay-order", {
        body: { project_code: project.project_code, payment_stage: stage },
      });
      const order = orderPayload?.order ?? (orderPayload?.id ? orderPayload : null);
      if (orderError || !order?.id) {
        throw new Error(orderPayload?.error || (orderError ? await getPaymentFunctionError(orderError) : "Razorpay could not start this payment."));
      }

      const razorpayKeyId = orderPayload?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!razorpayKeyId) {
        throw new Error("Razorpay checkout key is missing. Configure the Razorpay key ID on the Supabase payment function.");
      }
      if (orderPayload?.mode === "test" || razorpayKeyId.startsWith("rzp_test_")) {
        toast.info("Razorpay Test Mode: use test UPI (success@razorpay) or test card in the checkout window.");
      }

      const razorpay = new window.Razorpay({
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "AADHYRA INNOVATIONS",
        description: `${project.project_code} · ${stageLabel(stage)}`,
        order_id: order.id,
        prefill: { name: project.contact_name || project.student_name, email: project.contact_email || user.email || undefined, contact: project.mobile || undefined },
        theme: { color: "#143694" },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const { data, error } = await supabase.functions.invoke("verify-razorpay-payment", {
              body: {
                project_code: project.project_code,
                payment_stage: stage,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            });
            if (error || !data?.success) {
              throw new Error(data?.error || (error ? await getPaymentFunctionError(error) : "Razorpay could not verify this payment."));
            }
            setReferences((current) => ({ ...current, [stage]: response.razorpay_payment_id }));
            window.sessionStorage.setItem(`project-payment-${user.id}-${project.project_code}-${stage}`, response.razorpay_payment_id);
            toast.success(`${stageLabel(stage)} captured. Upload the receipt screenshot for HR review.`);
            await loadProject(project.project_code);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Payment verification failed.");
          } finally {
            setSubmitting(false);
          }
        },
        modal: { ondismiss: () => setSubmitting(false) },
      });
      razorpay.on("payment.failed", (response: { error?: { description?: string } }) => {
        toast.error(response?.error?.description || "Payment failed or was cancelled.");
        setSubmitting(false);
      });
      razorpay.open();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start Razorpay Checkout.");
      setSubmitting(false);
    }
  };

  const submitProof = async () => {
    if (!project || !user || !proofFile || !paymentReference) {
      toast.error("Complete the Razorpay payment and attach its screenshot.");
      return;
    }
    setSubmitting(true);
    try {
      const safeName = proofFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${user.id}/${project.project_code}/${stage}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("student-project-payment-proofs").upload(path, proofFile, {
        contentType: proofFile.type || "application/octet-stream",
        upsert: false,
      });
      if (uploadError) throw new Error(`Screenshot upload failed: ${uploadError.message}`);

      await submitStudentProjectPayment({
        projectCode: project.project_code,
        studentUserId: user.id,
        proofUrl: path,
        proofName: proofFile.name,
        paymentReference,
        paymentStage: stage,
      });
      window.sessionStorage.removeItem(`project-payment-${user.id}-${project.project_code}-${stage}`);
      setReferences((current) => ({ ...current, [stage]: "" }));
      setProofFile(null);
      toast.success(`${stageLabel(stage)} screenshot sent to HR for review.`);
      await loadProject(project.project_code);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit the payment screenshot.");
    } finally {
      setSubmitting(false);
    }
  };

  const portalCategory = category === "college_student" ? "student" : category === "individual_client" ? "client" : "company";
  const projectName = category === "company" ? project?.contact_name || project?.student_name : project?.contact_name || project?.student_name;
  const categoryLabel = category === "college_student" ? "College Student Project" : category === "individual_client" ? "Individual Client Project" : "Company Project";
  const currentStageSubmitted = stage === "full" ? status === "payment_submitted" : stage === "advance" ? status === "advance_submitted" : status === "balance_submitted";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-4xl space-y-6 py-10">
        <header className="space-y-2 text-center">
          <Badge variant="outline">{categoryLabel} · Razorpay</Badge>
          <h1 className="font-heading text-3xl font-bold">Project Payment</h1>
          <p className="text-sm text-muted-foreground">Pay through Razorpay, upload the matching screenshot, and follow HR’s review in your project dashboard.</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button asChild size="sm" variant="outline"><Link to={`/project-login?category=${portalCategory}${initialCode ? `&projectCode=${encodeURIComponent(initialCode)}` : ""}`}>Project Login</Link></Button>
            <Button asChild size="sm" variant="secondary"><Link to={`/project-dashboard?category=${portalCategory}`}>Open Project Dashboard</Link></Button>
          </div>
        </header>

        <Alert className="border-amber-300/70 bg-amber-50/70 dark:bg-amber-950/20">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          <AlertTitle>Secure payment and proof review</AlertTitle>
          <AlertDescription>Razorpay verifies the transaction and amount. HR then checks the uploaded screenshot and marks it valid or not valid.</AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Find Your Project</CardTitle>
            <CardDescription>Enter the project code shared by HR, for example STP-01-2026, CLP-01-2026, or CMP-01-2026.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLookup} className="flex flex-wrap gap-2">
              <Input value={lookupCode} onChange={(event) => setLookupCode(event.target.value)} placeholder="STP-01-2026" className="flex-1 font-mono" />
              <Button type="submit" className="gap-1.5"><Search className="h-4 w-4" /> Load Project</Button>
            </form>
          </CardContent>
        </Card>

        {loading ? <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div> : project ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge variant="secondary" className="mb-2 font-mono">{project.project_code}</Badge>
                    <CardTitle className="text-xl">{project.project_title}</CardTitle>
                    <CardDescription className="mt-1">{project.project_description}</CardDescription>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{stageLabel(stage)}</p>
                    <p className="flex items-center justify-end text-2xl font-bold text-primary"><IndianRupee className="h-5 w-5" />{amountDue.toLocaleString("en-IN")}</p>
                    {isSplitPayment && <p className="text-xs text-muted-foreground">Total fee ₹{project.amount_inr.toLocaleString("en-IN")}</p>}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
                <p><span className="block text-xs text-muted-foreground">{category === "college_student" ? "Student" : category === "individual_client" ? "Client" : "Company"}</span><strong>{projectName || "-"}</strong></p>
                {category === "college_student" && <p><span className="block text-xs text-muted-foreground">College</span><strong>{project.college}</strong></p>}
                {project.mobile && <p><span className="block text-xs text-muted-foreground">Mobile</span><strong>{project.mobile}</strong></p>}
                {project.address && <p><span className="block text-xs text-muted-foreground">Address</span><strong>{project.address}</strong></p>}
                <p><span className="block text-xs text-muted-foreground">Project Duration</span><strong>{project.duration_days} days</strong></p>
                {project.requirements && <p className="sm:col-span-2"><span className="block text-xs text-muted-foreground">Requirements</span>{project.requirements}</p>}
              </CardContent>
            </Card>

            {isFullyPaid ? (
              <Alert className="border-healthcare/40 bg-healthcare/5">
                <CheckCircle2 className="h-4 w-4 text-healthcare" />
                <AlertTitle>All payments verified by HR</AlertTitle>
                <AlertDescription>Open your project dashboard to view project progress and download the bill.</AlertDescription>
              </Alert>
            ) : waitingForReview && currentStageSubmitted ? (
              <Alert className="border-amber-300 bg-amber-50/70">
                <FileCheck className="h-4 w-4 text-amber-600" />
                <AlertTitle>{stageLabel(stage)} waiting for HR review</AlertTitle>
                <AlertDescription>{stageLabel(stage)} screenshot is submitted. Your next payment stage opens after HR marks this proof valid.</AlertDescription>
                {proofUrl && <Button asChild size="sm" variant="outline" className="mt-3"><a href={proofUrl} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> View submitted screenshot</a></Button>}
              </Alert>
            ) : (
              <Card className="border-primary/30">
                <CardHeader>
                  <CardTitle className="text-base">{rejectedForThisStage ? "Replace the rejected screenshot" : `Pay ${stageLabel(stage)} and upload proof`}</CardTitle>
                  <CardDescription>
                    {rejectedForThisStage
                      ? `HR marked the screenshot not valid${project.payment_rejection_note ? `: ${project.payment_rejection_note}` : "."} Upload a clear screenshot for the same captured payment; you do not need to pay again.`
                      : stage === "balance"
                        ? "Pay the remaining 50% through Razorpay after HR validates your advance screenshot."
                        : isSplitPayment
                          ? "Pay 50% of the HR-set total through Razorpay. HR must validate the screenshot before the balance stage opens."
                          : "Pay the full HR-set project fee through Razorpay, then upload a screenshot for HR review."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!user ? (
                    <Alert>
                      <AlertTitle>Project login required</AlertTitle>
                      <AlertDescription>Sign in using the project login ID linked by HR before paying.</AlertDescription>
                      <Button asChild size="sm" className="mt-3"><Link to={`/project-login?category=${portalCategory}&projectCode=${encodeURIComponent(project.project_code)}`}>Sign in with project code</Link></Button>
                    </Alert>
                  ) : !isCurrentUserLinked ? (
                    <Alert className="border-amber-300 bg-amber-50/70">
                      <ShieldAlert className="h-4 w-4 text-amber-600" />
                      <AlertTitle>Project login does not match</AlertTitle>
                      <AlertDescription>
                        {project.project_portal_account_id
                          ? `HR linked this project to ${project.project_portal_account_id}. This category requires a ${expectedProjectLoginPrefix} ID. Sign in with the correctly linked account, or ask HR to update the link.`
                          : `HR must link this project to the correct ${portalCategory.toUpperCase()} login ID before payment can start.`}
                      </AlertDescription>
                      <Button asChild size="sm" variant="outline" className="mt-3">
                        <Link to={`/project-login?category=${portalCategory}&projectCode=${encodeURIComponent(project.project_code)}`}>Open {portalCategory} project login</Link>
                      </Button>
                    </Alert>
                  ) : !paymentReference ? (
                    <Button onClick={() => void startPayment()} disabled={submitting} className="w-full gap-2" size="lg">
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                      Pay ₹{amountDue.toLocaleString("en-IN")} via Razorpay
                    </Button>
                  ) : (
                    <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
                      <p className="text-sm text-healthcare"><CheckCircle2 className="mr-1 inline h-4 w-4" /> Razorpay payment captured · <strong className="font-mono">{paymentReference}</strong></p>
                      <div className="space-y-2">
                        <Label htmlFor="payment-proof">Upload payment screenshot *</Label>
                        <Input id="payment-proof" type="file" accept="image/jpeg,image/png,image/webp,.pdf" onChange={(event) => {
                          const file = event.target.files?.[0] || null;
                          if (file && file.size > 5 * 1024 * 1024) {
                            toast.error("Screenshot must be 5 MB or smaller.");
                            event.currentTarget.value = "";
                            return;
                          }
                          setProofFile(file);
                        }} />
                        {proofFile && <p className="flex items-center gap-1 text-xs text-healthcare"><FileCheck className="h-3.5 w-3.5" /> Attached: {proofFile.name}</p>}
                      </div>
                      <Button onClick={() => void submitProof()} disabled={submitting || !proofFile} className="w-full gap-2">
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        Send Screenshot to HR
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        ) : initialCode ? (
          <Card><CardContent className="space-y-2 py-10 text-center"><p className="font-semibold">Project “{initialCode}” was not found.</p><p className="text-sm text-muted-foreground">Confirm the project code with HR.</p></CardContent></Card>
        ) : null}
      </main>
      <Footer />
    </div>
  );
};

export default StudentProjectPaymentPage;
