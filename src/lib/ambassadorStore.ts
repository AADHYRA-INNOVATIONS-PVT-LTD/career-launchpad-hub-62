/**
 * Unified reactive store for the AADHYRA Student Ambassador Program Portal.
 * - Persists immediately to localStorage + fires window/storage events so Ambassador Dashboard
 *   and Admin Portal reflect changes in real time (even across tabs).
 * - Mirrors writes best-effort to Supabase when the migration tables exist and user is signed in.
 */

import { supabase } from "@/integrations/supabase/client";
import { untypedSupabase } from "@/lib/internshipDb";
import type { StoredVideoMeta } from "@/lib/ambassadorMedia";

export const AMBASSADOR_LEADER_QUOTE =
  "Don't build 100 ambassadors who share posters, build 100 student leaders who create opportunities in their colleges";

export const AMBASSADOR_STORE_KEY = "aadhyra_ambassador_portal_state_v2";
export const AMBASSADOR_ACTIVE_ID_KEY = "aadhyra_active_ambassador_id_v2";
const LEGACY_STORE_KEYS = [
  "aadhyra_ambassador_portal_state_v1",
  "aadhyra_active_ambassador_id_v1",
];
export const AMBASSADOR_REF_SESSION_KEY = "aadhyra_ambassador_ref";
export const AMBASSADOR_UPDATED_EVENT = "aadhyra-ambassador-updated";

export interface AmbassadorTaskDef {
  number: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortTitle: string;
  subtitle: string;
  points: number;
  certificateTitle: string;
  certificateCategory: string;
  categoryTag: string;
  accentPrimary: string;
  accentSecondary: string;
  accentGlow: string;
  sealLabel: string;
  linkedinCaption: string;
}

export const AMBASSADOR_TASKS: AmbassadorTaskDef[] = [
  {
    number: 1,
    title: "Tell About AADHYRA Innovations",
    shortTitle: "Brand Story",
    subtitle: "Write your own authentic perspective on AADHYRA Innovations and how it empowers students.",
    points: 10,
    certificateTitle: "Certificate of Brand Advocacy",
    certificateCategory: "Brand Advocacy & Communication",
    categoryTag: "Brand Advocacy",
    accentPrimary: "#1D4ED8",
    accentSecondary: "#0F1E5A",
    accentGlow: "from-blue-600 via-blue-700 to-indigo-900",
    sealLabel: "BRAND ADVOCATE",
    linkedinCaption:
      "I just earned my Milestone 1 Certificate (Certificate of Brand Advocacy) in the Brand Advocacy & Communication category as part of the AADHYRA Student Ambassador Program! #AADHYRA #StudentAmbassador #BrandAdvocacy #CampusToCareer",
  },
  {
    number: 2,
    title: "Follow Social Community",
    shortTitle: "Community",
    subtitle: "Follow AADHYRA Innovations on Instagram, Facebook & LinkedIn and upload proof screenshots.",
    points: 20,
    certificateTitle: "Certificate of Community Leadership",
    certificateCategory: "Community Building & Networking",
    categoryTag: "Community Building",
    accentPrimary: "#059669",
    accentSecondary: "#064E3B",
    accentGlow: "from-emerald-600 via-teal-700 to-emerald-950",
    sealLabel: "COMMUNITY LEADER",
    linkedinCaption:
      "Connected with the AADHYRA INNOVATIONS community across Instagram, Facebook & LinkedIn and earned my Milestone 2 Certificate (Community Building & Networking)! #AADHYRA #CommunityLeadership #StudentLeader",
  },
  {
    number: 3,
    title: "Feedback / Promotion Video (5–10 mins)",
    shortTitle: "Promo Video",
    subtitle: "Record a 5–10 minute feedback or promotional video about AADHYRA Innovations & upload video proof.",
    points: 20,
    certificateTitle: "Certificate of Creative Excellence",
    certificateCategory: "Digital Media & Content Creation",
    categoryTag: "Digital Media",
    accentPrimary: "#6D28D9",
    accentSecondary: "#312E81",
    accentGlow: "from-violet-600 via-purple-700 to-indigo-950",
    sealLabel: "MEDIA CREATOR",
    linkedinCaption:
      "Excited to share my 5–10 min promotional video & earn Milestone 3 (Certificate of Creative Excellence — Digital Media & Content Creation) in the AADHYRA Student Ambassador Program! #AADHYRA #DigitalMedia #ContentCreator",
  },
  {
    number: 4,
    title: "Community Guidance & Campus Awareness",
    shortTitle: "Awareness",
    subtitle: "Spread awareness about AADHYRA Innovations to your college students and upload video proof.",
    points: 30,
    certificateTitle: "Certificate of Campus Impact",
    certificateCategory: "Campus Leadership & Mentorship",
    categoryTag: "Campus Mentorship",
    accentPrimary: "#BE123C",
    accentSecondary: "#7C2D12",
    accentGlow: "from-rose-700 via-red-800 to-amber-950",
    sealLabel: "CAMPUS MENTOR",
    linkedinCaption:
      "Hosted a campus awareness session guiding fellow students toward internships & real skills — earning Milestone 4 (Certificate of Campus Impact — Campus Leadership & Mentorship) with AADHYRA INNOVATIONS! #AADHYRA #CampusImpact #Mentorship",
  },
  {
    number: 5,
    title: "Earning Opportunities & Referrals",
    shortTitle: "Referrals",
    subtitle: "Refer students for HR/Software Internships or register Student/Client Projects using your Ambassador ID.",
    points: 40,
    certificateTitle: "Certificate of Executive Excellence",
    certificateCategory: "Growth, Referrals & Career Impact",
    categoryTag: "Executive Growth",
    accentPrimary: "#D97706",
    accentSecondary: "#0F172A",
    accentGlow: "from-slate-900 via-slate-800 to-amber-900",
    sealLabel: "EXECUTIVE LEADER",
    linkedinCaption:
      "Thrilled to unlock Milestone 5 (Certificate of Executive Excellence — Growth, Referrals & Career Impact) in the AADHYRA Student Ambassador Program by creating real internships & project opportunities! #AADHYRA #ExecutiveExcellence #CampusToCareer",
  },
];

export const TOTAL_AMBASSADOR_POINTS = 120;

export const SOCIAL_COMMUNITY_LINKS = {
  instagram: "https://www.instagram.com/aadhyra.innovations?rpxt=MWs0aGF3ZmR4aDU5YQ==",
  facebook: "https://www.facebook.com/share/1Dz4CpqsBq/",
  linkedin: "https://www.linkedin.com/company/aadhyra-innovations-pvt-ltd/",
};

export const PROJECT_COST_TIERS = [
  { costInr: 5000 as const, commissionInr: 500, label: "₹5,000 Project", rewardLabel: "₹500 referral" },
  { costInr: 7000 as const, commissionInr: 700, label: "₹7,000 Project", rewardLabel: "₹700 referral" },
  { costInr: 10000 as const, commissionInr: 1000, label: "₹10,000 Project", rewardLabel: "₹1,000 referral" },
];

export const SOFTWARE_INTERNSHIP_COMMISSION_INR = 500;
export const HR_INTERNSHIP_COMMISSION_INR = 0;

export function getProjectCommission(costInr: number): number {
  if (costInr >= 10000) return 1000;
  if (costInr >= 7000) return 700;
  return 500;
}

export interface AmbassadorRecord {
  id: string;
  userId?: string | null;
  ambassadorCode: string;
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  yearOfStudy: string;
  city: string;
  linkedinUrl: string;
  instagramHandle: string;
  photoDataUrl: string | null;
  posterDownloaded: boolean;
  posterLinkedinUrl: string;
  posterProofDataUrl: string | null;
  idCardUnlocked: boolean;
  upiId: string;
  points: number;
  status: "active" | "inactive";
  verifiedAt: string;
  createdAt: string;
}

export interface TaskProofImage {
  platform: "Instagram" | "Facebook" | "LinkedIn" | "Other";
  dataUrl: string;
  sizeKb: number;
  fileName: string;
}

export interface TaskSubmissionRecord {
  id: string;
  ambassadorId: string;
  ambassadorCode: string;
  taskNumber: 1 | 2 | 3 | 4 | 5;
  pointsAwarded: number;
  textResponse?: string;
  proofImages?: TaskProofImage[];
  videoMeta?: StoredVideoMeta | null;
  externalVideoUrl?: string;
  collegeAudienceCount?: number;
  status: "submitted" | "approved" | "rejected";
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentReferralRecord {
  id: string;
  ambassadorCode: string;
  studentName: string;
  studentEmail: string;
  studentMobile: string;
  programType: "hr" | "software";
  paymentId: string;
  amountPaidInr: number;
  commissionInr: number;
  status: "verified" | "pending" | "rejected";
  createdAt: string;
}

export interface ProjectRegistrationRecord {
  id: string;
  ambassadorCode: string;
  clientOrStudentName: string;
  mobile: string;
  domain: string;
  projectType: "student" | "client";
  duration: string;
  costInr: 5000 | 7000 | 10000;
  commissionInr: number;
  teamMembers: string;
  projectDetails: string;
  deliverables: string[];
  status: "pending" | "approved" | "rejected";
  adminNotes?: string;
  validatedAt?: string;
  createdAt: string;
}

export interface CertificateUnlockRecord {
  id: string;
  ambassadorId: string;
  ambassadorCode: string;
  milestoneNumber: 1 | 2 | 3 | 4 | 5;
  certificateCode: string;
  linkedinPostUrl: string;
  linkedinProofDataUrl: string;
  linkedinProofSizeKb: number;
  status: "proof_submitted" | "verified" | "rejected";
  unlockedAt: string;
}

export interface PayoutRequestRecord {
  id: string;
  ambassadorId: string;
  ambassadorCode: string;
  ambassadorName: string;
  upiId: string;
  amountInr: number;
  status: "pending" | "processing" | "paid" | "rejected";
  transactionRef?: string;
  expectedPayoutDate: string;
  createdAt: string;
  processedAt?: string;
}

export interface ActivityHistoryItem {
  id: string;
  ambassadorId: string;
  type: "onboarding" | "poster" | "task" | "referral" | "project" | "certificate" | "payout";
  title: string;
  description: string;
  pointsDelta?: number;
  createdAt: string;
}

export interface AmbassadorPortalState {
  ambassadors: AmbassadorRecord[];
  taskSubmissions: TaskSubmissionRecord[];
  studentReferrals: StudentReferralRecord[];
  projectRegistrations: ProjectRegistrationRecord[];
  certificateUnlocks: CertificateUnlockRecord[];
  payoutRequests: PayoutRequestRecord[];
  history: ActivityHistoryItem[];
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

export function generateAmbassadorCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ADH-AMB-2026-${num}`;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function emptyPortalState(): AmbassadorPortalState {
  return {
    ambassadors: [],
    taskSubmissions: [],
    studentReferrals: [],
    projectRegistrations: [],
    certificateUnlocks: [],
    payoutRequests: [],
    history: [],
  };
}

/** Purge any legacy v1 seeded dummy records immediately on load. */
function purgeLegacyDummyKeys(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_STORE_KEYS) {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearAllAmbassadorLocalData(): void {
  if (typeof window === "undefined") return;
  purgeLegacyDummyKeys();
  try {
    localStorage.removeItem(AMBASSADOR_STORE_KEY);
    localStorage.removeItem(AMBASSADOR_ACTIVE_ID_KEY);
  } catch {
    // Ignore storage access errors
  }
  window.dispatchEvent(new CustomEvent(AMBASSADOR_UPDATED_EVENT));
}

export function loadAmbassadorState(): AmbassadorPortalState {
  if (typeof window === "undefined") return emptyPortalState();
  purgeLegacyDummyKeys();
  try {
    const raw = localStorage.getItem(AMBASSADOR_STORE_KEY);
    if (!raw) {
      const clean = emptyPortalState();
      localStorage.setItem(AMBASSADOR_STORE_KEY, JSON.stringify(clean));
      return clean;
    }
    const parsed = JSON.parse(raw) as Partial<AmbassadorPortalState>;
    return {
      ambassadors: Array.isArray(parsed.ambassadors) ? parsed.ambassadors : [],
      taskSubmissions: Array.isArray(parsed.taskSubmissions) ? parsed.taskSubmissions : [],
      studentReferrals: Array.isArray(parsed.studentReferrals) ? parsed.studentReferrals : [],
      projectRegistrations: Array.isArray(parsed.projectRegistrations) ? parsed.projectRegistrations : [],
      certificateUnlocks: Array.isArray(parsed.certificateUnlocks) ? parsed.certificateUnlocks : [],
      payoutRequests: Array.isArray(parsed.payoutRequests) ? parsed.payoutRequests : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return emptyPortalState();
  }
}

function saveState(state: AmbassadorPortalState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AMBASSADOR_STORE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Ambassador storage write warning:", err);
  }
  window.dispatchEvent(new CustomEvent(AMBASSADOR_UPDATED_EVENT));
}

export function getActiveAmbassadorId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AMBASSADOR_ACTIVE_ID_KEY);
}

export function setActiveAmbassadorId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AMBASSADOR_ACTIVE_ID_KEY, id);
  window.dispatchEvent(new CustomEvent(AMBASSADOR_UPDATED_EVENT));
}

export function getActiveAmbassador(state: AmbassadorPortalState): AmbassadorRecord | null {
  const activeId = getActiveAmbassadorId();
  if (activeId) {
    const found = state.ambassadors.find((a) => a.id === activeId);
    if (found) return found;
  }
  return state.ambassadors[0] || null;
}

export function computeAmbassadorEarnings(
  state: AmbassadorPortalState,
  ambassadorCode: string
): {
  internshipEarnings: number;
  projectEarnings: number;
  totalApprovedEarnings: number;
  totalRequestedOrPaid: number;
  totalPaid: number;
  availableBalance: number;
  softwareCount: number;
  hrCount: number;
  approvedProjectCount: number;
  pendingProjectCount: number;
} {
  const refs = state.studentReferrals.filter(
    (r) => r.ambassadorCode.toUpperCase() === ambassadorCode.toUpperCase() && r.status === "verified"
  );
  const softwareCount = refs.filter((r) => r.programType === "software").length;
  const hrCount = refs.filter((r) => r.programType === "hr").length;
  const internshipEarnings = refs.reduce((sum, r) => sum + (r.commissionInr || 0), 0);

  const projs = state.projectRegistrations.filter(
    (p) => p.ambassadorCode.toUpperCase() === ambassadorCode.toUpperCase()
  );
  const approvedProjs = projs.filter((p) => p.status === "approved");
  const pendingProjectCount = projs.filter((p) => p.status === "pending").length;
  const projectEarnings = approvedProjs.reduce((sum, p) => sum + (p.commissionInr || 0), 0);

  const payouts = state.payoutRequests.filter(
    (p) => p.ambassadorCode.toUpperCase() === ambassadorCode.toUpperCase() && p.status !== "rejected"
  );
  const totalRequestedOrPaid = payouts.reduce((sum, p) => sum + (p.amountInr || 0), 0);
  const totalPaid = payouts
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + (p.amountInr || 0), 0);

  const totalApprovedEarnings = internshipEarnings + projectEarnings;
  return {
    internshipEarnings,
    projectEarnings,
    totalApprovedEarnings,
    totalRequestedOrPaid,
    totalPaid,
    availableBalance: Math.max(0, totalApprovedEarnings - totalRequestedOrPaid),
    softwareCount,
    hrCount,
    approvedProjectCount: approvedProjs.length,
    pendingProjectCount,
  };
}

function recalcPoints(state: AmbassadorPortalState, ambassadorId: string): number {
  const seen = new Map<number, number>();
  for (const sub of state.taskSubmissions) {
    if (sub.ambassadorId === ambassadorId && sub.status !== "rejected") {
      if (sub.taskNumber === 2 && !hasAllSocialFollowProofs(sub.proofImages)) {
        continue;
      }
      seen.set(sub.taskNumber, Math.max(seen.get(sub.taskNumber) || 0, sub.pointsAwarded));
    }
  }
  const total = Array.from(seen.values()).reduce((a, b) => a + b, 0);
  const target = state.ambassadors.find((a) => a.id === ambassadorId);
  if (target) target.points = Math.min(TOTAL_AMBASSADOR_POINTS, total);
  return Math.min(TOTAL_AMBASSADOR_POINTS, total);
}

function addHistory(
  state: AmbassadorPortalState,
  ambassadorId: string,
  type: ActivityHistoryItem["type"],
  title: string,
  description: string,
  pointsDelta?: number
) {
  state.history.unshift({
    id: makeId("HIST"),
    ambassadorId,
    type,
    title,
    description,
    pointsDelta,
    createdAt: new Date().toISOString(),
  });
}

/** Register a new verified ambassador after the formal circular-tick verification step. */
export function registerAmbassador(input: {
  userId?: string | null;
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  yearOfStudy: string;
  city: string;
  linkedinUrl: string;
  instagramHandle: string;
}): AmbassadorRecord {
  const state = loadAmbassadorState();
  const code = generateAmbassadorCode();
  const now = new Date().toISOString();
  const record: AmbassadorRecord = {
    id: makeId("AMB"),
    userId: input.userId || null,
    ambassadorCode: code,
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    mobile: input.mobile.trim(),
    college: input.college.trim(),
    department: input.department.trim(),
    yearOfStudy: input.yearOfStudy.trim(),
    city: input.city.trim(),
    linkedinUrl: input.linkedinUrl.trim(),
    instagramHandle: input.instagramHandle.trim(),
    photoDataUrl: null,
    posterDownloaded: false,
    posterLinkedinUrl: "",
    posterProofDataUrl: null,
    idCardUnlocked: false,
    upiId: "",
    points: 0,
    status: "active",
    verifiedAt: now,
    createdAt: now,
  };

  state.ambassadors.unshift(record);
  addHistory(
    state,
    record.id,
    "onboarding",
    "Verified as AADHYRA Student Ambassador",
    `Unique ID ${record.ambassadorCode} issued for ${record.college}.`
  );
  saveState(state);
  setActiveAmbassadorId(record.id);

  // Best-effort Supabase mirror
  void untypedSupabase
    .from("ambassadors")
    .insert({
      user_id: record.userId,
      ambassador_code: record.ambassadorCode,
      full_name: record.fullName,
      email: record.email,
      mobile: record.mobile,
      college: record.college,
      department: record.department,
      year_of_study: record.yearOfStudy,
      city: record.city,
      linkedin_url: record.linkedinUrl,
      instagram_handle: record.instagramHandle,
      status: "active",
    })
    .then(() => undefined)
    .catch(() => undefined);

  return record;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header?.match(/:(.*?);/);
  const mime = mimeMatch?.[1] || "image/jpeg";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Upload a compressed proof image or video File to Supabase Storage bucket `ambassador-proofs`. */
export async function uploadProofToSupabaseStorage(
  storagePath: string,
  source: string | File
): Promise<string | null> {
  try {
    const payload = typeof source === "string" ? dataUrlToBlob(source) : source;
    const { data, error } = await supabase.storage
      .from("ambassador-proofs")
      .upload(storagePath, payload, { upsert: true });
    if (error || !data?.path) return null;
    return data.path;
  } catch {
    return null;
  }
}

/**
 * Bidirectional sync from Supabase tables into local reactive state.
 * Safe no-op (returns false) if tables aren't migrated yet or user lacks permissions.
 */
export async function syncAmbassadorPortalFromSupabase(): Promise<boolean> {
  try {
    const [ambRes, taskRes, refRes, projRes, certRes, payRes] = await Promise.all([
      untypedSupabase.from("ambassadors").select("*").order("created_at", { ascending: false }),
      untypedSupabase.from("ambassador_task_submissions").select("*").order("created_at", { ascending: false }),
      untypedSupabase.from("ambassador_student_referrals").select("*").order("created_at", { ascending: false }),
      untypedSupabase.from("ambassador_project_registrations").select("*").order("created_at", { ascending: false }),
      untypedSupabase.from("ambassador_certificate_unlocks").select("*").order("unlocked_at", { ascending: false }),
      untypedSupabase.from("ambassador_payout_requests").select("*").order("created_at", { ascending: false }),
    ]);

    if (ambRes.error && taskRes.error && refRes.error && projRes.error) {
      return false;
    }

    const current = loadAmbassadorState();
    let changed = false;

    if (!ambRes.error && Array.isArray(ambRes.data) && ambRes.data.length > 0) {
      const byCode = new Map(current.ambassadors.map((a) => [a.ambassadorCode.toUpperCase(), a]));
      for (const row of ambRes.data as Record<string, unknown>[]) {
        const code = String(row.ambassador_code || "").toUpperCase();
        if (!code) continue;
        const mapped: AmbassadorRecord = {
          id: String(row.id),
          userId: row.user_id ? String(row.user_id) : null,
          ambassadorCode: String(row.ambassador_code),
          fullName: String(row.full_name || ""),
          email: String(row.email || ""),
          mobile: String(row.mobile || ""),
          college: String(row.college || ""),
          department: String(row.department || ""),
          yearOfStudy: String(row.year_of_study || ""),
          city: String(row.city || ""),
          linkedinUrl: String(row.linkedin_url || ""),
          instagramHandle: String(row.instagram_handle || ""),
          photoDataUrl: (row.photo_url as string | null) ?? byCode.get(code)?.photoDataUrl ?? null,
          posterDownloaded: byCode.get(code)?.posterDownloaded ?? false,
          posterLinkedinUrl: String(row.poster_linkedin_url || byCode.get(code)?.posterLinkedinUrl || ""),
          posterProofDataUrl: (row.poster_proof_url as string | null) ?? byCode.get(code)?.posterProofDataUrl ?? null,
          idCardUnlocked: Boolean(row.poster_proof_url) || (byCode.get(code)?.idCardUnlocked ?? false),
          upiId: String(row.upi_id || byCode.get(code)?.upiId || ""),
          points: Number(row.points ?? byCode.get(code)?.points ?? 0),
          status: row.status === "inactive" ? "inactive" : "active",
          verifiedAt: String(row.verified_at || row.created_at || new Date().toISOString()),
          createdAt: String(row.created_at || new Date().toISOString()),
        };
        byCode.set(code, mapped);
      }
      current.ambassadors = Array.from(byCode.values());
      changed = true;
    }

    if (!refRes.error && Array.isArray(refRes.data) && refRes.data.length > 0) {
      const byPayment = new Map(current.studentReferrals.map((r) => [`${r.ambassadorCode}:${r.paymentId}`, r]));
      for (const row of refRes.data as Record<string, unknown>[]) {
        const key = `${row.ambassador_code}:${row.payment_id}`;
        byPayment.set(key, {
          id: String(row.id),
          ambassadorCode: String(row.ambassador_code),
          studentName: String(row.student_name || "Enrolled Student"),
          studentEmail: String(row.student_email || ""),
          studentMobile: String(row.student_mobile || ""),
          programType: row.program_type === "software" ? "software" : "hr",
          paymentId: String(row.payment_id || ""),
          amountPaidInr: Number(row.amount_paid_inr || 0),
          commissionInr: Number(row.commission_inr || 0),
          status: row.status === "pending" ? "pending" : row.status === "rejected" ? "rejected" : "verified",
          createdAt: String(row.created_at || new Date().toISOString()),
        });
      }
      current.studentReferrals = Array.from(byPayment.values());
      changed = true;
    }

    if (!projRes.error && Array.isArray(projRes.data) && projRes.data.length > 0) {
      const byId = new Map(current.projectRegistrations.map((p) => [p.id, p]));
      for (const row of projRes.data as Record<string, unknown>[]) {
        const cost = Number(row.cost_inr || 5000);
        const tierCost: 5000 | 7000 | 10000 = cost >= 10000 ? 10000 : cost >= 7000 ? 7000 : 5000;
        byId.set(String(row.id), {
          id: String(row.id),
          ambassadorCode: String(row.ambassador_code),
          clientOrStudentName: String(row.client_or_student_name || ""),
          mobile: String(row.mobile || ""),
          domain: String(row.domain || ""),
          projectType: row.project_type === "client" ? "client" : "student",
          duration: String(row.duration || ""),
          costInr: tierCost,
          commissionInr: Number(row.commission_inr || getProjectCommission(tierCost)),
          teamMembers: String(row.team_members || ""),
          projectDetails: String(row.project_details || ""),
          deliverables: Array.isArray(row.deliverables) ? (row.deliverables as string[]) : ["Source Code", "PPT", "Manual"],
          status: row.status === "approved" ? "approved" : row.status === "rejected" ? "rejected" : "pending",
          adminNotes: row.admin_notes ? String(row.admin_notes) : undefined,
          validatedAt: row.validated_at ? String(row.validated_at) : undefined,
          createdAt: String(row.created_at || new Date().toISOString()),
        });
      }
      current.projectRegistrations = Array.from(byId.values());
      changed = true;
    }

    if (!payRes.error && Array.isArray(payRes.data) && payRes.data.length > 0) {
      const byId = new Map(current.payoutRequests.map((p) => [p.id, p]));
      for (const row of payRes.data as Record<string, unknown>[]) {
        const code = String(row.ambassador_code || "");
        const ambName =
          current.ambassadors.find((a) => a.ambassadorCode.toUpperCase() === code.toUpperCase())?.fullName || code;
        byId.set(String(row.id), {
          id: String(row.id),
          ambassadorId: String(row.ambassador_id || ""),
          ambassadorCode: code,
          ambassadorName: ambName,
          upiId: String(row.upi_id || ""),
          amountInr: Number(row.amount_inr || 0),
          status:
            row.status === "paid"
              ? "paid"
              : row.status === "processing"
              ? "processing"
              : row.status === "rejected"
              ? "rejected"
              : "pending",
          transactionRef: row.transaction_ref ? String(row.transaction_ref) : undefined,
          expectedPayoutDate: String(row.expected_payout_date || addDaysIso(10)),
          createdAt: String(row.created_at || new Date().toISOString()),
          processedAt: row.processed_at ? String(row.processed_at) : undefined,
        });
      }
      current.payoutRequests = Array.from(byId.values());
      changed = true;
    }

    if (!certRes.error && Array.isArray(certRes.data) && certRes.data.length > 0) {
      const byCode = new Map(current.certificateUnlocks.map((c) => [c.certificateCode, c]));
      for (const row of certRes.data as Record<string, unknown>[]) {
        const m = Number(row.milestone_number || 1);
        const milestoneNumber = (Math.min(5, Math.max(1, m)) as 1 | 2 | 3 | 4 | 5);
        const amb = current.ambassadors.find((a) => a.id === String(row.ambassador_id));
        const certCode = String(row.certificate_code);
        byCode.set(certCode, {
          id: String(row.id),
          ambassadorId: String(row.ambassador_id),
          ambassadorCode: amb?.ambassadorCode || certCode,
          milestoneNumber,
          certificateCode: certCode,
          linkedinPostUrl: String(row.linkedin_post_url || ""),
          linkedinProofDataUrl: String(row.linkedin_proof_url || byCode.get(certCode)?.linkedinProofDataUrl || ""),
          linkedinProofSizeKb: byCode.get(certCode)?.linkedinProofSizeKb || 0,
          status: row.status === "verified" ? "verified" : row.status === "rejected" ? "rejected" : "proof_submitted",
          unlockedAt: String(row.unlocked_at || new Date().toISOString()),
        });
      }
      current.certificateUnlocks = Array.from(byCode.values());
      changed = true;
    }

    if (changed) {
      saveState(current);
    }
    return true;
  } catch {
    return false;
  }
}

function mirrorAmbassadorPointsToSupabase(ambassadorCode: string, points: number) {
  void untypedSupabase
    .from("ambassadors")
    .update({ points, updated_at: new Date().toISOString() })
    .eq("ambassador_code", ambassadorCode)
    .then(() => undefined)
    .catch(() => undefined);
}

function mirrorTaskToSupabase(amb: AmbassadorRecord, sub: TaskSubmissionRecord) {
  mirrorAmbassadorPointsToSupabase(amb.ambassadorCode, amb.points);
  void untypedSupabase
    .from("ambassadors")
    .select("id")
    .eq("ambassador_code", amb.ambassadorCode)
    .maybeSingle()
    .then(({ data }) => {
      const remoteAmbId = (data as { id?: string } | null)?.id;
      if (!remoteAmbId) return;
      return untypedSupabase.from("ambassador_task_submissions").upsert(
        {
          ambassador_id: remoteAmbId,
          task_number: sub.taskNumber,
          points_awarded: sub.pointsAwarded,
          text_response: sub.textResponse || null,
          proof_urls: (sub.proofImages || []).map((p) => ({ platform: p.platform, fileName: p.fileName, sizeKb: p.sizeKb })),
          video_url: sub.externalVideoUrl || null,
          video_meta: sub.videoMeta || null,
          college_audience_count: sub.collegeAudienceCount || null,
          status: sub.status,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "ambassador_id,task_number" }
      );
    })
    .catch(() => undefined);
}

export function updateAmbassadorPosterAndProof(
  ambassadorId: string,
  patch: Partial<{
    photoDataUrl: string | null;
    posterDownloaded: boolean;
    posterLinkedinUrl: string;
    posterProofDataUrl: string | null;
    idCardUnlocked: boolean;
  }>
): AmbassadorRecord | null {
  const state = loadAmbassadorState();
  const target = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!target) return null;
  Object.assign(target, patch);
  if (patch.posterProofDataUrl) {
    target.idCardUnlocked = true;
    addHistory(
      state,
      target.id,
      "poster",
      "LinkedIn Poster Proof Submitted & ID Card Unlocked",
      "Sharp QR Ambassador ID Card generated from poster photo."
    );
  }
  saveState(state);

  // Best-effort Supabase DB + Storage mirror
  if (patch.photoDataUrl) {
    void uploadProofToSupabaseStorage(`${target.ambassadorCode}/photo.jpg`, patch.photoDataUrl);
  }
  if (patch.posterProofDataUrl) {
    void uploadProofToSupabaseStorage(`${target.ambassadorCode}/poster-linkedin-proof.jpg`, patch.posterProofDataUrl);
  }
  void untypedSupabase
    .from("ambassadors")
    .update({
      poster_linkedin_url: target.posterLinkedinUrl || null,
      poster_proof_url: target.posterProofDataUrl ? `${target.ambassadorCode}/poster-linkedin-proof.jpg` : null,
      photo_url: target.photoDataUrl ? `${target.ambassadorCode}/photo.jpg` : null,
      updated_at: new Date().toISOString(),
    })
    .eq("ambassador_code", target.ambassadorCode)
    .then(() => undefined)
    .catch(() => undefined);

  return target;
}

export function updateAmbassadorProfile(
  ambassadorId: string,
  patch: Partial<
    Pick<
      AmbassadorRecord,
      | "fullName"
      | "mobile"
      | "college"
      | "department"
      | "yearOfStudy"
      | "city"
      | "linkedinUrl"
      | "instagramHandle"
      | "upiId"
      | "photoDataUrl"
    >
  >
): AmbassadorRecord | null {
  const state = loadAmbassadorState();
  const target = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!target) return null;
  Object.assign(target, patch);
  saveState(state);

  if (patch.photoDataUrl) {
    void uploadProofToSupabaseStorage(`${target.ambassadorCode}/photo.jpg`, patch.photoDataUrl);
  }
  void untypedSupabase
    .from("ambassadors")
    .update({
      full_name: target.fullName,
      mobile: target.mobile,
      college: target.college,
      department: target.department,
      year_of_study: target.yearOfStudy,
      city: target.city,
      linkedin_url: target.linkedinUrl,
      instagram_handle: target.instagramHandle,
      upi_id: target.upiId,
      updated_at: new Date().toISOString(),
    })
    .eq("ambassador_code", target.ambassadorCode)
    .then(() => undefined)
    .catch(() => undefined);

  return target;
}

function upsertTaskSubmission(
  state: AmbassadorPortalState,
  ambassador: AmbassadorRecord,
  taskNumber: 1 | 2 | 3 | 4 | 5,
  patch: Partial<TaskSubmissionRecord>
): TaskSubmissionRecord {
  const taskDef = AMBASSADOR_TASKS.find((t) => t.number === taskNumber)!;
  const now = new Date().toISOString();
  const existing = state.taskSubmissions.find(
    (s) => s.ambassadorId === ambassador.id && s.taskNumber === taskNumber
  );
  if (existing) {
    Object.assign(existing, patch, {
      pointsAwarded: taskDef.points,
      status: "submitted",
      updatedAt: now,
    });
    recalcPoints(state, ambassador.id);
    return existing;
  }
  const created: TaskSubmissionRecord = {
    id: makeId("TASK"),
    ambassadorId: ambassador.id,
    ambassadorCode: ambassador.ambassadorCode,
    taskNumber,
    pointsAwarded: taskDef.points,
    status: "submitted",
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
  state.taskSubmissions.unshift(created);
  recalcPoints(state, ambassador.id);
  addHistory(
    state,
    ambassador.id,
    "task",
    `Completed Task ${taskNumber}: ${taskDef.shortTitle}`,
    `Awarded +${taskDef.points} points & unlocked Milestone ${taskNumber} Certificate.`,
    taskDef.points
  );
  return created;
}

export function submitTask1Text(ambassadorId: string, textResponse: string): TaskSubmissionRecord | null {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return null;
  const sub = upsertTaskSubmission(state, amb, 1, { textResponse: textResponse.trim() });
  saveState(state);
  mirrorTaskToSupabase(amb, sub);
  return sub;
}

export const REQUIRED_SOCIAL_PLATFORMS: readonly TaskProofImage["platform"][] = [
  "Instagram",
  "Facebook",
  "LinkedIn",
];

export function hasAllSocialFollowProofs(proofImages?: TaskProofImage[]): boolean {
  if (!proofImages || proofImages.length === 0) return false;
  return REQUIRED_SOCIAL_PLATFORMS.every((platform) =>
    proofImages.some((img) => img.platform === platform && Boolean(img.dataUrl))
  );
}

export function submitTask2SocialProof(
  ambassadorId: string,
  proofImages: TaskProofImage[]
): TaskSubmissionRecord | null {
  if (!hasAllSocialFollowProofs(proofImages)) return null;
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return null;
  const sub = upsertTaskSubmission(state, amb, 2, { proofImages });
  saveState(state);
  for (const img of proofImages) {
    void uploadProofToSupabaseStorage(`${amb.ambassadorCode}/task2-${img.platform.toLowerCase()}.jpg`, img.dataUrl);
  }
  mirrorTaskToSupabase(amb, sub);
  return sub;
}

export function submitTask3Video(
  ambassadorId: string,
  videoMeta: StoredVideoMeta | null,
  externalVideoUrl: string,
  notes: string
): TaskSubmissionRecord | null {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return null;
  const sub = upsertTaskSubmission(state, amb, 3, {
    videoMeta,
    externalVideoUrl: externalVideoUrl.trim(),
    textResponse: notes.trim(),
  });
  saveState(state);
  mirrorTaskToSupabase(amb, sub);
  return sub;
}

export function submitTask4CommunityVideo(
  ambassadorId: string,
  videoMeta: StoredVideoMeta | null,
  externalVideoUrl: string,
  collegeAudienceCount: number,
  summary: string
): TaskSubmissionRecord | null {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return null;
  const sub = upsertTaskSubmission(state, amb, 4, {
    videoMeta,
    externalVideoUrl: externalVideoUrl.trim(),
    collegeAudienceCount: Math.max(1, collegeAudienceCount),
    textResponse: summary.trim(),
  });
  saveState(state);
  mirrorTaskToSupabase(amb, sub);
  return sub;
}

/** Called after verified payment on /internships/enroll when a Referral Ambassador ID is entered. */
export function recordPaidInternshipReferral(input: {
  ambassadorCode: string;
  studentName: string;
  studentEmail: string;
  studentMobile: string;
  programType: "hr" | "software";
  paymentId: string;
  amountPaidInr: number;
}): StudentReferralRecord | null {
  const normalizedCode = input.ambassadorCode.trim().toUpperCase();
  if (!normalizedCode) return null;
  const state = loadAmbassadorState();
  const commissionInr =
    input.programType === "software" ? SOFTWARE_INTERNSHIP_COMMISSION_INR : HR_INTERNSHIP_COMMISSION_INR;
  const rec: StudentReferralRecord = {
    id: makeId("REF"),
    ambassadorCode: normalizedCode,
    studentName: input.studentName.trim() || "Enrolled Student",
    studentEmail: input.studentEmail.trim(),
    studentMobile: input.studentMobile.trim(),
    programType: input.programType,
    paymentId: input.paymentId,
    amountPaidInr: input.amountPaidInr,
    commissionInr,
    status: "verified",
    createdAt: new Date().toISOString(),
  };
  state.studentReferrals.unshift(rec);

  const amb = state.ambassadors.find((a) => a.ambassadorCode.toUpperCase() === normalizedCode);
  if (amb) {
    upsertTaskSubmission(state, amb, 5, {
      textResponse: `Verified ${input.programType.toUpperCase()} internship referral (${rec.studentName}).`,
    });
    addHistory(
      state,
      amb.id,
      "referral",
      `Internship Referral Verified (${input.programType.toUpperCase()})`,
      `${rec.studentName} completed enrollment & payment${commissionInr > 0 ? ` — +₹${commissionInr} credited` : ""}.`,
      amb.points < TOTAL_AMBASSADOR_POINTS ? 0 : undefined
    );
  }
  saveState(state);

  void untypedSupabase
    .from("ambassador_student_referrals")
    .insert({
      ambassador_code: normalizedCode,
      student_name: rec.studentName,
      student_email: rec.studentEmail,
      student_mobile: rec.studentMobile,
      program_type: rec.programType,
      payment_id: rec.paymentId,
      amount_paid_inr: rec.amountPaidInr,
      commission_inr: rec.commissionInr,
      status: "verified",
    })
    .then(() => undefined)
    .catch(() => undefined);

  return rec;
}

export function submitProjectRegistration(input: {
  ambassadorCode: string;
  clientOrStudentName: string;
  mobile: string;
  domain: string;
  projectType: "student" | "client";
  duration: string;
  costInr: 5000 | 7000 | 10000;
  teamMembers: string;
  projectDetails: string;
  deliverables?: string[];
}): ProjectRegistrationRecord {
  const state = loadAmbassadorState();
  const normalizedCode = input.ambassadorCode.trim().toUpperCase();
  const commissionInr = getProjectCommission(input.costInr);
  const rec: ProjectRegistrationRecord = {
    id: makeId("PROJ"),
    ambassadorCode: normalizedCode,
    clientOrStudentName: input.clientOrStudentName.trim(),
    mobile: input.mobile.trim(),
    domain: input.domain.trim(),
    projectType: input.projectType,
    duration: input.duration.trim(),
    costInr: input.costInr,
    commissionInr,
    teamMembers: input.teamMembers.trim(),
    projectDetails: input.projectDetails.trim(),
    deliverables: input.deliverables?.length ? input.deliverables : ["Source Code", "PPT", "Manual"],
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  state.projectRegistrations.unshift(rec);

  const amb = state.ambassadors.find((a) => a.ambassadorCode.toUpperCase() === normalizedCode);
  if (amb) {
    addHistory(
      state,
      amb.id,
      "project",
      "Project Registration Submitted (Pending Validation)",
      `${rec.domain} (${rec.projectType}, ₹${rec.costInr.toLocaleString("en-IN")}) — awaits Admin approval for ₹${commissionInr} referral.`
    );
  }
  saveState(state);

  void untypedSupabase
    .from("ambassador_project_registrations")
    .insert({
      ambassador_code: normalizedCode,
      client_or_student_name: rec.clientOrStudentName,
      mobile: rec.mobile,
      domain: rec.domain,
      project_type: rec.projectType,
      duration: rec.duration,
      cost_inr: rec.costInr,
      commission_inr: rec.commissionInr,
      team_members: rec.teamMembers,
      project_details: rec.projectDetails,
      deliverables: rec.deliverables,
      status: "pending",
    })
    .then(() => undefined)
    .catch(() => undefined);

  return rec;
}

export function validateProjectRegistration(
  projectId: string,
  approve: boolean,
  adminNotes = ""
): ProjectRegistrationRecord | null {
  const state = loadAmbassadorState();
  const proj = state.projectRegistrations.find((p) => p.id === projectId);
  if (!proj) return null;
  proj.status = approve ? "approved" : "rejected";
  proj.adminNotes = adminNotes.trim();
  proj.validatedAt = new Date().toISOString();

  const amb = state.ambassadors.find(
    (a) => a.ambassadorCode.toUpperCase() === proj.ambassadorCode.toUpperCase()
  );
  if (amb) {
    if (approve) {
      upsertTaskSubmission(state, amb, 5, {
        textResponse: `Validated project referral: ${proj.domain} (₹${proj.costInr.toLocaleString("en-IN")}).`,
      });
      addHistory(
        state,
        amb.id,
        "project",
        `Project Referral Approved (+₹${proj.commissionInr})`,
        `${proj.clientOrStudentName} (${proj.domain}) validated by Admin.`
      );
    } else {
      addHistory(
        state,
        amb.id,
        "project",
        "Project Registration Needs Review",
        `${proj.clientOrStudentName} (${proj.domain}) was rejected by Admin. ${adminNotes}`
      );
    }
  }
  saveState(state);

  void untypedSupabase
    .from("ambassador_project_registrations")
    .update({
      status: proj.status,
      admin_notes: proj.adminNotes || null,
      validated_at: proj.validatedAt,
    })
    .eq("id", proj.id)
    .then(() => undefined)
    .catch(() => undefined);

  if (amb && approve) {
    const task5 = state.taskSubmissions.find((s) => s.ambassadorId === amb.id && s.taskNumber === 5);
    if (task5) mirrorTaskToSupabase(amb, task5);
  }

  return proj;
}

export function submitCertificateLinkedInProof(
  ambassadorId: string,
  milestoneNumber: 1 | 2 | 3 | 4 | 5,
  linkedinProofDataUrl: string,
  linkedinProofSizeKb: number,
  linkedinPostUrl: string
): CertificateUnlockRecord | null {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return null;

  const existing = state.certificateUnlocks.find(
    (c) => c.ambassadorId === ambassadorId && c.milestoneNumber === milestoneNumber
  );
  const codeSuffix = amb.ambassadorCode.slice(-4);
  if (existing) {
    existing.linkedinProofDataUrl = linkedinProofDataUrl;
    existing.linkedinProofSizeKb = linkedinProofSizeKb;
    existing.linkedinPostUrl = linkedinPostUrl.trim();
    existing.status = "proof_submitted";
    saveState(state);
    return existing;
  }

  const created: CertificateUnlockRecord = {
    id: makeId("CERT"),
    ambassadorId: amb.id,
    ambassadorCode: amb.ambassadorCode,
    milestoneNumber,
    certificateCode: `ADH-CERT-M${milestoneNumber}-${codeSuffix}`,
    linkedinPostUrl: linkedinPostUrl.trim(),
    linkedinProofDataUrl,
    linkedinProofSizeKb,
    status: "proof_submitted",
    unlockedAt: new Date().toISOString(),
  };
  state.certificateUnlocks.unshift(created);
  addHistory(
    state,
    amb.id,
    "certificate",
    `Milestone ${milestoneNumber} Certificate Unlocked`,
    `LinkedIn post proof uploaded — download enabled (${created.certificateCode}).`
  );
  saveState(state);

  const storagePath = `${amb.ambassadorCode}/cert-m${milestoneNumber}-linkedin.jpg`;
  void uploadProofToSupabaseStorage(storagePath, linkedinProofDataUrl);
  void untypedSupabase
    .from("ambassadors")
    .select("id")
    .eq("ambassador_code", amb.ambassadorCode)
    .maybeSingle()
    .then(({ data }) => {
      const remoteAmbId = (data as { id?: string } | null)?.id;
      if (!remoteAmbId) return;
      return untypedSupabase.from("ambassador_certificate_unlocks").upsert(
        {
          ambassador_id: remoteAmbId,
          milestone_number: milestoneNumber,
          certificate_code: created.certificateCode,
          linkedin_post_url: created.linkedinPostUrl || null,
          linkedin_proof_url: storagePath,
          status: "proof_submitted",
        },
        { onConflict: "ambassador_id,milestone_number" }
      );
    })
    .catch(() => undefined);

  return created;
}

export function requestUpiPayout(
  ambassadorId: string,
  upiId: string,
  amountInr: number
): PayoutRequestRecord | null {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb || amountInr <= 0) return null;
  amb.upiId = upiId.trim();
  const req: PayoutRequestRecord = {
    id: makeId("PAY"),
    ambassadorId: amb.id,
    ambassadorCode: amb.ambassadorCode,
    ambassadorName: amb.fullName,
    upiId: upiId.trim(),
    amountInr: Math.round(amountInr),
    status: "pending",
    expectedPayoutDate: addDaysIso(10),
    createdAt: new Date().toISOString(),
  };
  state.payoutRequests.unshift(req);
  addHistory(
    state,
    amb.id,
    "payout",
    `UPI Payout Requested (₹${req.amountInr.toLocaleString("en-IN")})`,
    `Sent to ${req.upiId}. Expected within 10 days after verification (${req.expectedPayoutDate}).`
  );
  saveState(state);

  void untypedSupabase
    .from("ambassadors")
    .select("id")
    .eq("ambassador_code", amb.ambassadorCode)
    .maybeSingle()
    .then(({ data }) => {
      const remoteAmbId = (data as { id?: string } | null)?.id;
      if (!remoteAmbId) return;
      return untypedSupabase.from("ambassador_payout_requests").insert({
        ambassador_id: remoteAmbId,
        ambassador_code: amb.ambassadorCode,
        upi_id: req.upiId,
        amount_inr: req.amountInr,
        status: "pending",
        expected_payout_date: req.expectedPayoutDate,
      });
    })
    .catch(() => undefined);

  return req;
}

export function updatePayoutStatus(
  payoutId: string,
  status: PayoutRequestRecord["status"],
  transactionRef = ""
): PayoutRequestRecord | null {
  const state = loadAmbassadorState();
  const req = state.payoutRequests.find((p) => p.id === payoutId);
  if (!req) return null;
  req.status = status;
  if (transactionRef.trim()) req.transactionRef = transactionRef.trim();
  if (status === "paid" || status === "rejected") req.processedAt = new Date().toISOString();
  addHistory(
    state,
    req.ambassadorId,
    "payout",
    `Payout Marked ${status.toUpperCase()}`,
    `₹${req.amountInr.toLocaleString("en-IN")} to ${req.upiId}${req.transactionRef ? ` (Ref: ${req.transactionRef})` : ""}.`
  );
  saveState(state);

  void untypedSupabase
    .from("ambassador_payout_requests")
    .update({
      status: req.status,
      transaction_ref: req.transactionRef || null,
      processed_at: req.processedAt || null,
    })
    .eq("id", req.id)
    .then(() => undefined)
    .catch(() => undefined);

  return req;
}

export function adminToggleAmbassadorStatus(
  ambassadorId: string,
  status: "active" | "inactive"
): void {
  const state = loadAmbassadorState();
  const amb = state.ambassadors.find((a) => a.id === ambassadorId);
  if (!amb) return;
  amb.status = status;
  saveState(state);

  void untypedSupabase
    .from("ambassadors")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("ambassador_code", amb.ambassadorCode)
    .then(() => undefined)
    .catch(() => undefined);
}

export function adminReviewTaskSubmission(
  submissionId: string,
  status: "approved" | "rejected",
  adminNotes = ""
): void {
  const state = loadAmbassadorState();
  const sub = state.taskSubmissions.find((s) => s.id === submissionId);
  if (!sub) return;
  sub.status = status;
  sub.adminNotes = adminNotes.trim();
  sub.updatedAt = new Date().toISOString();
  const pts = recalcPoints(state, sub.ambassadorId);
  saveState(state);

  mirrorAmbassadorPointsToSupabase(sub.ambassadorCode, pts);
  void untypedSupabase
    .from("ambassador_task_submissions")
    .update({ status, admin_notes: sub.adminNotes || null, updated_at: sub.updatedAt })
    .eq("id", sub.id)
    .then(() => undefined)
    .catch(() => undefined);
}

export function adminVerifyCertificate(
  certId: string,
  status: "verified" | "rejected"
): void {
  const state = loadAmbassadorState();
  const cert = state.certificateUnlocks.find((c) => c.id === certId);
  if (!cert) return;
  cert.status = status;
  saveState(state);

  void untypedSupabase
    .from("ambassador_certificate_unlocks")
    .update({ status })
    .eq("certificate_code", cert.certificateCode)
    .then(() => undefined)
    .catch(() => undefined);
}
