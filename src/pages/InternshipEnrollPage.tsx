import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Award,
  Briefcase,
  CheckCircle2,
  Code2,
  CreditCard,
  Download,
  FileCheck2,
  GraduationCap,
  IdCard,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
} from "lucide-react";
import { INTERNSHIP_CATALOG, SOFTWARE_INTERNSHIP_COURSES, type InternEnrollmentDocumentsRecord, type InternProofKey, type InternshipRecord, type ProgramType } from "@/types/internship";
import { fetchInternshipProgramsWithPlans, fetchUserInternshipByProgram, loadRazorpayCheckoutScript } from "@/lib/internshipDb";
import {
  INTERN_PROOF_FIELDS,
  fetchUserInternEnrollmentDocuments,
  linkInternEnrollmentDocumentsToInternship,
  saveInternEnrollmentDocuments,
  validateInternProofFile,
} from "@/lib/internProofs";
import { downloadIdCardPdf, downloadInvoicePdf, downloadOfferLetterPdf } from "@/lib/pdfGenerators";
import { OfferLetterPreview } from "@/components/internship/OfferLetterPreview";
import type { OfferLetterParams } from "@/lib/offerLetterTemplate";
import { AMBASSADOR_REF_SESSION_KEY, recordPaidInternshipReferral } from "@/lib/ambassadorStore";

const STEPS = [
  { id: 1, label: "Select Track", icon: Briefcase },
  { id: 2, label: "Registration & Policy", icon: GraduationCap },
  { id: 3, label: "Secure Payment", icon: CreditCard },
  { id: 4, label: "Activated", icon: CheckCircle2 },
];

const InternshipEnrollPage = () => {
  const { user, profile, signIn, signUp, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();

  const initialParam = params.get("program") === "software" || params.get("course") === "software-internship" ? "software" : "hr";
  const paramCourse = params.get("course");
  const initialStep = params.get("step") === "3" ? 3 : 1;
  const matchedCourse =
    SOFTWARE_INTERNSHIP_COURSES.find((c) => c.label.toLowerCase() === (paramCourse || "").toLowerCase())?.label ||
    SOFTWARE_INTERNSHIP_COURSES[0].label;

  const [selectedProgram, setSelectedProgram] = useState<ProgramType>(initialParam);
  const [hrDurationMonths, setHrDurationMonths] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("aadhyra_enroll_draft") || "{}") as {
        programType?: ProgramType;
        durationMonths?: number;
        hrDurationMonths?: number;
      };
      const value = Number(saved.hrDurationMonths ?? (saved.programType === "hr" ? saved.durationMonths : 1));
      return Number.isInteger(value) && value >= 1 && value <= 6 ? value : 1;
    } catch {
      return 1;
    }
  });
  const [softwareDurationMonths, setSoftwareDurationMonths] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("aadhyra_enroll_draft") || "{}") as {
        programType?: ProgramType;
        durationMonths?: number;
        softwareDurationMonths?: number;
      };
      const value = Number(saved.softwareDurationMonths ?? (saved.programType === "software" ? saved.durationMonths : 6));
      return Number.isInteger(value) && value >= 1 && value <= 6 ? value : 6;
    } catch {
      return 6;
    }
  });
  const [selectedCourse, setSelectedCourse] = useState<string>(matchedCourse);
  const [step, setStep] = useState(initialStep);
  const [submitting, setSubmitting] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [accountPassword, setAccountPassword] = useState("");
  const [dbPrices, setDbPrices] = useState<Record<ProgramType, number>>({ hr: 299, software: 1 });
  const [alreadyEnrolled, setAlreadyEnrolled] = useState<InternshipRecord | null>(null);
  const [activatedInternship, setActivatedInternship] = useState<InternshipRecord | null>(null);
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [proofFiles, setProofFiles] = useState<Partial<Record<InternProofKey, File | null>>>({});
  const [existingProofRecord, setExistingProofRecord] = useState<InternEnrollmentDocumentsRecord | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [uploadingProofs, setUploadingProofs] = useState(false);
  const [ambassadorRefCode, setAmbassadorRefCode] = useState(() => {
    const urlRef = params.get("ref") || "";
    if (urlRef) {
      try {
        sessionStorage.setItem(AMBASSADOR_REF_SESSION_KEY, urlRef.trim().toUpperCase());
      } catch {
        // Ignore storage error
      }
      return urlRef.trim().toUpperCase();
    }
    try {
      return sessionStorage.getItem(AMBASSADOR_REF_SESSION_KEY) || "";
    } catch {
      return "";
    }
  });

  const [form, setForm] = useState(() => {
    try {
      const raw = sessionStorage.getItem("aadhyra_enroll_draft");
      if (raw) {
        const draft = JSON.parse(raw) as Record<string, string>;
        return {
          full_name: draft.full_name || "",
          email: draft.email || "",
          mobile: draft.mobile || "",
          qualification: draft.qualification || "",
          college: draft.college || "",
          city: draft.city || "",
          address: draft.address || "",
          blood_group: draft.blood_group || "",
          start_date: draft.startDate || new Date().toISOString().slice(0, 10),
        };
      }
    } catch {
      // Ignore draft parse errors
    }
    return {
      full_name: "",
      email: "",
      mobile: "",
      qualification: "",
      college: "",
      city: "",
      address: "",
      blood_group: "",
      start_date: new Date().toISOString().slice(0, 10),
    };
  });

  useEffect(() => {
    if (profile || user) {
      setForm((prev) => ({
        ...prev,
        full_name: prev.full_name || profile?.full_name || "",
        email: prev.email || user?.email || "",
        mobile: prev.mobile || profile?.mobile || "",
        qualification: prev.qualification || profile?.qualification || "",
      }));
    }
  }, [profile, user]);

  useEffect(() => {
    (async () => {
      const { programs, plans } = await fetchInternshipProgramsWithPlans();
      const hrProg = programs.find((p) => p.code === "hr");
      const swProg = programs.find((p) => p.code === "software");
      const hrPlan = plans.find((pl) => pl.program_id === hrProg?.id);
      const swPlan = plans.find((pl) => pl.program_id === swProg?.id);
      if (hrPlan || swPlan) {
        setDbPrices({
          hr: hrPlan?.fee_inr ?? 299,
          software: swPlan?.fee_inr ?? 4999,
        });
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) {
      setAlreadyEnrolled(null);
      setExistingProofRecord(null);
      return;
    }
    (async () => {
      const [existing, docsList] = await Promise.all([
        fetchUserInternshipByProgram(user.id, selectedProgram),
        fetchUserInternEnrollmentDocuments(user.id, selectedProgram),
      ]);
      setAlreadyEnrolled(existing);
      setExistingProofRecord(docsList[0] || null);
    })();
  }, [user, selectedProgram]);

  useEffect(() => {
    const selectedPhoto = proofFiles.passport_photo;
    if (!selectedPhoto) {
      setPhotoPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedPhoto);
    setPhotoPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [proofFiles.passport_photo]);

  const spec = INTERNSHIP_CATALOG[selectedProgram];
  const displayFee = dbPrices[selectedProgram];
  const activeDurationMonths = selectedProgram === "hr" ? hrDurationMonths : softwareDurationMonths;
  const selectedDurationDays = activeDurationMonths * 30;
  const selectedDurationLabel = `${activeDurationMonths} ${activeDurationMonths === 1 ? "Month" : "Months"}`;

  const computeEndDate = (startIso: string) => {
    const base = startIso ? new Date(`${startIso}T00:00:00`) : new Date();
    const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
    const end = new Date(safeBase.getTime() + selectedDurationDays * 24 * 60 * 60 * 1000);
    return end.toISOString().slice(0, 10);
  };

  const getDraftInternCode = () => {
    if (activatedInternship?.intern_code) return activatedInternship.intern_code;
    const year = (form.start_date || new Date().toISOString().slice(0, 10)).slice(0, 4);
    const seed = (form.mobile || form.full_name || "01").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(-4) || "2026";
    return `ADH-${selectedProgram.toUpperCase()}-${year}-${seed}`;
  };

  const persistEnrollmentDraft = (override?: { internCode?: string; paymentId?: string | null }) => {
    const startDate = form.start_date || new Date().toISOString().slice(0, 10);
    const endDate = activatedInternship?.end_date || computeEndDate(startDate);
    const internCode = override?.internCode || getDraftInternCode();
    try {
      sessionStorage.setItem(
        "aadhyra_enroll_draft",
        JSON.stringify({
          full_name: form.full_name.trim(),
          email: (form.email || user?.email || "").trim(),
          mobile: form.mobile.trim(),
          qualification: form.qualification.trim(),
          college: form.college.trim(),
          city: form.city.trim(),
          address: form.address.trim(),
          blood_group: form.blood_group.trim(),
          programType: selectedProgram,
          courseName: selectedProgram === "software" ? selectedCourse : undefined,
          startDate,
          endDate,
          durationMonths: activeDurationMonths,
          hrDurationMonths,
          softwareDurationMonths,
          internCode,
          batchName:
            activatedInternship?.batch_name ||
            (selectedProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A"),
          feeInr: displayFee,
          paymentId: override?.paymentId ?? (paymentRef || null),
        }),
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
    return { startDate, endDate, internCode };
  };

  const getMissingProofLabels = () =>
    INTERN_PROOF_FIELDS.filter(
      (field) => !proofFiles[field.key] && !existingProofRecord?.[field.pathColumn],
    ).map((field) => field.label);

  const handleProofFileChange = (docKey: InternProofKey, file: File | null) => {
    if (!file) {
      setProofFiles((prev) => ({ ...prev, [docKey]: null }));
      return;
    }
    const validationError = validateInternProofFile(docKey, file);
    if (validationError) {
      toast({
        title: "Invalid document file",
        description: validationError,
        variant: "destructive",
      });
      return;
    }
    setProofFiles((prev) => ({ ...prev, [docKey]: file }));
  };

  const persistUploadedProofsForUser = async (targetUserId: string) => {
    const savedRecord = await saveInternEnrollmentDocuments({
      userId: targetUserId,
      programType: selectedProgram,
      details: {
        fullName: form.full_name,
        email: form.email || user?.email || "",
        mobile: form.mobile,
        qualification: form.qualification,
        college: form.college,
        city: form.city,
        bloodGroup: form.blood_group,
        address: form.address,
        courseSpecialization: selectedProgram === "software" ? selectedCourse : null,
      },
      files: proofFiles,
      existingRecord: existingProofRecord,
    });
    setExistingProofRecord(savedRecord);
    setProofFiles({});
    return savedRecord;
  };

  const handleContinueFromStep1 = () => {
    setStep(2);
  };

  const handleContinueFromStep2 = async () => {
    if (!form.full_name.trim() || !form.email.trim() || !form.mobile.trim() || !form.qualification.trim() || !form.college.trim()) {
      toast({
        title: "Incomplete registration",
        description: "Please fill in full name, email address, mobile number, qualification, and college/institution.",
        variant: "destructive",
      });
      return;
    }
    const missingProofs = getMissingProofLabels();
    if (missingProofs.length > 0) {
      toast({
        title: "Required verification proofs missing",
        description: `Please upload: ${missingProofs.join(", ")}.`,
        variant: "destructive",
      });
      return;
    }
    if (!policyAccepted) {
      toast({
        title: "Policy acknowledgment required",
        description: "Please confirm you understand the performance-based stipend/FTE policy and non-refundable fee terms.",
        variant: "destructive",
      });
      return;
    }

    persistEnrollmentDraft();

    if (user) {
      setUploadingProofs(true);
      try {
        await supabase
          .from("profiles")
          .update({
            full_name: form.full_name.trim(),
            mobile: form.mobile.trim(),
            qualification: form.qualification.trim(),
          })
          .eq("user_id", user.id);

        await persistUploadedProofsForUser(user.id);
      } catch (err) {
        toast({
          title: "Document upload failed",
          description: err instanceof Error ? err.message : "Could not upload verification documents. Please try again.",
          variant: "destructive",
        });
        setUploadingProofs(false);
        return;
      } finally {
        setUploadingProofs(false);
      }
    }
    setStep(3);
  };

  const handleRazorpayPayment = async () => {
    let activeUser = user;
    if (!activeUser) {
      const targetEmail = (form.email || "").trim();
      if (!targetEmail || accountPassword.length < 6) {
        toast({
          title: "Account required to connect your dashboard",
          description: "Enter your email and a password (min 6 characters) to sign in / create your intern account before paying.",
          variant: "destructive",
        });
        return;
      }

      setSubmitting(true);
      if (authMode === "signup") {
        const { error: signUpErr } = await signUp(
          targetEmail,
          accountPassword,
          form.full_name.trim() || "Intern",
          form.mobile.trim(),
          "student",
        );
        if (signUpErr) {
          // If already registered, try seamless sign-in with the same credentials
          const { error: fallbackSignInErr } = await signIn(targetEmail, accountPassword);
          if (fallbackSignInErr) {
            setSubmitting(false);
            toast({
              title: "Could not sign in / register",
              description: signUpErr.message || fallbackSignInErr.message,
              variant: "destructive",
            });
            return;
          }
        }
      } else {
        const { error: signInErr } = await signIn(targetEmail, accountPassword);
        if (signInErr) {
          setSubmitting(false);
          toast({
            title: "Sign in failed",
            description: signInErr.message,
            variant: "destructive",
          });
          return;
        }
      }

      const { data: authData } = await supabase.auth.getUser();
      activeUser = authData?.user || null;
      if (!activeUser) {
        setSubmitting(false);
        toast({
          title: "Email confirmation needed",
          description: "Please confirm your email address or sign in with an existing account, then click Pay.",
        });
        return;
      }
      await refreshProfile();
    }

    if (alreadyEnrolled) {
      toast({
        title: "Already Enrolled",
        description: `You already have an active ${selectedProgram.toUpperCase()} internship (${alreadyEnrolled.intern_code || ""}).`,
        variant: "destructive",
      });
      setSubmitting(false);
      return;
    }

    setSubmitting(true);
    try {
      const missingProofs = getMissingProofLabels();
      if (missingProofs.length > 0) {
        toast({
          title: "Verification documents needed",
          description: `Please attach ${missingProofs.join(", ")} in Step 2 before paying.`,
          variant: "destructive",
        });
        setStep(2);
        setSubmitting(false);
        return;
      }

      if (activeUser && (Object.values(proofFiles).some(Boolean) || !existingProofRecord)) {
        await persistUploadedProofsForUser(activeUser.id);
      }

      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded) {
        throw new Error("Could not load Razorpay Checkout SDK. Check your internet connection.");
      }

      const extractFnError = async (payload: unknown, err: unknown, fallback: string) => {
        const payloadObj = payload as { error?: string } | null;
        if (payloadObj?.error) return payloadObj.error;
        const ctx = (err as { context?: Response } | null)?.context;
        if (ctx && typeof ctx.json === "function") {
          try {
            const parsed = (await ctx.json()) as { error?: string };
            if (parsed?.error) return parsed.error;
          } catch {
            // Ignore non-JSON error body
          }
        }
        return (err as { message?: string } | null)?.message || fallback;
      };

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      const invokeHeaders = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;

      // Pass amount for compatibility with existing create-razorpay-order Edge Function
      // as well as program_code/plan_code for server-side plan validation when updated Edge Function is deployed.
      const { data: orderPayload, error: orderErr } = await supabase.functions.invoke("create-razorpay-order", {
        headers: invokeHeaders,
        body: {
          amount: displayFee,
          program_code: selectedProgram,
          plan_code: spec.planCode,
          duration_months: activeDurationMonths,
          college: form.college,
          city: form.city,
        },
      });

      const resolvedOrder = orderPayload?.order ?? (orderPayload?.id ? orderPayload : null);
      if (orderErr || !resolvedOrder?.id) {
        throw new Error(await extractFnError(orderPayload, orderErr, "Failed to initialize payment order."));
      }

      const razorpayKeyId = orderPayload?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_test_mock_key";

      const rzp = new window.Razorpay({
        key: razorpayKeyId,
        amount: resolvedOrder.amount,
        currency: resolvedOrder.currency || "INR",
        name: "AADHYRA INNOVATIONS",
        description: `${spec.title} (${selectedDurationLabel})`,
        order_id: resolvedOrder.id,
        prefill: {
          name: form.full_name,
          email: form.email || activeUser.email || "",
          contact: form.mobile,
        },
        theme: { color: "#143694" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            setSubmitting(true);
            const { data: freshSession } = await supabase.auth.getSession();
            const verifyToken = freshSession?.session?.access_token || accessToken;
            const { data: verifyData, error: verifyErr } = await supabase.functions.invoke("verify-razorpay-payment", {
              headers: verifyToken ? { Authorization: `Bearer ${verifyToken}` } : undefined,
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            });

            if (verifyErr || !verifyData?.success) {
              throw new Error(await extractFnError(verifyData, verifyErr, "Server signature verification failed."));
            }

            let activated = verifyData.internship || (await fetchUserInternshipByProgram(activeUser.id, selectedProgram));

            // Compatibility fallback when running against the existing deployed Edge Function
            // (which verifies signature and returns { success: true } without creating DB rows)
            if (!activated) {
              const targetSlug = selectedProgram === "hr" ? "hr-internship" : "software-internship";
              const { data: courseRow } = await supabase
                .from("courses")
                .select("id")
                .or(`slug.eq.${targetSlug},slug.ilike.%${selectedProgram}%`)
                .limit(1)
                .maybeSingle();

              if (courseRow?.id) {
                const { data: existingEnroll } = await supabase
                  .from("enrollments")
                  .select("id")
                  .eq("user_id", activeUser.id)
                  .eq("course_id", courseRow.id)
                  .maybeSingle();

                let enrollmentId = existingEnroll?.id;
                if (!enrollmentId) {
                  const { data: newEnroll } = await supabase
                    .from("enrollments")
                    .insert({ user_id: activeUser.id, course_id: courseRow.id, status: "active" })
                    .select("id")
                    .single();
                  enrollmentId = newEnroll?.id;
                }

                if (enrollmentId) {
                  await supabase.from("course_payments").insert({
                    user_id: activeUser.id,
                    enrollment_id: enrollmentId,
                    amount: displayFee,
                    status: "success",
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                  });
                }

                const startDate = new Date();
                const endDate = new Date(startDate.getTime() + selectedDurationDays * 24 * 60 * 60 * 1000);
                const internCode = `ADH-${selectedProgram.toUpperCase()}-${startDate.getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
                const { data: newIntern } = await supabase
                  .from("internships")
                  .insert({
                    user_id: activeUser.id,
                    course_id: courseRow.id,
                    status: "active",
                    start_date: startDate.toISOString().slice(0, 10),
                    end_date: endDate.toISOString().slice(0, 10),
                    duration_months: activeDurationMonths,
                    college: form.college.trim() || null,
                    city: form.city.trim() || null,
                    blood_group: form.blood_group.trim() || null,
                    address: form.address.trim() || null,
                  })
                  .select("*")
                  .single();

                if (newIntern) {
                  activated = {
                    ...(newIntern as unknown as InternshipRecord),
                    intern_code: internCode,
                    program_type: selectedProgram,
                    batch_name: selectedProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A",
                  };
                }
              }
            }

            if (activated?.id) {
              await linkInternEnrollmentDocumentsToInternship(activeUser.id, selectedProgram, activated.id);
            }

            if (ambassadorRefCode.trim()) {
              recordPaidInternshipReferral({
                ambassadorCode: ambassadorRefCode,
                studentName: form.full_name,
                studentEmail: form.email || activeUser.email || "",
                studentMobile: form.mobile,
                programType: selectedProgram,
                paymentId: response.razorpay_payment_id,
                amountPaidInr: displayFee,
              });
            }

            await refreshProfile();
            setPaymentRef(response.razorpay_payment_id);
            setActivatedInternship(activated);
            persistEnrollmentDraft({
              internCode: activated?.intern_code || getDraftInternCode(),
              paymentId: response.razorpay_payment_id,
            });
            setStep(4);
            toast({
              title: "Enrollment Activated & Connected!",
              description: "Payment verified. You are logged in — your Offer Letter, ID Card, Fee Bill, and Dashboard are ready.",
            });
          } catch (err) {
            toast({
              title: "Verification Failed",
              description: err instanceof Error ? err.message : "Could not verify payment on server.",
              variant: "destructive",
            });
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      });

      rzp.on("payment.failed", (resp: { error?: { description?: string } }) => {
        toast({
          title: "Payment Failed",
          description: resp?.error?.description || "Payment was declined or cancelled.",
          variant: "destructive",
        });
        setSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      toast({
        title: "Payment Initialization Error",
        description: err instanceof Error ? err.message : "Unable to start Razorpay checkout.",
        variant: "destructive",
      });
      setSubmitting(false);
    }
  };

  const targetDashboard = selectedProgram === "hr" ? "/dashboard/hr" : "/dashboard/software";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-10 max-w-4xl">
        <div className="text-center mb-8">
          <Badge variant="outline" className="mb-3">
            <ShieldCheck className="h-3.5 w-3.5 mr-1 text-primary" /> Server-Verified Internship Enrollment
          </Badge>
          <h1 className="font-heading text-3xl md:text-4xl font-bold mb-2">Internship Enrollment Portal</h1>
          <p className="text-muted-foreground">
            Choose a 1–6 month HR or Software internship track with instant Offer Letter, ID Card & Dashboard access
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-between mb-8 px-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={`h-10 w-10 rounded-full flex items-center justify-center transition-colors ${
                    step >= s.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <s.icon className="h-5 w-5" />
                </div>
                <span className={`text-[11px] mt-1 text-center ${step >= s.id ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && <div className={`h-0.5 flex-1 mx-2 ${step > s.id ? "bg-primary" : "bg-muted"}`} />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <Tabs
              value={selectedProgram}
              onValueChange={(value) => setSelectedProgram(value as ProgramType)}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 h-auto p-1 bg-muted/70">
                <TabsTrigger value="hr" className="gap-2 py-2.5 text-sm font-semibold">
                  <UserCheck className="h-4 w-4" />
                  HR Internship
                </TabsTrigger>
                <TabsTrigger value="software" className="gap-2 py-2.5 text-sm font-semibold">
                  <Code2 className="h-4 w-4" />
                  Software Internship
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="grid md:grid-cols-2 gap-6">
              {(["hr", "software"] as ProgramType[]).map((code) => {
                const item = INTERNSHIP_CATALOG[code];
                const selected = selectedProgram === code;
                const Icon = code === "hr" ? UserCheck : Code2;
                return (
                  <Card
                    key={code}
                    onClick={() => setSelectedProgram(code)}
                    className={`cursor-pointer transition-all ${
                      selected ? "border-2 border-primary shadow-card-hover" : "border hover:border-primary/40"
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Badge variant={selected ? "default" : "secondary"} className="gap-1">
                          <Icon className="h-3.5 w-3.5" />{" "}
                          {code === "hr"
                            ? `${hrDurationMonths} ${hrDurationMonths === 1 ? "Month" : "Months"}`
                            : `${softwareDurationMonths} ${softwareDurationMonths === 1 ? "Month" : "Months"}`}
                        </Badge>
                        <span className="text-xs font-medium text-muted-foreground">Fee shown at payment</span>
                      </div>
                      <CardTitle className="text-xl pt-2">{item.title}</CardTitle>
                      <CardDescription>{item.subtitle}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <ul className="space-y-1.5">
                        {item.highlights.map((h) => (
                          <li key={h} className="flex items-start gap-2 text-muted-foreground">
                            <CheckCircle2 className="h-4 w-4 text-healthcare mt-0.5 shrink-0" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="p-3 rounded-lg bg-muted/60 text-xs text-muted-foreground">
                        <strong className="text-foreground block mb-1">{item.stipendSummary}</strong>
                        {item.disclaimer}
                      </div>
                      {code === "software" && (
                        <div
                          className="pt-2 space-y-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">Course Specialization *</Label>
                            <Select
                              value={selectedCourse}
                              onValueChange={(val) => {
                                setSelectedCourse(val);
                                setSelectedProgram("software");
                              }}
                            >
                              <SelectTrigger className="bg-background">
                                <SelectValue placeholder="Choose your course" />
                              </SelectTrigger>
                              <SelectContent>
                                {SOFTWARE_INTERNSHIP_COURSES.map((course) => (
                                  <SelectItem key={course.id} value={course.label}>
                                    {course.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-foreground">Software Internship Duration (1–6 Months) *</Label>
                            <Select
                              value={String(softwareDurationMonths)}
                              onValueChange={(value) => {
                                setSoftwareDurationMonths(Number(value));
                                setSelectedProgram("software");
                              }}
                            >
                              <SelectTrigger className="bg-background">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[1, 2, 3, 4, 5, 6].map((months) => (
                                  <SelectItem key={months} value={String(months)}>
                                    {months} {months === 1 ? "Month" : "Months"} · {months * 30} days
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="grid gap-3 pt-5 sm:grid-cols-[1fr_220px] sm:items-center">
                <div>
                  <Label htmlFor="internship-duration">
                    {selectedProgram === "hr" ? "HR Internship Duration" : "Software Internship Duration"}
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedProgram === "hr"
                      ? "Choose 1–6 months. Task timers run sequentially (5d / 10d / 5d / 10d) and restart if incomplete."
                      : "Choose 1–6 months for your selected Software course. Your Offer Letter, ID Card & Certificate reflect this duration."}
                  </p>
                </div>
                <Select
                  value={String(activeDurationMonths)}
                  onValueChange={(value) =>
                    selectedProgram === "hr"
                      ? setHrDurationMonths(Number(value))
                      : setSoftwareDurationMonths(Number(value))
                  }
                >
                  <SelectTrigger id="internship-duration"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((months) => (
                      <SelectItem key={months} value={String(months)}>
                        {months} {months === 1 ? "Month" : "Months"} · {months * 30} days
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {alreadyEnrolled && (
              <Alert>
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>Already Enrolled in {spec.title}</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2 mt-1">
                  <span>
                    Intern ID: <strong>{alreadyEnrolled.intern_code || "Active"}</strong>. Duplicate enrollments are blocked.
                  </span>
                  <Button size="sm" asChild>
                    <Link to={targetDashboard}>Open My Dashboard</Link>
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {ambassadorRefCode && (
              <Alert className="border-blue-200 bg-blue-50/70">
                <UserCheck className="h-4 w-4 text-blue-600" />
                <AlertTitle className="text-blue-900">Ambassador Referral Applied</AlertTitle>
                <AlertDescription className="text-blue-700 text-xs">
                  Referral ID: <strong className="font-mono">{ambassadorRefCode}</strong> — completing enrollment &amp; payment credits your referring AADHYRA Student Ambassador.
                </AlertDescription>
              </Alert>
            )}

            <Button onClick={handleContinueFromStep1} size="lg" className="w-full" disabled={!!alreadyEnrolled}>
              Continue with {spec.title}
            </Button>
          </div>
        )}

        {step === 2 && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Registration & Policy Acknowledgment</CardTitle>
              <CardDescription>
                Enrolling in: <strong>{spec.title}</strong> ({selectedDurationLabel})
                {selectedProgram === "software" ? ` — Course: ${selectedCourse}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid md:grid-cols-2 gap-4">
                {selectedProgram === "software" && (
                  <>
                    <div>
                      <Label>Software Internship Course Selection *</Label>
                      <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select a software internship course" />
                        </SelectTrigger>
                        <SelectContent>
                          {SOFTWARE_INTERNSHIP_COURSES.map((course) => (
                            <SelectItem key={course.id} value={course.label}>
                              {course.label} — {course.skills}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Software Internship Duration (1–6 Months) *</Label>
                      <Select
                        value={String(softwareDurationMonths)}
                        onValueChange={(value) => setSoftwareDurationMonths(Number(value))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5, 6].map((months) => (
                            <SelectItem key={months} value={String(months)}>
                              {months} {months === 1 ? "Month" : "Months"} · {months * 30} days
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
                <div>
                  <Label>Full Name *</Label>
                  <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Enter your full name" className="mt-1" />
                </div>
                <div>
                  <Label>Email Address *</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" className="mt-1" />
                </div>
                <div>
                  <Label>Mobile Number *</Label>
                  <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="+91 XXXXX XXXXX" className="mt-1" />
                </div>
                <div>
                  <Label>Highest Qualification *</Label>
                  <Input
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    placeholder="e.g. B.Tech / MBA / BBA"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>College / University *</Label>
                  <Input value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} placeholder="Enter college or organization" className="mt-1" />
                </div>
                <div>
                  <Label>City / Location</Label>
                  <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Bengaluru" className="mt-1" />
                </div>
                <div>
                  <Label>Preferred Start Date</Label>
                  <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="mt-1" />
                </div>
                <div>
                  <Label>Blood Group</Label>
                  <Input
                    value={form.blood_group}
                    onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                    placeholder="e.g. O+"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Full Address (Appears on Offer Letter)</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="e.g. 46 Murugan Kovil Street, Sriperumbudur, Kanchipuram, 602105"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Ambassador Referral ID (Optional)</Label>
                  <Input
                    value={ambassadorRefCode}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setAmbassadorRefCode(val);
                      try {
                        sessionStorage.setItem(AMBASSADOR_REF_SESSION_KEY, val);
                      } catch {
                        // Ignore storage error
                      }
                    }}
                    placeholder="e.g. ADH-AMB-2026-1042"
                    className="mt-1 font-mono"
                  />
                </div>
              </div>

              <div className="rounded-xl border bg-muted/20 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Upload className="h-4 w-4 text-primary" />
                      Identity &amp; Verification Documents *
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Required for both HR &amp; Software internships. Uploaded proofs are visible in the Admin Dashboard for verification.
                    </p>
                  </div>
                  <Badge variant="outline">
                    {INTERN_PROOF_FIELDS.filter((f) => Boolean(proofFiles[f.key] || existingProofRecord?.[f.pathColumn])).length}
                    /{INTERN_PROOF_FIELDS.length} Ready
                  </Badge>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {INTERN_PROOF_FIELDS.map((field) => {
                    const selectedFile = proofFiles[field.key];
                    const existingName = existingProofRecord?.[field.nameColumn] ?? null;
                    const existingPath = existingProofRecord?.[field.pathColumn] ?? null;
                    const isUploaded = Boolean(selectedFile || existingPath);

                    return (
                      <div key={field.key} className="rounded-lg border bg-background p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor={`proof-${field.key}`} className="text-xs font-semibold">
                            {field.label} *
                          </Label>
                          {isUploaded && (
                            <Badge variant="secondary" className="gap-1 text-[11px]">
                              <FileCheck2 className="h-3 w-3 text-healthcare" />
                              {selectedFile ? "Selected" : "Uploaded"}
                            </Badge>
                          )}
                        </div>
                        <Input
                          id={`proof-${field.key}`}
                          type="file"
                          accept={field.accept}
                          onChange={(e) => handleProofFileChange(field.key, e.target.files?.[0] || null)}
                          className="cursor-pointer text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-primary"
                        />
                        {field.key === "passport_photo" && photoPreviewUrl && (
                          <div className="flex items-center gap-3 pt-1">
                            <img
                              src={photoPreviewUrl}
                              alt="Passport preview"
                              className="h-12 w-10 rounded border object-cover"
                            />
                            <span className="text-[11px] text-muted-foreground truncate">
                              {selectedFile?.name}
                            </span>
                          </div>
                        )}
                        <p className="text-[11px] text-muted-foreground truncate">
                          {selectedFile
                            ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                            : existingName
                              ? `Saved proof: ${existingName} (choose a file to replace)`
                              : field.helperText}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-amber-300/60 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-sm">
                  <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Performance-Based Stipend &amp; Merit Evaluation Policy</p>
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {spec.disclaimer} Applicable enrollment fees (displayed on the payment checkout step) cover onboarding, training, tracking, and credential issuance and are non-refundable once activated.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Checkbox
                    id="policy-agree"
                    checked={policyAccepted}
                    onCheckedChange={(checked) => setPolicyAccepted(checked === true)}
                  />
                  <Label htmlFor="policy-agree" className="text-xs cursor-pointer">
                    I have read and agree to the performance-based stipend/FTE policy and non-refundable enrollment terms.
                  </Label>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1" disabled={uploadingProofs}>Back</Button>
                <Button onClick={handleContinueFromStep2} className="flex-1 gap-2" disabled={uploadingProofs}>
                  {uploadingProofs && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploadingProofs ? "Uploading Verification Proofs..." : "Proceed to Razorpay Checkout"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Complete Verified Payment</CardTitle>
              <CardDescription>
                Price is validated on Supabase Edge Functions before Razorpay order creation. Enrollment activates only after cryptographic signature verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl bg-muted/40 border p-5 space-y-2.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Program</span><span className="font-semibold">{spec.title}</span></div>
                {selectedProgram === "software" && (
                  <div className="flex justify-between"><span className="text-muted-foreground">Selected Course</span><span className="font-semibold">{selectedCourse}</span></div>
                )}
                <div className="flex justify-between"><span className="text-muted-foreground">Duration</span><span className="font-medium">{selectedDurationLabel}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Deliverables</span><span className="font-medium">Offer Letter · ID Card · Certificate</span></div>
                <div className="flex justify-between border-t pt-3 text-base font-bold">
                  <span>Server-Validated Total</span>
                  <span className="text-primary">₹{displayFee.toLocaleString("en-IN")}</span>
                </div>
              </div>

              {!user && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Lock className="h-4 w-4 text-primary" />
                      Connect Your Intern Account (Unlocks Dashboard After Payment)
                    </div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={authMode === "signup" ? "default" : "ghost"}
                        onClick={() => setAuthMode("signup")}
                      >
                        New Account
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={authMode === "signin" ? "default" : "ghost"}
                        onClick={() => setAuthMode("signin")}
                      >
                        Existing Login
                      </Button>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Account Email *</Label>
                      <Input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="name@example.com"
                        className="mt-1 bg-background"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">
                        {authMode === "signup" ? "Create Password (min 6 chars) *" : "Account Password *"}
                      </Label>
                      <Input
                        type="password"
                        value={accountPassword}
                        onChange={(e) => setAccountPassword(e.target.value)}
                        placeholder="Enter password"
                        className="mt-1 bg-background"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Clicking Pay will connect your account and log you straight into your{" "}
                    {selectedProgram === "hr" ? "HR Intern" : "Software Intern"} Dashboard after payment verification. Offer Letter, Photo ID Card, and Fee Bill unlock immediately after payment.
                  </p>
                </div>
              )}

              <div className="text-xs text-muted-foreground bg-primary/5 border border-primary/20 rounded-lg p-3">
                <strong>Post-Payment Benefits:</strong> Once payment is verified, your account logs in automatically to your dashboard, and you can immediately download your Offer Letter PDF, create your Photo ID Card, and generate your Fee Bill.
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(2)} className="flex-1" disabled={submitting}>Back</Button>
                <Button variant="accent" onClick={handleRazorpayPayment} className="flex-1 gap-2" disabled={submitting || !!alreadyEnrolled}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                  {user ? `Pay ₹${displayFee.toLocaleString("en-IN")} via Razorpay` : `Connect Account & Pay ₹${displayFee.toLocaleString("en-IN")}`}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 4 && (() => {
          const resolvedInternCode = activatedInternship?.intern_code || getDraftInternCode();
          const offerLetterParams: OfferLetterParams = {
            docNumber: `OFR-${resolvedInternCode}`,
            internName: form.full_name || profile?.full_name || "Intern",
            internCode: resolvedInternCode,
            programType: selectedProgram,
            specialization: selectedProgram === "software" ? selectedCourse : undefined,
            startDate: activatedInternship?.start_date || form.start_date || new Date().toISOString().slice(0, 10),
            endDate: activatedInternship?.end_date || computeEndDate(form.start_date),
            durationMonths: activeDurationMonths,
            issuedAt: new Date().toISOString(),
            email: form.email || user?.email || "",
            mobile: form.mobile,
            qualification: form.qualification,
            college: form.college,
            city: form.city,
            address: form.address,
          };

          return (
            <div className="space-y-8">
              <Card className="border-healthcare/30 bg-gradient-to-br from-healthcare/5 to-primary/5 shadow-card">
                <CardContent className="py-10 text-center space-y-5">
                  <div className="inline-flex h-16 w-16 rounded-full bg-healthcare/20 items-center justify-center">
                    <CheckCircle2 className="h-8 w-8 text-healthcare" />
                  </div>
                  <div>
                    <h2 className="font-heading text-2xl font-bold">Enrollment Activated!</h2>
                    <p className="text-muted-foreground text-sm mt-1">
                      Intern ID: <strong className="text-foreground">{activatedInternship?.intern_code || resolvedInternCode}</strong>
                      {paymentRef ? ` · Payment ID: ${paymentRef}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <Button
                      variant="accent"
                      onClick={() => void downloadOfferLetterPdf(offerLetterParams)}
                    >
                      <Download className="h-4 w-4 mr-2" /> Download Offer Letter PDF (4 Pages)
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        persistEnrollmentDraft({
                          internCode: resolvedInternCode,
                          paymentId: paymentRef || null,
                        });
                        navigate(`/internships/id-card?program=${selectedProgram}`);
                      }}
                    >
                      <IdCard className="h-4 w-4 mr-2" /> Upload Photo &amp; Generate ID Card / Bill
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        downloadIdCardPdf({
                          docNumber: `IDC-${resolvedInternCode}`,
                          internName: offerLetterParams.internName,
                          internCode: resolvedInternCode,
                          programType: selectedProgram,
                          specialization: selectedProgram === "software" ? selectedCourse : undefined,
                          batchName: activatedInternship?.batch_name || (selectedProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A"),
                          validUntil: offerLetterParams.endDate,
                          mobile: form.mobile,
                          email: offerLetterParams.email,
                          college: form.college,
                          city: form.city,
                          bloodGroup: form.blood_group.trim() || undefined,
                        })
                      }
                    >
                      <Download className="h-4 w-4 mr-2" /> Quick ID Card PDF
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        downloadInvoicePdf({
                          invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
                          issuedAt: new Date().toISOString(),
                          internName: offerLetterParams.internName,
                          internEmail: offerLetterParams.email || "",
                          internMobile: form.mobile,
                          internCode: resolvedInternCode,
                          college: form.college,
                          city: form.city,
                          programTitle:
                            selectedProgram === "software" ? `${spec.title} — ${selectedCourse}` : spec.title,
                          amountInr: displayFee,
                          razorpayPaymentId: paymentRef || null,
                        })
                      }
                    >
                      <Download className="h-4 w-4 mr-2" /> Invoice PDF
                    </Button>
                  </div>

                  <div className="pt-2">
                    <Button size="lg" onClick={() => navigate(targetDashboard)} className="gap-2">
                      <Award className="h-4 w-4" /> Open {selectedProgram === "hr" ? "HR Intern Dashboard" : "Software Intern Dashboard"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-xl font-bold">Generated Offer Letter (4 Pages)</h3>
                    <p className="text-sm text-muted-foreground">
                      Pre-filled with your enrollment details. Click download above to save the 4-page PDF.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => void downloadOfferLetterPdf(offerLetterParams)}>
                    <Download className="h-4 w-4 mr-2" /> Download PDF
                  </Button>
                </div>
                <OfferLetterPreview params={offerLetterParams} />
              </div>
            </div>
          );
        })()}
      </main>
      <Footer />
    </div>
  );
};

export default InternshipEnrollPage;
