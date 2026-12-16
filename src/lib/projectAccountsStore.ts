import { untypedSupabase } from "@/lib/internshipDb";

export type ProjectLoginCategory = "student" | "client" | "company";

export interface ProjectCategoryMeta {
  value: ProjectLoginCategory;
  label: string;
  shortLabel: string;
  prefix: "STP" | "CLP" | "CMP";
  sampleId: string;
  description: string;
}

export const PROJECT_LOGIN_CATEGORIES: ProjectCategoryMeta[] = [
  {
    value: "student",
    label: "Student Project Login",
    shortLabel: "Student Project",
    prefix: "STP",
    sampleId: "STP-001",
    description: "Academic, capstone & final-year student projects",
  },
  {
    value: "client",
    label: "Client Project Login",
    shortLabel: "Client Project",
    prefix: "CLP",
    sampleId: "CLP-001",
    description: "External client software, web & AI delivery",
  },
  {
    value: "company",
    label: "Company Project Login",
    shortLabel: "Company Project",
    prefix: "CMP",
    sampleId: "CMP-001",
    description: "Enterprise & corporate project partnerships",
  },
];

export interface ProjectPortalAccount {
  id: string;
  project_account_id: string;
  user_id: string;
  category: ProjectLoginCategory;
  full_name: string;
  email: string;
  mobile: string | null;
  organization: string | null;
  status: "active" | "suspended";
  last_login_at: string;
  created_at: string;
  updated_at: string;
}

const ACCOUNTS_STORAGE_KEY = "aadhyra_project_portal_accounts_v1";
const SELECTED_CATEGORY_KEY = "aadhyra_project_login_category";
const PORTAL_SESSION_ONLY_KEY = "aadhyra_portal_session_only";
export const PROJECT_ACCOUNTS_UPDATED_EVENT = "aadhyra:project-accounts-updated";

export function setProjectPortalSessionOnly(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(PORTAL_SESSION_ONLY_KEY, "1");
    } else {
      window.sessionStorage.removeItem(PORTAL_SESSION_ONLY_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function isProjectPortalSessionOnly(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(PORTAL_SESSION_ONLY_KEY) === "1";
  } catch {
    return false;
  }
}

export function isProjectPortalRestrictedUser(
  user: { user_metadata?: Record<string, unknown> } | null | undefined,
  roles: readonly string[] = [],
): boolean {
  if (!user || roles.includes("admin")) return false;
  return user.user_metadata?.signup_type === "project_portal" || isProjectPortalSessionOnly();
}

export function isValidProjectCategory(val: string | null | undefined): val is ProjectLoginCategory {
  return val === "student" || val === "client" || val === "company";
}

export function getProjectCategoryMeta(category: ProjectLoginCategory): ProjectCategoryMeta {
  return PROJECT_LOGIN_CATEGORIES.find((c) => c.value === category) || PROJECT_LOGIN_CATEGORIES[0];
}

export function formatProjectAccountId(category: ProjectLoginCategory, sequence: number): string {
  const { prefix } = getProjectCategoryMeta(category);
  const safeSeq = Math.max(1, Math.floor(sequence));
  return `${prefix}-${String(safeSeq).padStart(3, "0")}`;
}

export function parseProjectAccountSequence(projectAccountId: string, prefix: string): number {
  const match = new RegExp(`^${prefix}-(\\d+)$`, "i").exec(projectAccountId.trim());
  return match ? parseInt(match[1], 10) : 0;
}

export function setSelectedProjectCategory(category: ProjectLoginCategory) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SELECTED_CATEGORY_KEY, category);
  } catch {
    // Ignore storage errors
  }
}

export function getSelectedProjectCategory(fallback: ProjectLoginCategory = "student"): ProjectLoginCategory {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.sessionStorage.getItem(SELECTED_CATEGORY_KEY);
    return isValidProjectCategory(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function readLocalAccounts(): ProjectPortalAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectPortalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeLocalAccounts(accounts: ProjectPortalAccount[], emitEvent = true) {
  if (typeof window === "undefined") return;
  try {
    const nextValue = JSON.stringify(accounts);
    if (window.localStorage.getItem(ACCOUNTS_STORAGE_KEY) === nextValue) return;
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, nextValue);
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent(PROJECT_ACCOUNTS_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function mergeAccounts(remote: ProjectPortalAccount[], local: ProjectPortalAccount[]): ProjectPortalAccount[] {
  const byKey = new Map<string, ProjectPortalAccount>();
  for (const item of local) {
    byKey.set(`${item.user_id}:${item.category}`, item);
  }
  for (const item of remote) {
    byKey.set(`${item.user_id}:${item.category}`, item);
  }
  return Array.from(byKey.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export async function fetchAllProjectPortalAccounts(): Promise<ProjectPortalAccount[]> {
  try {
    const { data, error } = await untypedSupabase
      .from("project_portal_accounts")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data)) {
      const remote = data as ProjectPortalAccount[];
      writeLocalAccounts(remote, false);
      return remote;
    }
  } catch {
    // Gracefully keep local fallback if table isn't migrated on live server yet
  }
  return readLocalAccounts();
}

export async function fetchUserProjectPortalAccounts(userId: string): Promise<ProjectPortalAccount[]> {
  const all = await fetchAllProjectPortalAccounts();
  return all.filter((a) => a.user_id === userId);
}

/**
 * Ensures a logged-in user has a dedicated Project Account ID for the chosen category
 * (`STP-001` for student, `CLP-001` for client, `CMP-001` for company), syncing with Supabase
 * when the table exists and falling back safely to localStorage without affecting the live server.
 */
export async function ensureProjectAccountForLogin(input: {
  userId: string;
  category: ProjectLoginCategory;
  fullName: string;
  email: string;
  mobile?: string | null;
  organization?: string | null;
}): Promise<ProjectPortalAccount> {
  try {
    const { data, error } = await untypedSupabase.rpc("ensure_project_portal_account", {
      p_category: input.category,
      p_full_name: input.fullName.trim() || null,
      p_email: input.email.trim() || null,
      p_mobile: input.mobile ?? null,
      p_organization: input.organization ?? null,
    });
    if (!error && data) {
      const synced = data as ProjectPortalAccount;
      writeLocalAccounts([
        synced,
        ...readLocalAccounts().filter(
          (a) => !(a.user_id === synced.user_id && a.category === synced.category),
        ),
      ]);
      return synced;
    }
  } catch {
    // Fall back cleanly when RPC is unavailable (e.g. offline/mocked tests)
  }

  const allAccounts = await fetchAllProjectPortalAccounts();
  const existing = allAccounts.find(
    (a) => a.user_id === input.userId && a.category === input.category,
  );
  const now = new Date().toISOString();

  if (existing) {
    const refreshed: ProjectPortalAccount = {
      ...existing,
      full_name: input.fullName.trim() || existing.full_name,
      email: input.email.trim() || existing.email,
      mobile: input.mobile ?? existing.mobile,
      organization: input.organization ?? existing.organization,
      last_login_at: now,
      updated_at: now,
    };

    try {
      await untypedSupabase
        .from("project_portal_accounts")
        .update({
          last_login_at: now,
          updated_at: now,
          full_name: refreshed.full_name,
        })
        .eq("user_id", input.userId)
        .eq("category", input.category);
    } catch {
      // Ignore if table not migrated yet
    }

    const local = readLocalAccounts();
    const updatedLocal = local.some(
      (a) => a.user_id === input.userId && a.category === input.category,
    )
      ? local.map((a) => (a.user_id === input.userId && a.category === input.category ? refreshed : a))
      : [refreshed, ...local];
    writeLocalAccounts(updatedLocal);
    return refreshed;
  }

  // Generate next sequential ID for this category (`STP-001`, `CLP-001`, `CMP-001`)
  const { prefix } = getProjectCategoryMeta(input.category);
  const categoryAccounts = allAccounts.filter((a) => a.category === input.category);
  const maxSeq = categoryAccounts.reduce((max, acc) => {
    const seq = parseProjectAccountSequence(acc.project_account_id, prefix);
    return seq > max ? seq : max;
  }, 0);

  const nextId = formatProjectAccountId(input.category, maxSeq + 1);
  const created: ProjectPortalAccount = {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `pa_${Date.now()}`,
    project_account_id: nextId,
    user_id: input.userId,
    category: input.category,
    full_name: input.fullName.trim() || input.email.split("@")[0] || "Project User",
    email: input.email.trim(),
    mobile: input.mobile ?? null,
    organization: input.organization ?? null,
    status: "active",
    last_login_at: now,
    created_at: now,
    updated_at: now,
  };

  try {
    const { data, error } = await untypedSupabase
      .from("project_portal_accounts")
      .insert({
        project_account_id: created.project_account_id,
        user_id: created.user_id,
        category: created.category,
        full_name: created.full_name,
        email: created.email,
        mobile: created.mobile,
        organization: created.organization,
        status: created.status,
        last_login_at: created.last_login_at,
      })
      .select("*")
      .single();

    if (!error && data) {
      const inserted = data as ProjectPortalAccount;
      writeLocalAccounts([
        inserted,
        ...readLocalAccounts().filter(
          (a) => !(a.user_id === inserted.user_id && a.category === inserted.category),
        ),
      ]);
      return inserted;
    }
  } catch {
    // Keep local record cleanly if live DB isn't migrated yet
  }

  writeLocalAccounts([created, ...readLocalAccounts()]);
  return created;
}

export async function updateProjectAccountStatus(
  projectAccountId: string,
  status: "active" | "suspended",
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await untypedSupabase
      .from("project_portal_accounts")
      .update({ status, updated_at: now })
      .eq("project_account_id", projectAccountId);
  } catch {
    // Keep local update intact
  }

  const local = readLocalAccounts();
  writeLocalAccounts(
    local.map((a) =>
      a.project_account_id === projectAccountId ? { ...a, status, updated_at: now } : a,
    ),
  );
}
