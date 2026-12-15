// Superadmin's OWN database (separate Supabase project).
// The vehicle admin + customer app keep using SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.
const SA_URL = process.env.SA_SUPABASE_URL;
const SA_KEY = process.env.SA_SUPABASE_SERVICE_ROLE_KEY ?? "";

export const saConfigured = () => !!SA_URL?.startsWith("https://") && !!SA_KEY;

export function saFetch(path: string, init: RequestInit = {}) {
  return fetch(`${SA_URL}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      apikey: SA_KEY,
      ...(SA_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${SA_KEY}` } : {}),
      "Content-Type": "application/json",
      ...(init.headers as Record<string, string>),
    },
  });
}
