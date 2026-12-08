import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Award,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  IdCard,
  Lock,
  Loader2,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { INTERNSHIP_CATALOG, SOFTWARE_INTERNSHIP_COURSES, type ProgramType } from "@/types/internship";
import { fetchInternshipProgramsWithPlans, fetchUserInternshipByProgram, untypedSupabase } from "@/lib/internshipDb";
import { downloadIdCardPdf, downloadInvoicePdf, downloadOfferLetterPdf } from "@/lib/pdfGenerators";
import aadhyraLogo from "@/assets/aadhyra-logo.png";

interface EnrollDraft {
  full_name?: string;
  email?: string;
  mobile?: string;
  qualification?: string;
  college?: string;
  city?: string;
  address?: string;
  blood_group?: string;
  programType?: ProgramType;
  courseName?: string;
  durationMonths?: number;
  startDate?: string;
  endDate?: string;
  internCode?: string;
  batchName?: string;
  feeInr?: number;
  paymentId?: string | null;
}

interface IdCardCreatorPageProps {
  embedded?: boolean;
}

function addDaysIso(startIso: string, days: number): string {
  const base = startIso ? new Date(`${startIso}T00:00:00`) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  return new Date(safeBase.getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Resize & center-crop any uploaded image into a clean portrait JPEG Data URL for jsPDF compatibility. */
function processPortraitPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format. Please choose a JPG, PNG, or WebP photo."));
      img.onload = () => {
        const targetW = 300;
        const targetH = 340;
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);

        const srcAspect = img.width / img.height;
        const targetAspect = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcAspect > targetAspect) {
          sw = img.height * targetAspect;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetAspect;
          sy = (img.height - sh) / 2;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/jpeg", 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const IdCardCreatorPage = ({ embedded = false }: IdCardCreatorPageProps) => {
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialProgram: ProgramType =
    params.get("program") === "software" ? "software" : "hr";

  const [programType, setProgramType] = useState<ProgramType>(initialProgram);
  const [planFees, setPlanFees] = useState<Record<ProgramType, number>>({ hr: 299, software: 4999 });
  const [hasVerifiedEnrollment, setHasVerifiedEnrollment] = useState(false);
  const [verifiedProgramType, setVerifiedProgramType] = useState<ProgramType | null>(null);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>("");

  const todayIso = new Date().toISOString().slice(0, 10);
  const [details, setDetails] = useState({
    full_name: "",
    email: "",
    mobile: "",
    qualification: "",
    college: "",
    city: "",
    address: "",
    course_name: SOFTWARE_INTERNSHIP_COURSES[0].label,
    duration_months: initialProgram === "hr" ? 1 : 6,
    blood_group: "",
    intern_code: "",
    batch_name: initialProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A",
    start_date: todayIso,
    valid_until: addDaysIso(todayIso, INTERNSHIP_CATALOG[initialProgram].durationDays),
    invoice_number: `INV-${Date.now().toString().slice(-6)}`,
    amount_inr: String(INTERNSHIP_CATALOG[initialProgram].feeInr),
    payment_mode: "Online / Razorpay",
    payment_status: "PENDING",
    payment_id: "",
  });

  // Load enrollment draft from sessionStorage first (populated by Enrollment Details page)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("aadhyra_enroll_draft");
      if (!raw) return;
      const draft = JSON.parse(raw) as EnrollDraft;
      const resolvedProgram: ProgramType =
        params.get("program") === "software"
          ? "software"
          : params.get("program") === "hr"
          ? "hr"
          : embedded
          ? initialProgram
          : draft.programType || "hr";

      setProgramType(resolvedProgram);
      const draftMonths =
        Number.isInteger(Number(draft.durationMonths)) &&
        Number(draft.durationMonths) >= 1 &&
        Number(draft.durationMonths) <= 6
          ? Number(draft.durationMonths)
          : resolvedProgram === "hr"
          ? 1
          : 6;
      const start = draft.startDate || todayIso;
      const end = draft.endDate || addDaysIso(start, draftMonths * 30);

      setDetails((prev) => ({
        ...prev,
        duration_months: draftMonths,
        full_name: draft.full_name || prev.full_name,
        email: draft.email || prev.email,
        mobile: draft.mobile || prev.mobile,
        qualification: draft.qualification || prev.qualification,
        college: draft.college || prev.college,
        city: draft.city || prev.city,
        address: draft.address || prev.address,
        blood_group: draft.blood_group || prev.blood_group,
        course_name: draft.courseName || prev.course_name,
        intern_code: draft.internCode || prev.intern_code,
        batch_name: draft.batchName || (resolvedProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A"),
        start_date: start,
        valid_until: end,
        amount_inr: String(draft.feeInr ?? INTERNSHIP_CATALOG[resolvedProgram].feeInr),
      }));
    } catch {
      // Ignore malformed draft
    }
  }, [params, todayIso, embedded]);

  // Load authoritative plan fees + user profile / active internship if logged in
  useEffect(() => {
    (async () => {
      const { programs, plans } = await fetchInternshipProgramsWithPlans();
      const hrProg = programs.find((p) => p.code === "hr");
      const swProg = programs.find((p) => p.code === "software");
      const hrFee = plans.find((pl) => pl.program_id === hrProg?.id)?.fee_inr ?? 299;
      const swFee = plans.find((pl) => pl.program_id === swProg?.id)?.fee_inr ?? 4999;
      setPlanFees({ hr: hrFee, software: swFee });
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCheckingAccess(true);

    if (!user) {
      if (embedded) {
        setHasVerifiedEnrollment(false);
        setVerifiedProgramType(null);
        setDetails((prev) => ({ ...prev, payment_status: "PENDING", payment_id: "" }));
      }
      setCheckingAccess(false);
      return () => { cancelled = true; };
    }

    setDetails((prev) => ({
      ...prev,
      full_name: prev.full_name || profile?.full_name || "",
      email: prev.email || user.email || "",
      mobile: prev.mobile || profile?.mobile || "",
      qualification: prev.qualification || profile?.qualification || "",
    }));

    void (async () => {
      try {
        const active = await fetchUserInternshipByProgram(user.id, programType);
        const paymentVerified = Boolean(active && ["active", "completed"].includes(active.status));
        let paymentDetails: { amount?: number; razorpay_payment_id?: string | null } | null = null;
        if (paymentVerified && active?.enrollment_id) {
          const { data } = await untypedSupabase
            .from("course_payments")
            .select("amount, razorpay_payment_id")
            .eq("user_id", user.id)
            .eq("enrollment_id", active.enrollment_id)
            .eq("status", "completed")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          paymentDetails = data;
        }
        if (cancelled) return;

        setHasVerifiedEnrollment(paymentVerified);
        setVerifiedProgramType(paymentVerified ? programType : null);
        setDetails((prev) => ({
          ...prev,
          payment_status: paymentVerified ? "SUCCESS" : "PENDING",
          payment_id: paymentDetails?.razorpay_payment_id || "",
          amount_inr: paymentDetails?.amount ? String(paymentDetails.amount) : prev.amount_inr,
          intern_code: active?.intern_code || prev.intern_code,
          batch_name: active?.batch_name || prev.batch_name,
          start_date: active?.start_date || prev.start_date,
          valid_until: active?.end_date || prev.valid_until,
        }));
      } catch {
        if (cancelled) return;
        setHasVerifiedEnrollment(false);
        setVerifiedProgramType(null);
        setDetails((prev) => ({ ...prev, payment_status: "PENDING", payment_id: "" }));
      } finally {
        if (!cancelled) setCheckingAccess(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user, profile, programType, embedded]);

  const handleProgramChange = (nextProgram: ProgramType) => {
    setProgramType(nextProgram);
    const nextFee = planFees[nextProgram] ?? INTERNSHIP_CATALOG[nextProgram].feeInr;
    const nextEnd = addDaysIso(details.start_date, INTERNSHIP_CATALOG[nextProgram].durationDays);
    setDetails((prev) => ({
      ...prev,
      batch_name: nextProgram === "hr" ? "HR-Cohort-2026" : "Batch-2026-A",
      valid_until: nextEnd,
      amount_inr: String(nextFee),
      intern_code:
        prev.intern_code && prev.intern_code.startsWith("ADH-")
          ? prev.intern_code.replace(/^ADH-(HR|SW|SOFTWARE)-/, `ADH-${nextProgram === "hr" ? "HR" : "SW"}-`)
          : prev.intern_code,
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload a valid PNG, JPG, or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Photo size must be under 5 MB.");
      return;
    }
    try {
      const processed = await processPortraitPhoto(file);
      setPhotoDataUrl(processed);
      setPhotoName(file.name);
      toast.success("Photo uploaded to ID card preview.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load photo.");
    }
  };

  const resolvedCode =
    details.intern_code.trim() ||
    `ADH-${programType === "hr" ? "HR" : "SW"}-${(details.start_date || todayIso).slice(0, 4)}-${
      (details.mobile || details.full_name || "2026").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(-4) || "2026"
    }`;

  const resolvedAmount = Number(details.amount_inr) > 0 ? Number(details.amount_inr) : INTERNSHIP_CATALOG[programType].feeInr;
  const spec = INTERNSHIP_CATALOG[programType];
  const accessGranted = hasVerifiedEnrollment && verifiedProgramType === programType;

  const validateRequired = (requirePhoto: boolean) => {
    if (!accessGranted) {
      toast.error("Complete and verify your HR or Software internship payment to generate these documents.");
      return false;
    }
    if (!details.full_name.trim() || !details.mobile.trim()) {
      toast.error("Please enter Full Name and Mobile Number.");
      return false;
    }
    if (requirePhoto && !photoDataUrl) {
      toast.error("Please upload your passport/portrait photo first for ID card generation.");
      return false;
    }
    return true;
  };

  const handleDownloadIdCard = async () => {
    if (!validateRequired(true)) return;
    await downloadIdCardPdf({
      docNumber: `IDC-${resolvedCode}`,
      internName: details.full_name.trim(),
      internCode: resolvedCode,
      programType,
      specialization: programType === "software" ? details.course_name : undefined,
      batchName: details.batch_name.trim() || (programType === "hr" ? "HR-Cohort-2026" : "Batch-2026-A"),
      validUntil: details.valid_until || addDaysIso(details.start_date, spec.durationDays),
      mobile: details.mobile.trim(),
      email: details.email.trim(),
      college: details.college.trim(),
      city: details.city.trim(),
      bloodGroup: details.blood_group.trim(),
      photoDataUrl,
    });
    toast.success("Official Photo ID Card PDF downloaded.");
  };

  const handleDownloadBill = async () => {
    if (!validateRequired(false)) return;
    await downloadInvoicePdf({
      invoiceNumber: details.invoice_number.trim() || `INV-${Date.now().toString().slice(-6)}`,
      issuedAt: new Date().toISOString(),
      internName: details.full_name.trim(),
      internEmail: details.email.trim() || "-",
      internMobile: details.mobile.trim(),
      internCode: resolvedCode,
      college: details.college.trim(),
      city: details.city.trim(),
      programTitle: (() => {
        const months = Math.min(6, Math.max(1, Number(details.duration_months) || (programType === "hr" ? 1 : 6)));
        const dur = `${months} ${months === 1 ? "Month" : "Months"}`;
        return programType === "software"
          ? `${spec.title} — ${details.course_name} (${dur})`
          : `${spec.title} (${dur})`;
      })(),
      amountInr: resolvedAmount,
      razorpayPaymentId: details.payment_id.trim() || null,
      paymentMode: details.payment_mode,
      paymentStatus: details.payment_status,
    });
    toast.success("Fee Bill / Invoice PDF downloaded.");
  };

  const handleDownloadBoth = async () => {
    if (!validateRequired(true)) return;
    await handleDownloadIdCard();
    await handleDownloadBill();
  };

  const handleDownloadOfferLetter = async () => {
    if (!validateRequired(false)) return;
    await downloadOfferLetterPdf({
      docNumber: `OFR-${resolvedCode}`,
      internName: details.full_name.trim(),
      internCode: resolvedCode,
      programType,
      specialization: programType === "software" ? details.course_name : undefined,
      durationMonths: Math.min(6, Math.max(1, Number(details.duration_months) || (programType === "hr" ? 1 : 6))),
      startDate: details.start_date || todayIso,
      endDate: details.valid_until || addDaysIso(details.start_date, spec.durationDays),
      issuedAt: new Date().toISOString(),
      email: details.email.trim(),
      mobile: details.mobile.trim(),
      qualification: details.qualification.trim(),
      college: details.college.trim(),
      city: details.city.trim(),
      address: details.address.trim(),
    });
    toast.success("Offer Letter PDF downloaded.");
  };

  const initials = details.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("");

  const content = (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="mb-2 gap-1">
            <IdCard className="h-3.5 w-3.5 text-primary" /> ID Card & Fee Bill Generator
          </Badge>
          <h1 className="font-heading text-2xl md:text-3xl font-bold">
            Intern Photo ID Card & Bill Generator
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload your portrait photo, verify your enrollment details, and generate your official ID Card PDF & Fee Invoice Bill.
          </p>
        </div>
        {accessGranted && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={programType === "hr" ? "/dashboard/hr" : "/dashboard/software"} className="gap-1.5">
                <Award className="h-4 w-4" /> Open Dashboard
              </Link>
            </Button>
            <Button onClick={handleDownloadBoth} variant="accent" size="sm" className="gap-1.5">
              <Download className="h-4 w-4" /> Generate ID Card & Bill
            </Button>
          </div>
        )}
      </div>

      {checkingAccess ? (
        <Card className="max-w-xl mx-auto border-primary/25 shadow-card">
          <CardContent className="flex items-center justify-center gap-3 py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" /> Checking verified internship payment…
          </CardContent>
        </Card>
      ) : !accessGranted ? (
        <Card className="max-w-xl mx-auto border-primary/25 shadow-card">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Complete Payment to Unlock ID Card & Fee Bill</CardTitle>
            <CardDescription>
              Photo ID Card creation, Fee Bill generation, and Offer Letter download become available immediately after completing your internship payment.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-3">
            <div className="w-full max-w-xs text-left">
              <Label htmlFor="locked-internship-track">Internship track</Label>
              <Select value={programType} onValueChange={(value) => handleProgramChange(value as ProgramType)}>
                <SelectTrigger id="locked-internship-track" className="mt-1">
                  <SelectValue placeholder="Choose a track" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hr">HR Internship</SelectItem>
                  <SelectItem value="software">Software Internship</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button asChild variant="accent">
              <Link to={`/internships/enroll?program=${programType}`}>Complete Enrollment & Payment</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/internships">View Internship Tracks</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Photo upload + Details & Billing Form */}
        <Card className="lg:col-span-7 shadow-card">
          <CardHeader>
            <CardTitle>1. Upload Photo & Intern Details</CardTitle>
            <CardDescription>
              Details entered on the Enrollment page are pre-filled automatically. Upload your photo to embed it on the ID Card.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Photo Upload Box */}
            <div className="rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="h-28 w-24 rounded-lg bg-background border flex items-center justify-center overflow-hidden shrink-0">
                {photoDataUrl ? (
                  <img src={photoDataUrl} alt="Uploaded intern portrait" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <p className="text-sm font-semibold">Passport / Portrait Photo *</p>
                <p className="text-xs text-muted-foreground">
                  Upload a clear front-facing photo (JPG, PNG, or WebP, max 5 MB). Auto-cropped cleanly for your ID card.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-1.5">
                    <Upload className="h-4 w-4" /> {photoDataUrl ? "Change Photo" : "Upload Photo"}
                  </Button>
                  {photoDataUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoName("");
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="gap-1 text-destructive"
                    >
                      <Trash2 className="h-4 w-4" /> Remove
                    </Button>
                  )}
                </div>
                {photoName && <p className="text-[11px] text-healthcare font-medium">Loaded: {photoName}</p>}
              </div>
            </div>

            {/* Program & Intern Details */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label>Internship Track</Label>
                <Select value={programType} onValueChange={(v) => handleProgramChange(v as ProgramType)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hr">HR Internship Program (30 Days)</SelectItem>
                    <SelectItem value="software">Software Internship Program (6 Months)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {programType === "software" && (
                <div className="sm:col-span-2">
                  <Label>Software Internship Course Selection</Label>
                  <Select
                    value={details.course_name}
                    onValueChange={(v) => setDetails({ ...details, course_name: v })}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Choose course specialization" />
                    </SelectTrigger>
                    <SelectContent>
                      {SOFTWARE_INTERNSHIP_COURSES.map((course) => (
                        <SelectItem key={course.id} value={course.label}>
                          {course.label} — {course.skills} ({course.duration})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Full Name *</Label>
                <Input
                  value={details.full_name}
                  onChange={(e) => setDetails({ ...details, full_name: e.target.value })}
                  placeholder="Enter intern full name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  value={details.email}
                  onChange={(e) => setDetails({ ...details, email: e.target.value })}
                  placeholder="name@example.com"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Mobile Number *</Label>
                <Input
                  value={details.mobile}
                  onChange={(e) => setDetails({ ...details, mobile: e.target.value })}
                  placeholder="+91 XXXXX XXXXX"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Highest Qualification</Label>
                <Input
                  value={details.qualification}
                  onChange={(e) => setDetails({ ...details, qualification: e.target.value })}
                  placeholder="e.g. B.Tech / MBA"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>College / Institution</Label>
                <Input
                  value={details.college}
                  onChange={(e) => setDetails({ ...details, college: e.target.value })}
                  placeholder="Enter college name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>City</Label>
                <Input
                  value={details.city}
                  onChange={(e) => setDetails({ ...details, city: e.target.value })}
                  placeholder="e.g. Bengaluru"
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Address (for Offer Letter)</Label>
                <Input
                  value={details.address}
                  onChange={(e) => setDetails({ ...details, address: e.target.value })}
                  placeholder="Enter full residential address"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Assigned Intern ID</Label>
                <Input
                  value={details.intern_code}
                  onChange={(e) => setDetails({ ...details, intern_code: e.target.value })}
                  placeholder={resolvedCode}
                  className="mt-1 font-mono"
                />
              </div>
              <div>
                <Label>Cohort / Batch</Label>
                <Input
                  value={details.batch_name}
                  onChange={(e) => setDetails({ ...details, batch_name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={details.start_date}
                  onChange={(e) =>
                    setDetails({
                      ...details,
                      start_date: e.target.value,
                      valid_until: addDaysIso(e.target.value, spec.durationDays),
                    })
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Valid Until</Label>
                <Input
                  type="date"
                  value={details.valid_until}
                  onChange={(e) => setDetails({ ...details, valid_until: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Blood Group (Optional)</Label>
                <Input
                  value={details.blood_group}
                  onChange={(e) => setDetails({ ...details, blood_group: e.target.value })}
                  placeholder="e.g. O+"
                  className="mt-1"
                />
              </div>
            </div>

            {/* Bill / Invoice Details */}
            <div className="border-t pt-5 space-y-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-sm">2. Bill / Fee Invoice Details</h3>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label>Invoice Number</Label>
                  <Input
                    value={details.invoice_number}
                    onChange={(e) => setDetails({ ...details, invoice_number: e.target.value })}
                    className="mt-1 font-mono"
                  />
                </div>
                <div>
                  <Label>Program Fee Amount (INR)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={details.amount_inr}
                    onChange={(e) => setDetails({ ...details, amount_inr: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Payment Mode</Label>
                  <Select value={details.payment_mode} onValueChange={(v) => setDetails({ ...details, payment_mode: v })}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Online / Razorpay">Online / Razorpay</SelectItem>
                      <SelectItem value="UPI / Bank Transfer">UPI / Bank Transfer</SelectItem>
                      <SelectItem value="Verified Fee Receipt">Verified Fee Receipt</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Payment / Transaction ID</Label>
                  <Input
                    value={details.payment_id}
                    onChange={(e) => setDetails({ ...details, payment_id: e.target.value })}
                    placeholder="e.g. pay_Qx92..."
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Live ID Card Preview + Live Bill Preview + Actions */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live ID Card Mockup (Themed around Company Logo) */}
          <Card className="shadow-card overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary" /> Live ID Card Preview
                </CardTitle>
                <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30">Company Logo Theme</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border-2 border-[#0B245B]/20 shadow-md overflow-hidden bg-gradient-to-br from-white via-sky-50/40 to-amber-50/30 dark:from-slate-900 dark:to-slate-950">
                <div className="bg-gradient-to-r from-[#0B245B] via-[#0F4C92] to-[#0284C7] text-white px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-11 w-11 rounded-lg bg-white p-1 shadow-sm flex items-center justify-center shrink-0">
                      <img src={aadhyraLogo} alt="Aadhyra Innovations logo" className="h-full w-full object-contain" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading font-bold text-xs tracking-wide truncate">AADHYRA INNOVATIONS</p>
                      <p className="text-[8.5px] font-semibold text-blue-100 truncate">(UNIT OF AADHYRA TECH VANTA PVT LTD)</p>
                      <p className="text-[8.5px] font-semibold tracking-widest text-amber-300">INNOVATE · INTEGRATE · ELEVATE</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold tracking-wider uppercase bg-[#EA580C] text-white px-2 py-0.5 rounded shrink-0">
                    Intern ID
                  </span>
                </div>
                <div className="h-1 w-full flex">
                  <div className="flex-1 bg-[#0284C7]" />
                  <div className="flex-1 bg-gradient-to-r from-[#F59E0B] to-[#EA580C]" />
                </div>

                <div className="p-4 flex gap-4 items-start">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="h-28 w-24 rounded-lg border-2 border-[#0284C7] bg-slate-100 flex items-center justify-center overflow-hidden shadow-sm">
                      {photoDataUrl ? (
                        <img src={photoDataUrl} alt="ID card avatar" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-heading font-bold text-2xl text-[#0B245B]">{initials || "AI"}</span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1 text-xs">
                    <p className="font-heading font-bold text-base text-[#0B245B] dark:text-white truncate">
                      {details.full_name || "Your Full Name"}
                    </p>
                    <p className="font-semibold text-[11px] text-[#EA580C] uppercase">
                      {programType === "hr"
                        ? "HR Internship Program"
                        : `Software Intern — ${details.course_name}`}
                    </p>
                    <div className="pt-1 space-y-0.5 text-slate-700 dark:text-slate-300">
                      <p><span className="text-muted-foreground">Intern ID:</span> <span className="font-mono font-semibold text-[#0B245B] dark:text-sky-300">{resolvedCode}</span></p>
                      <p><span className="text-muted-foreground">Cohort:</span> {details.batch_name}</p>
                      <p><span className="text-muted-foreground">Valid Until:</span> {details.valid_until}</p>
                      {details.mobile && <p><span className="text-muted-foreground">Phone:</span> {details.mobile}</p>}
                      {details.city && <p><span className="text-muted-foreground">Location:</span> {details.city}</p>}
                      {details.blood_group && <p><span className="text-muted-foreground">Blood Group:</span> {details.blood_group}</p>}
                    </div>
                  </div>
                </div>

                <div className="bg-[#0B245B] text-white/90 px-4 py-2 text-[10px] flex items-center justify-between border-t border-[#0284C7]/40">
                  <span>aadhyrainnovations.in/verify</span>
                  <span>Bengaluru · +91 81519 74736</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Button onClick={handleDownloadIdCard} className="gap-1.5">
                  <IdCard className="h-4 w-4" /> Download ID Card PDF
                </Button>
                <Button onClick={handleDownloadOfferLetter} variant="outline" className="gap-1.5">
                  <FileText className="h-4 w-4" /> Offer Letter PDF
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Live Bill / Invoice Preview (Includes Company Logo + SUCCESS Status) */}
          <Card className="shadow-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" /> Fee Bill Preview
                </CardTitle>
                <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-bold">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {details.payment_status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border overflow-hidden bg-muted/30">
                <div className="bg-[#0B245B] text-white px-4 py-2.5 flex items-center justify-between gap-2 border-b-2 border-[#EA580C]">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
                      <img src={aadhyraLogo} alt="Company logo" className="h-full w-full object-contain" />
                    </div>
                    <div>
                      <p className="font-heading font-bold text-xs">AADHYRA INNOVATIONS</p>
                      <p className="text-[8.5px] font-semibold text-blue-100">(UNIT OF AADHYRA TECH VANTA PVT LTD)</p>
                      <p className="text-[9px] text-amber-300">Official Payment Receipt</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-500 text-white px-2 py-0.5 rounded">
                    PAYMENT {details.payment_status}
                  </span>
                </div>

                <div className="p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Invoice #</span>
                    <span className="font-mono font-semibold">{details.invoice_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Payment Status</span>
                    <span className="font-bold text-emerald-600">PAYMENT {details.payment_status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Billed To</span>
                    <span className="font-medium text-right">{details.full_name || "Intern Name"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Program</span>
                    <span className="font-medium text-right">
                      {programType === "software" ? `${spec.title} — ${details.course_name}` : spec.title}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mode</span>
                    <span>{details.payment_mode}</span>
                  </div>
                  {details.payment_id && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Transaction ID</span>
                      <span className="font-mono">{details.payment_id}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-2 text-sm font-bold">
                    <span>Total Paid</span>
                    <span className="text-primary">₹{resolvedAmount.toLocaleString("en-IN")}</span>
                  </div>
                  <p className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                    Note: Any circumstances the amount will not be refunded.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Button onClick={handleDownloadBoth} variant="accent" className="w-full gap-2">
                  <ShieldCheck className="h-4 w-4" /> Generate ID Card + Bill PDFs
                </Button>
                <Button onClick={handleDownloadBill} variant="outline" className="w-full gap-2">
                  <Download className="h-4 w-4" /> Download Fee Bill / Invoice PDF
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-10 max-w-6xl">{content}</main>
      <Footer />
    </div>
  );
};

export default IdCardCreatorPage;
