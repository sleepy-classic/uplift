// Uplift — a small Supabase Auth client. No library, no token in a URL that
// stays in history, and every account read/write uses the verified session.
import {
  AUTH_ENDPOINT,
  MAIL_ENDPOINT,
  REST_ENDPOINT,
  SITE_URL,
  SUPABASE_PUBLISHABLE_KEY,
} from "./config.js?v=1.51.0";

const SESSION_KEY = "uplift:auth:1.11";
const SETTINGS_KEY = "uplift:auth-settings:1.11";

export class AuthError extends Error {
  constructor(message, status = 0, code = "") {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

// The mail function maps failures to these five codes and sends one plain
// sentence with each: account_under_validation, not_enough_credits,
// rate_limited, daily_limit_near, send_failed.
const MAIL_FALLBACK = "Try again.";

/** The plain mail sentence for a named mail failure, or "" for any other error. */
export function mailErrorText(error) {
  return error?.mail ? (error?.message || "").trim() || MAIL_FALLBACK : "";
}

function messageFrom(payload, fallback) {
  return (
    payload?.error_description ||
    payload?.msg ||
    payload?.message ||
    (typeof payload?.error === "string" ? payload.error : "") ||
    fallback
  );
}

async function request(path, { method = "GET", body, token, headers = {} } = {}) {
  let response;
  try {
    response = await fetch(`${AUTH_ENDPOINT}${path}`, {
      method,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit",
    });
  } catch {
    throw new AuthError("We cannot reach the account service. Check your connection.", 0, "network");
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const code = String(payload?.error_code || payload?.code || (response.status === 429 ? "rate_limit" : response.status === 401 ? "session" : ""));
    throw new AuthError(
      messageFrom(payload, response.status === 429
        ? "Too many tries. Wait a minute and try again."
        : "That did not work. Check the details and try again."),
      response.status,
      code,
    );
  }
  return payload;
}

export function redirectTo() {
  return `${location.origin}/account`;
}

/** The reset link always returns to the public site, not a preview address. */
export function resetRedirectTo() {
  return `${SITE_URL}/reset`;
}

export function saveSession(payload) {
  if (!payload?.access_token) return null;
  const expiresIn = Number(payload.expires_in) || 3600;
  const session = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token || "",
    expires_at: Number(payload.expires_at) || Math.floor(Date.now() / 1000) + expiresIn,
    user: payload.user || null,
    token_type: payload.token_type || "bearer",
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // A private window can still use the account for this page.
  }
  return session;
}

export function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.access_token) return null;
    return session;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Read the implicit-flow tokens Supabase puts in the hash after a magic link. */
export function captureHashSession() {
  const raw = location.hash.replace(/^#/, "");
  if (!raw || !/[?&]?access_token=/.test(raw)) return null;
  const params = new URLSearchParams(raw);
  const accessToken = params.get("access_token");
  if (!accessToken) return null;
  const session = saveSession({
    access_token: accessToken,
    refresh_token: params.get("refresh_token") || "",
    expires_in: Number(params.get("expires_in")) || 3600,
    user: null,
  });
  const clean = new URL(location.href);
  clean.hash = "";
  history.replaceState(null, "", clean.pathname + clean.search);
  return session;
}

export async function refreshSession(session = readSession()) {
  if (!session?.refresh_token) return null;
  try {
    const payload = await request("/token?grant_type=refresh_token", {
      method: "POST",
      body: { refresh_token: session.refresh_token },
    });
    return saveSession(payload);
  } catch {
    clearSession();
    return null;
  }
}

export async function getSession() {
  let session = readSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at - 45 < Math.floor(Date.now() / 1000)) {
    session = await refreshSession(session);
  }
  return session;
}

export async function currentUser(session = readSession()) {
  if (!session?.access_token) return null;
  try {
    const user = await request("/user", { token: session.access_token });
    if (user?.id) {
      session.user = user;
      saveSession(session);
    }
    return user;
  } catch (error) {
    if (error?.status === 401) {
      const fresh = await refreshSession(session);
      if (fresh) return currentUser(fresh);
    }
    return null;
  }
}

export async function signUp({ email, password, name = "", referredBy = "" }) {
  return request("/signup", {
    method: "POST",
    body: {
      email,
      password,
      data: { name, referred_by: referredBy },
    },
  });
}

function pageLang() {
  try {
    return String(document.documentElement.lang || "en").slice(0, 2);
  } catch {
    return "en";
  }
}

/**
 * Our own mail function. It answers ok only when the mail is sent. A named
 * mail failure throws with the plain sentence for the page, so no Supabase
 * fallback sends another mail. Any other answer (no key, a network fault) is a
 * plain false, so the caller can use the Supabase call instead.
 */
export async function requestMail({ email, kind = "magiclink" }) {
  try {
    const response = await fetch(MAIL_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, kind, lang: pageLang() }),
      credentials: "omit",
    });
    const payload = await response.json().catch(() => null);
    if (response.ok && payload?.ok === true) return true;
    const code = payload?.error || payload?.code || "";
    if (code && payload?.message) {
      const failure = new AuthError(String(payload.message).trim(), response.status, code);
      failure.mail = true;
      throw failure;
    }
    return false;
  } catch (error) {
    if (error instanceof AuthError) throw error;
    return false;
  }
}

export async function resetPasswordForEmail({ email }) {
  if (await requestMail({ email, kind: "recovery" })) return { ok: true, mail: true };
  return request(`/recover?redirect_to=${encodeURIComponent(resetRedirectTo())}`, {
    method: "POST",
    body: { email },
  });
}

/** Needs a session: the recovery link, a magic link or a normal sign-in. */
export async function updatePassword({ password }) {
  let session = await getSession();
  if (!session?.access_token) throw new AuthError("Open the link from your email first.", 401, "no_session");
  try {
    return await request("/user", {
      method: "PUT",
      token: session.access_token,
      body: { password },
    });
  } catch (error) {
    if (error?.status !== 401) throw error;
    session = await refreshSession(session);
    if (!session) throw new AuthError("Open the link from your email first.", 401, "no_session");
    return request("/user", {
      method: "PUT",
      token: session.access_token,
      body: { password },
    });
  }
}

export async function signInPassword({ email, password }) {
  const payload = await request("/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  return saveSession(payload);
}

export async function sendMagicLink({ email, referredBy = "" }) {
  // Our own mail first. Any other answer falls back to Supabase, so the form
  // keeps working while the mail key is missing or Resend is down.
  if (await requestMail({ email, kind: "magiclink" })) return { ok: true, mail: true };
  return request(`/otp?redirect_to=${encodeURIComponent(redirectTo())}`, {
    method: "POST",
    body: {
      email,
      create_user: true,
      gotrue_meta_security: {},
      data: { referred_by: referredBy },
    },
  });
}

/** Invite mail from our own code. A failure falls back to a sign-in link. */
export async function inviteByEmail({ email }) {
  if (await requestMail({ email, kind: "invite" })) return { ok: true, mail: true };
  return sendMagicLink({ email });
}

export async function signInGithub() {
  const url = `${AUTH_ENDPOINT}/authorize?provider=github&redirect_to=${encodeURIComponent(redirectTo())}`;
  location.assign(url);
}

export async function signOut() {
  const session = readSession();
  clearSession();
  if (!session?.access_token) return;
  try {
    await request("/logout", { method: "POST", token: session.access_token });
  } catch {
    // The local session is gone even if the network call is not.
  }
}

/** Public provider switches. GitHub only appears when the server has it on. */
export async function authSettings() {
  try {
    const cached = sessionStorage.getItem(SETTINGS_KEY);
    if (cached) return JSON.parse(cached);
  } catch {
    /* no cache */
  }
  let payload = null;
  try {
    payload = await request("/settings");
  } catch {
    payload = null;
  }
  const settings = {
    email: Boolean(payload?.external?.email),
    github: Boolean(payload?.external?.github),
    autoconfirm: Boolean(payload?.mailer_autoconfirm),
  };
  try {
    sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* no cache */
  }
  return settings;
}

async function restRequest(path, { method = "GET", body, token, prefer } = {}) {
  let response;
  try {
    response = await fetch(`${REST_ENDPOINT}${path}`, {
      method,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        ...(prefer ? { prefer } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit",
    });
  } catch {
    throw new AuthError("We cannot reach your saved work. Check your connection.");
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const detail = payload?.message || payload?.details || "";
    throw new AuthError(detail || "We could not load that just now.", response.status);
  }
  return payload;
}

/** A REST call with one silent refresh when the access token has just expired. */
export async function accountRequest(path, options = {}) {
  let session = await getSession();
  if (!session) throw new AuthError("Sign in first.", 401);
  try {
    return await restRequest(path, { ...options, token: session.access_token });
  } catch (error) {
    if (error?.status !== 401) throw error;
    session = await refreshSession(session);
    if (!session) throw new AuthError("Your session ended. Sign in again.", 401);
    return restRequest(path, { ...options, token: session.access_token });
  }
}

export function accountRpc(name, body) {
  return accountRequest(`/rpc/${name}`, { method: "POST", body, prefer: "return=representation" });
}

export function initials(name, email = "") {
  const source = String(name || email.split("@")[0] || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function firstLetter(name, email = "") {
  const source = String(name || String(email).split("@")[0] || "U").trim();
  return source ? source[0].toUpperCase() : "U";
}

/** Only a public https URL from our own bucket is shown as a picture. */
export function avatarSrc(profile) {
  const url = String(profile?.avatar_url || "").trim();
  return /^https:\/\/\S+$/i.test(url) && url.length <= 500 ? url : "";
}

export function displayName(user, profile) {
  return (
    String(profile?.name || "").trim() ||
    String(user?.user_metadata?.full_name || user?.user_metadata?.name || "").trim() ||
    String(user?.email || "").split("@")[0] ||
    "Friend"
  );
}
