// Uplift — keep the Supabase Free project awake from an outside scheduler.
// Run: node scripts/keep-alive.mjs
// The health route reads no database row. See README "Deploy the functions".
const DEFAULT_URL = "https://lwxtgbleoysggleccprd.supabase.co/functions/v1/upl-build?action=health";
const url = process.env.UPLIFT_KEEPALIVE_URL || DEFAULT_URL;
const timeoutMs = Number(process.env.UPLIFT_KEEPALIVE_TIMEOUT_MS) || 15000;
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), timeoutMs);

try {
  const response = await fetch(url, {
    method: "GET",
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: controller.signal,
  });
  const text = await response.text();
  let version = "";
  try {
    version = JSON.parse(text)?.version || "";
  } catch {
    version = "";
  }
  if (!response.ok) {
    console.error(`keep-alive failed: HTTP ${response.status}`);
    process.exitCode = 1;
  } else {
    console.log(`keep-alive ok: HTTP ${response.status}${version ? ` version ${version}` : ""}`);
  }
} catch (error) {
  console.error(`keep-alive failed: ${error?.name || "request"}`);
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
}
