import { supabase } from '@/integrations/supabase/client';

/**
 * Extracts the server error message from `supabase.functions.invoke` responses,
 * including JSON bodies inside `FunctionsHttpError.context`.
 */
export async function extractFunctionError(
  data: { error?: string } | null | undefined,
  error: { message?: string; context?: unknown } | null | undefined,
  fallback: string,
): Promise<string> {
  if (data?.error) return data.error;
  if (error?.context && typeof (error.context as Response).clone === 'function') {
    try {
      const cloned = (error.context as Response).clone();
      const raw = await cloned.text();
      if (raw) {
        try {
          const payload = JSON.parse(raw);
          if (payload?.error) return String(payload.error);
          if (payload?.message) return String(payload.message);
        } catch {
          return raw;
        }
      }
    } catch {
      // Ignore response read failures and fall back below
    }
  }
  return error?.message || fallback;
}

/**
 * Refreshes the auth session when missing or within 60 seconds of expiry.
 * Pass `required = false` for endpoints that also support anonymous callers.
 */
export async function ensureFreshSession(required = true): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    if (!required) return;
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session) {
      throw new Error('Your login session expired. Please sign in again.');
    }
    return;
  }

  const expiresAtMs = session.expires_at ? session.expires_at * 1000 : 0;
  if (expiresAtMs - Date.now() < 60_000) {
    const { data, error } = await supabase.auth.refreshSession();
    if (required && (error || !data.session)) {
      throw new Error('Your login session expired. Please sign in again.');
    }
  }
}
