import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  IdCard,
  Linkedin,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { compressImageToDataUrl } from "@/lib/ambassadorMedia";
import {
  AMBASSADOR_LEADER_QUOTE,
  registerAmbassador,
  updateAmbassadorPosterAndProof,
  type AmbassadorRecord,
} from "@/lib/ambassadorStore";
import {
  downloadAmbassadorIdCardPdf,
  generateAmbassadorIdCardDataUrl,
  generateAmbassadorPosterDataUrl,
  triggerDataUrlDownload,
} from "@/lib/ambassadorAssets";

type OnboardingStep = 1 | 2 | 3 | 4 | 5;

const VERIFY_CHECKS = [
  "Verifying student details & college credentials",
  "Validating campus leadership eligibility",
  "Issuing unique Ambassador ID & QR credential",
];

const AmbassadorOnboardingPage = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const stageRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [ambassador, setAmbassador] = useState<AmbassadorRecord | null>(null);

  // Step 1 form state
  const [form, setForm] = useState({
    fullName: profile?.full_name || "",
    email: user?.email || "",
    mobile: profile?.mobile || "",
    college: "",
    department: "",
    yearOfStudy: "3rd Year",
    city: "",
    linkedinUrl: "",
    instagramHandle: "",
  });

  // Step 2 circular tick verification state
  const [verifyIndex, setVerifyIndex] = useState(0);
  const [verifyDone, setVerifyDone] = useState(false);

  // Step 4 poster & LinkedIn proof state
  const [photoUploading, setPhotoUploading] = useState(false);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [posterGenerating, setPosterGenerating] = useState(false);
  const [linkedinPostUrl, setLinkedinPostUrl] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState<string | null>(null);
  const [proofSizeKb, setProofSizeKb] = useState<number>(0);

  // Step 5 ID Card state
  const [idCardUrl, setIdCardUrl] = useState<string | null>(null);
  const [idCardGenerating, setIdCardGenerating] = useState(false);

  // Prefill auth details if loaded asynchronously
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || profile?.full_name || "",
      email: prev.email || user?.email || "",
      mobile: prev.mobile || profile?.mobile || "",
    }));
  }, [user, profile]);

  // GSAP step transition reveals & floating showcase polish
  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !stageRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".onboard-reveal",
        { y: 22, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.08, ease: "power3.out", clearProps: "transform" }
      );
      gsap.to(".onboard-float", {
        y: -7,
        duration: 3.4,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    }, stageRef);
    return () => ctx.revert();
  }, [step]);

  // Run animated formal circular tick verification on Step 2
  useEffect(() => {
    if (step !== 2) return;
    setVerifyIndex(0);
    setVerifyDone(false);

    const t1 = setTimeout(() => setVerifyIndex(1), 850);
    const t2 = setTimeout(() => setVerifyIndex(2), 1700);
    const t3 = setTimeout(() => setVerifyDone(true), 2550);
    const t4 = setTimeout(() => setStep(3), 3850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [step]);

  // Generate poster preview whenever ambassador or photo updates on Step 4
  useEffect(() => {
    if (step !== 4 || !ambassador) return;
    let active = true;
    setPosterGenerating(true);
    generateAmbassadorPosterDataUrl(ambassador)
      .then((url) => {
        if (active) setPosterUrl(url);
      })
      .finally(() => {
        if (active) setPosterGenerating(false);
      });
    return () => {
      active = false;
    };
  }, [step, ambassador]);

  // Generate sharp QR ID Card on Step 5 (fetches poster photo automatically)
  useEffect(() => {
    if (step !== 5 || !ambassador) return;
    let active = true;
    setIdCardGenerating(true);
    generateAmbassadorIdCardDataUrl(ambassador)
      .then((url) => {
        if (active) setIdCardUrl(url);
      })
      .finally(() => {
        if (active) setIdCardGenerating(false);
      });
    return () => {
      active = false;
    };
  }, [step, ambassador]);

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim() || !form.mobile.trim() || !form.college.trim()) {
      toast.error("Please fill in Name, Email, Mobile, and College.");
      return;
    }
    const created = registerAmbassador({
      userId: user?.id || null,
      ...form,
    });
    setAmbassador(created);
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !ambassador) return;
    try {
      setPhotoUploading(true);
      const compressed = await compressImageToDataUrl(file, 720, 0.72);
      const updated = updateAmbassadorPosterAndProof(ambassador.id, {
        photoDataUrl: compressed.dataUrl,
      });
      if (updated) {
        setAmbassador({ ...updated });
        toast.success(`Photo added to poster (${compressed.sizeKb} KB optimized).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process photo.");
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleDownloadPoster = () => {
    if (!posterUrl || !ambassador) return;
    triggerDataUrlDownload(posterUrl, `${ambassador.ambassadorCode}-Official-Poster.png`);
    const updated = updateAmbassadorPosterAndProof(ambassador.id, { posterDownloaded: true });
    if (updated) setAmbassador({ ...updated });
    toast.success("Official Ambassador Poster downloaded!");
  };

  const handlePostToLinkedIn = async () => {
    if (!ambassador) return;
    const caption = `Excited to share that I have been selected as an Official Student Ambassador for AADHYRA INNOVATIONS! 🚀\n\n"${AMBASSADOR_LEADER_QUOTE}"\n\nCollege: ${ambassador.college}\nAmbassador ID: ${ambassador.ambassadorCode}\n\n#AADHYRA #StudentAmbassador #CampusToCareer #Leadership #Opportunities`;
    try {
      await navigator.clipboard.writeText(caption);
      toast.success("LinkedIn caption copied! Paste it with your downloaded poster & upload proof below.");
    } catch {
      toast.info("Opening LinkedIn — share your downloaded poster & return to upload proof.");
    }
    const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(caption)}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 720, 0.62);
      setProofDataUrl(compressed.dataUrl);
      setProofSizeKb(compressed.sizeKb);
      toast.success(`LinkedIn proof uploaded (${compressed.sizeKb} KB compressed).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload proof.");
    }
  };

  const handleUnlockIdCard = () => {
    if (!ambassador) return;
    if (!proofDataUrl) {
      toast.error("Please upload your LinkedIn post proof screenshot to unlock your ID Card.");
      return;
    }
    const updated = updateAmbassadorPosterAndProof(ambassador.id, {
      posterLinkedinUrl: linkedinPostUrl.trim(),
      posterProofDataUrl: proofDataUrl,
      idCardUnlocked: true,
    });
    if (updated) {
      setAmbassador({ ...updated });
      toast.success("Proof verified! Your unique sharp Ambassador ID Card is ready.");
      setStep(5);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleCopyId = async () => {
    if (!ambassador) return;
    try {
      await navigator.clipboard.writeText(ambassador.ambassadorCode);
      toast.success(`Copied ${ambassador.ambassadorCode}`);
    } catch {
      toast.info(ambassador.ambassadorCode);
    }
  };

  const stepLabels = [
    { n: 1, label: "Apply Form" },
    { n: 2, label: "Verification" },
    { n: 3, label: "Congrats" },
    { n: 4, label: "Poster & LinkedIn" },
    { n: 5, label: "Sharp ID Card" },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FC] flex flex-col">
      <Navbar />

      <main className="flex-1 py-10 lg:py-14">
        <div ref={stageRef} className="container max-w-4xl">
          {/* Clean Step Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2">
              {stepLabels.map((s, idx) => {
                const isDone = step > s.n || (step === 2 && verifyDone);
                const isActive = step === s.n;
                return (
                  <div key={s.n} className="flex items-center gap-2 shrink-0">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isDone
                          ? "bg-emerald-600 text-white"
                          : isActive
                          ? "bg-blue-600 text-white ring-4 ring-blue-100"
                          : "bg-white border border-slate-200 text-slate-400"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : s.n}
                    </div>
                    <span
                      className={`text-xs sm:text-sm font-medium ${
                        isActive ? "text-slate-900" : isDone ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {s.label}
                    </span>
                    {idx < stepLabels.length - 1 && (
                      <div className="w-6 sm:w-12 h-[2px] bg-slate-200 hidden sm:block" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── STEP 1: APPLICATION FORM ── */}
          {step === 1 && (
            <Card className="onboard-reveal border-slate-200/80 shadow-xl rounded-2xl overflow-hidden">
              <div className="bg-gradient-to-r from-[#0F1E5A] to-[#2563EB] text-white p-6 sm:p-8">
                <Badge className="mb-3 bg-white/15 text-amber-300 border-white/25">
                  AADHYRA – Campus to Career
                </Badge>
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
                  Apply for the AADHYRA Student Ambassador Program
                </h1>
                <p className="text-blue-100 text-sm sm:text-base mt-2 max-w-2xl">
                  “{AMBASSADOR_LEADER_QUOTE}”
                </p>
              </div>
              <CardContent className="p-6 sm:p-8">
                <form onSubmit={handleSubmitApplication} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-name">Full Name *</Label>
                      <Input
                        id="amb-name"
                        required
                        placeholder="e.g., Kavya Narayanan"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-email">Email Address *</Label>
                      <Input
                        id="amb-email"
                        type="email"
                        required
                        placeholder="student@college.edu"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-mobile">Mobile Number (WhatsApp) *</Label>
                      <Input
                        id="amb-mobile"
                        required
                        placeholder="+91 98765 43210"
                        value={form.mobile}
                        onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-college">College / University Name *</Label>
                      <Input
                        id="amb-college"
                        required
                        placeholder="e.g., VIT Vellore"
                        value={form.college}
                        onChange={(e) => setForm({ ...form, college: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-dept">Department / Stream</Label>
                      <Input
                        id="amb-dept"
                        placeholder="e.g., B.Tech CSE / BBA / B.Com"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-year">Year of Study</Label>
                      <select
                        id="amb-year"
                        value={form.yearOfStudy}
                        onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                        className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option>1st Year</option>
                        <option>2nd Year</option>
                        <option>3rd Year</option>
                        <option>Final Year</option>
                        <option>Postgraduate</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-city">City</Label>
                      <Input
                        id="amb-city"
                        placeholder="e.g., Bengaluru"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="amb-linkedin">LinkedIn Profile URL</Label>
                      <Input
                        id="amb-linkedin"
                        placeholder="https://linkedin.com/in/yourname"
                        value={form.linkedinUrl}
                        onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="amb-insta">Instagram Handle (optional)</Label>
                      <Input
                        id="amb-insta"
                        placeholder="@yourhandle"
                        value={form.instagramHandle}
                        onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <Link
                      to="/ambassador/dashboard"
                      className="text-sm font-medium text-blue-600 hover:underline"
                    >
                      Already an ambassador? Open Portal →
                    </Link>
                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 px-8 rounded-[10px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold shadow-lg shadow-blue-600/25 gap-2"
                    >
                      Submit & Verify Application <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* ── STEP 2: FORMAL CIRCULAR TICK VERIFICATION ── */}
          {step === 2 && (
            <Card className="border-slate-200/80 shadow-xl rounded-3xl p-8 sm:p-14 text-center max-w-xl mx-auto">
              <div className="flex justify-center mb-6">
                {verifyDone ? (
                  <div className="relative h-28 w-28 rounded-full bg-emerald-50 border-4 border-emerald-500 flex items-center justify-center animate-in zoom-in-75 duration-500 shadow-lg shadow-emerald-500/25">
                    <Check className="h-14 w-14 text-emerald-600 stroke-[3]" />
                    <span className="absolute -inset-2 rounded-full border-2 border-emerald-400/40 animate-ping" />
                  </div>
                ) : (
                  <div className="relative h-28 w-28 rounded-full border-4 border-blue-100 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
                    <ShieldCheck className="h-12 w-12 text-blue-600" />
                  </div>
                )}
              </div>

              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">
                {verifyDone ? "Verification Complete!" : "Verifying Your Application..."}
              </h2>
              <p className="text-slate-500 text-sm mb-8">
                {verifyDone
                  ? "Redirecting you to your official congratulations screen..."
                  : "Please wait while we run formal verification and issue your unique ID."}
              </p>

              <div className="space-y-3 text-left max-w-sm mx-auto">
                {VERIFY_CHECKS.map((label, idx) => {
                  const completed = verifyDone || idx < verifyIndex;
                  const active = !verifyDone && idx === verifyIndex;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                        completed
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : active
                          ? "bg-blue-50 border-blue-200 text-blue-800"
                          : "bg-slate-50 border-slate-100 text-slate-400"
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : active ? (
                        <Loader2 className="h-5 w-5 text-blue-600 animate-spin shrink-0" />
                      ) : (
                        <div className="h-5 w-5 rounded-full border-2 border-slate-300 shrink-0" />
                      )}
                      <span className="text-sm font-medium">{label}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* ── STEP 3: CONGRATULATIONS SCREEN ── */}
          {step === 3 && ambassador && (
            <Card className="onboard-reveal border-slate-200/80 shadow-xl rounded-3xl overflow-hidden text-center">
              <div className="bg-gradient-to-br from-[#0F1E5A] via-[#1E3A8A] to-[#2563EB] text-white px-6 py-12 sm:px-12 relative overflow-hidden">
                <div className="mx-auto h-20 w-20 rounded-full bg-emerald-500 border-4 border-white/80 flex items-center justify-center shadow-2xl mb-5">
                  <Check className="h-10 w-10 text-white stroke-[3]" />
                </div>
                <Badge className="mb-3 bg-amber-400/20 text-amber-300 border-amber-300/40">
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Official Selection
                </Badge>
                <h1 className="font-heading text-3xl sm:text-4xl font-extrabold leading-tight mb-3">
                  Congratulations! You have become an AADHYRA INNOVATIONS Student Ambassador
                </h1>
                <p className="text-blue-100 text-base max-w-2xl mx-auto">
                  Welcome aboard, <strong className="text-white">{ambassador.fullName}</strong> from{" "}
                  <strong className="text-white">{ambassador.college}</strong>!
                </p>
              </div>

              <CardContent className="p-6 sm:p-10 space-y-6">
                <div className="inline-flex flex-wrap items-center justify-center gap-3 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4">
                  <div className="text-left">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Your Unique Ambassador ID
                    </p>
                    <p className="font-mono text-xl sm:text-2xl font-extrabold text-blue-700">
                      {ambassador.ambassadorCode}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleCopyId} className="gap-1.5">
                    <Copy className="h-4 w-4" /> Copy ID
                  </Button>
                </div>

                <blockquote className="max-w-2xl mx-auto bg-indigo-50/70 border-l-4 border-blue-600 rounded-r-xl p-5 text-left text-sm sm:text-base font-medium text-slate-800 italic">
                  “{AMBASSADOR_LEADER_QUOTE}”
                </blockquote>

                <div className="pt-2 flex flex-wrap gap-3 justify-center">
                  <Button
                    size="lg"
                    onClick={() => setStep(4)}
                    className="h-12 px-8 rounded-[10px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold shadow-lg shadow-blue-600/25 gap-2"
                  >
                    Create Your Official Poster <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => navigate("/ambassador/dashboard")}
                    className="h-12 px-6"
                  >
                    Skip to Dashboard
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── STEP 4: OFFICIAL PHOTO POSTER + LINKEDIN SHARE & PROOF ── */}
          {step === 4 && ambassador && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left — Live Poster Template Preview */}
              <Card className="lg:col-span-6 border-slate-200/80 shadow-lg rounded-2xl overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Award className="h-5 w-5 text-blue-600" /> Official Ambassador Poster
                  </CardTitle>
                  <CardDescription>
                    Upload your photo to personalize your professional announcement poster.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="onboard-float rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-[4/5] flex items-center justify-center shadow-lg">
                    {posterGenerating ? (
                      <div className="text-white/80 flex items-center gap-2 text-sm">
                        <Loader2 className="h-5 w-5 animate-spin" /> Rendering poster...
                      </div>
                    ) : posterUrl ? (
                      <img
                        src={posterUrl}
                        alt="Official AADHYRA Student Ambassador Poster"
                        className="w-full h-full object-contain"
                      />
                    ) : null}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={photoUploading}
                    >
                      {photoUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                      {ambassador.photoDataUrl ? "Change Photo" : "Upload Your Photo"}
                    </Button>
                    <Button
                      onClick={handleDownloadPoster}
                      disabled={!posterUrl}
                      className="bg-slate-900 hover:bg-slate-800 text-white gap-2"
                    >
                      <Download className="h-4 w-4" /> Download Poster
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Right — Post Now on LinkedIn + Upload Proof to Unlock Sharp ID Card */}
              <Card className="lg:col-span-6 border-slate-200/80 shadow-lg rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Linkedin className="h-5 w-5 text-[#0A66C2]" /> Post on LinkedIn &amp; Verify
                  </CardTitle>
                  <CardDescription>
                    Share your official poster on LinkedIn, then upload the post proof screenshot to automatically generate your unique sharp QR ID Card.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/70 space-y-3">
                    <p className="text-sm font-semibold text-slate-900">
                      Step A — Download &amp; Post Now on LinkedIn
                    </p>
                    <p className="text-xs text-slate-600">
                      Clicking “Post Now” copies a ready-made professional caption and opens LinkedIn in a new tab.
                    </p>
                    <Button
                      onClick={handlePostToLinkedIn}
                      className="w-full bg-[#0A66C2] hover:bg-[#004182] text-white gap-2"
                    >
                      <Linkedin className="h-4 w-4" /> Post Now on LinkedIn
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <p className="text-sm font-semibold text-slate-900">
                      Step B — Upload Proof of Posting
                    </p>
                    <div className="space-y-1.5">
                      <Label htmlFor="poster-li-url" className="text-xs">
                        LinkedIn Post URL (optional)
                      </Label>
                      <Input
                        id="poster-li-url"
                        placeholder="https://www.linkedin.com/posts/..."
                        value={linkedinPostUrl}
                        onChange={(e) => setLinkedinPostUrl(e.target.value)}
                      />
                    </div>
                    <input
                      ref={proofInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => proofInputRef.current?.click()}
                      className="w-full gap-2 border-dashed border-2 border-blue-300 text-blue-700 hover:bg-blue-50"
                    >
                      <Upload className="h-4 w-4" />
                      {proofDataUrl ? "Replace Post Proof Screenshot" : "Upload Post Proof Screenshot"}
                    </Button>

                    {proofDataUrl && (
                      <div className="rounded-lg overflow-hidden border border-emerald-200 bg-white p-2 flex items-center gap-3">
                        <img
                          src={proofDataUrl}
                          alt="LinkedIn post proof preview"
                          className="h-14 w-14 rounded object-cover"
                        />
                        <div className="text-xs">
                          <p className="font-semibold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Proof attached
                          </p>
                          <p className="text-slate-500">Compressed: {proofSizeKb} KB</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button
                    size="lg"
                    onClick={handleUnlockIdCard}
                    className="w-full h-12 rounded-[10px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold shadow-lg shadow-blue-600/25 gap-2"
                  >
                    <IdCard className="h-5 w-5" />
                    Generate My Unique Sharp ID Card
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── STEP 5: UNIQUE SHARP AMBASSADOR ID CARD ── */}
          {step === 5 && ambassador && (
            <Card className="border-slate-200/80 shadow-xl rounded-3xl overflow-hidden">
              <div className="bg-gradient-to-r from-[#0F1E5A] to-[#2563EB] text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge className="mb-2 bg-emerald-500/20 text-emerald-200 border-emerald-300/30">
                    <UserCheck className="h-3.5 w-3.5 mr-1.5" /> Verified Credential Active
                  </Badge>
                  <h2 className="font-heading text-2xl sm:text-3xl font-extrabold">
                    Your Unique Ambassador ID Card
                  </h2>
                  <p className="text-blue-100 text-sm mt-1">
                    Fetched directly from your uploaded poster photo with scannable QR verification.
                  </p>
                </div>
                <span className="font-mono text-sm font-bold bg-white/15 border border-white/25 rounded-xl px-4 py-2">
                  {ambassador.ambassadorCode}
                </span>
              </div>

              <CardContent className="p-6 sm:p-10 grid md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-6 flex justify-center">
                  <div className="onboard-float w-full max-w-[300px] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 bg-white aspect-[680/1080] flex items-center justify-center">
                    {idCardGenerating ? (
                      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    ) : idCardUrl ? (
                      <img
                        src={idCardUrl}
                        alt="Unique AADHYRA Student Ambassador ID Card with QR Scanner"
                        className="w-full h-full object-contain"
                      />
                    ) : null}
                  </div>
                </div>

                <div className="md:col-span-6 space-y-5">
                  <div className="space-y-2">
                    <h3 className="font-heading text-xl font-bold text-slate-900">
                      Ready to Lead at {ambassador.college}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Your ID card includes your unique Ambassador ID number, scannable QR verification scanner, and official tenure badge. Use your ID for all student internship &amp; project referrals to earn commissions!
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <Button
                      variant="outline"
                      disabled={!idCardUrl}
                      onClick={() =>
                        idCardUrl &&
                        triggerDataUrlDownload(idCardUrl, `${ambassador.ambassadorCode}-ID-Card.png`)
                      }
                      className="gap-2"
                    >
                      <Download className="h-4 w-4" /> Download PNG
                    </Button>
                    <Button
                      onClick={() => void downloadAmbassadorIdCardPdf(ambassador)}
                      className="bg-slate-900 hover:bg-slate-800 text-white gap-2"
                    >
                      <Download className="h-4 w-4" /> Download PDF
                    </Button>
                  </div>

                  <Button
                    size="lg"
                    onClick={() => navigate("/ambassador/dashboard")}
                    className="w-full h-12 rounded-[10px] bg-gradient-to-b from-[#3B82F6] to-[#2563EB] hover:from-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold shadow-lg shadow-blue-600/25 gap-2"
                  >
                    Open Ambassador Dashboard <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AmbassadorOnboardingPage;
