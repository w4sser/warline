/** Supabase REST (PostgREST) access via plain fetch; enabled when SUPABASE_URL + SUPABASE_SERVICE_KEY are set. */
export const SB_URL = process.env.SUPABASE_URL?.replace(/\/(rest\/v1\/?)?$/, "").replace(/\/$/, "");
export const SB_KEY = process.env.SUPABASE_SERVICE_KEY;
export const supabaseEnabled = Boolean(SB_URL && SB_KEY);
// New-style secret keys (sb_secret_…) go in `apikey` only; legacy service_role JWTs also as Bearer.
export const sbHeaders = (): Record<string, string> => ({ apikey: SB_KEY!, ...(SB_KEY?.startsWith("eyJ") ? { Authorization: `Bearer ${SB_KEY}` } : {}), "Content-Type": "application/json" });
export const sbRest = (path: string) => `${SB_URL}/rest/v1/${path}`;
