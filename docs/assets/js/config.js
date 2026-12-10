// Uplift — public config. No keys, no secrets: the audit and waitlist
// functions are open endpoints that read their secrets on the server.

export const VERSION = "1.0.4";
export const SUPABASE_URL = "https://lwxtgbleoysggleccprd.supabase.co";
export const ANALYZE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-analyze`;
export const WAITLIST_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-waitlist`;
