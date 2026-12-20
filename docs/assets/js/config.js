// Uplift — public config. No secrets: the audit, upgrade, stats and waitlist
// functions read their secrets on the server. The publishable key is designed
// for the browser and only opens the public Auth and REST endpoints.

export const VERSION = "1.50.0";
export const SITE_URL = "https://uplift-nro00c.freebuff.site";
export const AI_STRENGTHS = {
  low: { label: "Low", maxChars: 300 },
  medium: { label: "Medium", maxChars: 900 },
  high: { label: "High", maxChars: 1600 },
  extra: { label: "Extra", maxChars: 2400 },
  max: { label: "Max", maxChars: 3500 },
};
export const COMMUNITY_URL = "https://discord.gg/7sDdntCJ5";
export const SUPABASE_URL = "https://lwxtgbleoysggleccprd.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_FVptZb-QgFyTcqUnt25yuA_98G0Cr-K";
export const AUTH_ENDPOINT = `${SUPABASE_URL}/auth/v1`;
export const REST_ENDPOINT = `${SUPABASE_URL}/rest/v1`;
export const ANALYZE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-analyze`;
export const UPGRADE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-upgrade`;
export const UPGRADE_JOB_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-upgrade-job`;
export const WAITLIST_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-waitlist`;
export const OWNER_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-owner`;
export const ASSISTANT_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-assistant`;
export const SHARE_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-share`;
export const STATS_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-stats`;
export const PUBLISH_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-publish`;
export const CONFIG_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-config`;
export const WALL_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-wall`;
export const MAIL_ENDPOINT = `${SUPABASE_URL}/functions/v1/upl-mail`;
export const WALL_API = "/wall/api";
export const BOT_INVITE_URL = "https://discord.gg/7sDdntCJ5";
export const STATS_API = "/numbers/api";
export const BUILD_ENDPOINT = "/build/api";
export const BUILD_HEALTH_ENDPOINT = `${BUILD_ENDPOINT}?action=health`;
