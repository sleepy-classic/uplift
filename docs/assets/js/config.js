// Uplift — public config. No keys, no secrets: the audit, upgrade and waitlist
// functions are open endpoints that read their secrets on the server.

export const VERSION = "1.2.0";
export const SUPABASE_URL = "https://lwxtgbleoysggleccprd.supabase.co";
export const ANALYZE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-analyze`;
export const UPGRADE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-upgrade`;
export const WAITLIST_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-waitlist`;
