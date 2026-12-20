// Uplift — one sign-in dialog for every page. The checker stays open without
// an account. A new account gets one free published site.
import {
  accountRequest,
  avatarSrc,
  captureHashSession,
  currentUser,
  displayName,
  firstLetter,
  getSession,
  initials,
  mailErrorText,
  resetPasswordForEmail,
  saveSession,
  sendMagicLink,
  signInPassword,
  signOut,
  signUp,
} from "./auth.js?v=1.51.0";
import { t as translate } from "./i18n.js?v=1.51.0";


let dialog = null;
let els = null;
let mode = "signin";
let tab = "password";
let user = null;
let profileName = "";
let profileAvatar = "";
let resendTimer = 0;
let resendLeft = 0;

function lang() {
  const code = String(document.documentElement.lang || "en").slice(0, 2);
  return ["en", "de", "es", "fr", "tr"].includes(code) ? code : "en";
}

function t(key, vars = {}) {
  let text = translate(`signin.${key}`);
  for (const [name, value] of Object.entries(vars)) text = text.replace(`{${name}}`, String(value));
  return text;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function buildDialog() {
  if (dialog) return;
  dialog = document.createElement("dialog");
  dialog.className = "signin-dialog";
  dialog.setAttribute("aria-labelledby", "signin-title");
  dialog.innerHTML = `
    <div class="signin-card glass">
      <button class="signin-close" type="button" data-signin-close aria-label="${esc(t("close"))}">×</button>
      <p class="small muted">${esc(t("eyebrow"))}</p>
      <h2 class="signin-title" id="signin-title">${esc(t("title"))}</h2>
      <p class="signin-lede">${esc(t("lede"))}</p>
      <div class="signin-tabs" role="tablist" aria-label="${esc(t("title"))}">
        <button type="button" role="tab" aria-selected="true" data-signin-tab="password">${esc(t("tabPassword"))}</button>
        <button type="button" role="tab" aria-selected="false" tabindex="-1" data-signin-tab="magic">${esc(t("tabMagic"))}</button>
      </div>
      <form class="signin-form" data-signin-form novalidate>
        <div class="signin-field" data-signin-name-field hidden>
          <label class="field-label" for="signin-name">${esc(t("name"))}</label>
          <input class="field-input" id="signin-name" name="name" type="text" autocomplete="name" maxlength="80" aria-describedby="signin-error">
        </div>
        <div class="signin-field">
          <label class="field-label" for="signin-email">${esc(t("email"))}</label>
          <input class="field-input" id="signin-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@your-shop.de" aria-describedby="signin-error" required>
        </div>
        <div class="signin-field" data-signin-password-field>
          <label class="field-label" for="signin-password">${esc(t("password"))}</label>
          <input class="field-input" id="signin-password" name="password" type="password" autocomplete="current-password" minlength="6" placeholder="${esc(t("passwordPlaceholder"))}" aria-describedby="signin-error">
        </div>
        <p class="signin-error" id="signin-error" data-signin-error role="alert" hidden></p>
        <p class="signin-hint" data-signin-hint hidden></p>
        <div class="signin-actions" data-signin-actions hidden>
          <button class="btn btn--quiet signin-action" type="button" data-signin-action-signin>${esc(t("actionSignIn"))}</button>
          <button class="btn btn--quiet signin-action" type="button" data-signin-action-reset>${esc(t("actionReset"))}</button>
        </div>
        <p class="signin-status" data-signin-status role="status" aria-live="polite"></p>
        <button class="btn btn--wide" type="submit" data-signin-submit>${esc(t("signIn"))}</button>
        <button class="btn btn--quiet btn--wide" type="button" data-signin-magic hidden>${esc(t("magicSend"))}</button>
        <button class="signin-resend" type="button" data-signin-resend hidden>${esc(t("resend"))}</button>
      </form>
      <p class="signin-switch"><button type="button" class="text-link" data-signin-mode>${esc(t("newHere"))}</button></p>
      <p class="signin-fine small muted">${esc(t("free"))}</p>
    </div>`;
  document.body.append(dialog);
  els = {
    card: dialog.querySelector(".signin-card"),
    close: dialog.querySelector("[data-signin-close]"),
    tabs: [...dialog.querySelectorAll("[data-signin-tab]")],
    form: dialog.querySelector("[data-signin-form]"),
    nameField: dialog.querySelector("[data-signin-name-field]"),
    name: dialog.querySelector("#signin-name"),
    email: dialog.querySelector("#signin-email"),
    passwordField: dialog.querySelector("[data-signin-password-field]"),
    password: dialog.querySelector("#signin-password"),
    error: dialog.querySelector("[data-signin-error]"),
    hint: dialog.querySelector("[data-signin-hint]"),
    actions: dialog.querySelector("[data-signin-actions]"),
    actionSignIn: dialog.querySelector("[data-signin-action-signin]"),
    actionReset: dialog.querySelector("[data-signin-action-reset]"),
    status: dialog.querySelector("[data-signin-status]"),
    submit: dialog.querySelector("[data-signin-submit]"),
    magic: dialog.querySelector("[data-signin-magic]"),
    resend: dialog.querySelector("[data-signin-resend]"),
    switch: dialog.querySelector("[data-signin-mode]"),
  };
  els.close.addEventListener("click", close);
  els.form.addEventListener("submit", onSubmit);
  els.magic.addEventListener("click", onMagic);
  els.resend.addEventListener("click", onMagic);
  els.actionSignIn.addEventListener("click", () => setMode("signin"));
  els.actionReset.addEventListener("click", onResetRequest);
  els.switch.addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));
  for (const button of els.tabs) button.addEventListener("click", () => setTab(button.dataset.signinTab));
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", () => {
    stopResend();
    setError("");
    setStatus("");
  });
}

function setError(message = "", field = null) {
  if (!els?.error) return;
  els.error.textContent = message;
  els.error.hidden = !message;
  for (const input of [els.name, els.email, els.password]) input?.removeAttribute("aria-invalid");
  const target = field === "name" ? els.name : field === "email" ? els.email : field === "password" ? els.password : null;
  if (message && target) target.setAttribute("aria-invalid", "true");
}

function setStatus(message = "") {
  if (!els?.status) return;
  els.status.textContent = message;
}

function setHint(message = "") {
  if (!els?.hint) return;
  els.hint.textContent = message;
  els.hint.hidden = !message;
}

function showActions({ signIn = false, reset = false } = {}) {
  if (!els?.actions) return;
  els.actions.hidden = !(signIn || reset);
  if (els.actionSignIn) els.actionSignIn.hidden = !signIn;
  if (els.actionReset) els.actionReset.hidden = !reset;
}

function clearActions() {
  setHint("");
  showActions({});
}

function errorCode(error) {
  return String(error?.code || "");
}


function isExisting(error) {
  return errorCode(error) === "user_already_exists" || /already registered|already exists/i.test(String(error?.message || ""));
}

function isWrongPassword(error) {
  return errorCode(error) === "invalid_credentials" || /invalid login|invalid credentials/i.test(String(error?.message || ""));
}

function setMode(next) {
  mode = next === "signup" ? "signup" : "signin";
  if (els.nameField) els.nameField.hidden = mode !== "signup";
  if (els.submit) els.submit.textContent = t(mode === "signup" ? "create" : "signIn");
  if (els.switch) els.switch.textContent = t(mode === "signup" ? "haveAccount" : "newHere");
  if (els.password) els.password.autocomplete = mode === "signup" ? "new-password" : "current-password";
  setError("");
  setStatus("");
  clearActions();
}

function setTab(next) {
  tab = next === "magic" ? "magic" : "password";
  for (const button of els.tabs) {
    const on = button.dataset.signinTab === tab;
    button.setAttribute("aria-selected", on ? "true" : "false");
    button.tabIndex = on ? 0 : -1;
  }
  if (els.passwordField) els.passwordField.hidden = tab === "magic";
  if (els.submit) els.submit.hidden = tab === "magic";
  if (els.magic) els.magic.hidden = tab !== "magic";
  if (els.resend) els.resend.hidden = tab !== "magic" || !resendLeft;
  setError("");
  setStatus("");
  clearActions();
}

function setBusy(busy) {
  for (const button of [els.submit, els.magic, els.resend, els.actionReset]) {
    if (button) button.disabled = busy;
  }
}

function mailErrorKey(error) {
  const code = errorCode(error);
  const message = String(error?.message || "");
  if (code === "account_under_validation") return "errorMailSetup";
  if (code === "not_enough_credits" || code === "daily_limit_near") return "errorMailDaily";
  if (code === "rate_limited") return "errorMailBusy";
  if (code === "send_failed") return "errorMailDown";
  if (/not switched on/i.test(message)) return "errorMailSetup";
  if (/mail is used up/i.test(message)) return "errorMailDaily";
  if (/too many tries/i.test(message)) return "errorMailBusy";
  if (/mail stopped/i.test(message)) return "errorMailDown";
  return "";
}

function friendly(error) {
  const code = errorCode(error);
  const message = String(error?.message || "");
  const mailText = mailErrorText(error);
  if (lang() === "en") {
    if (mailText) return mailText;
  }
  if (mailText) return t(mailErrorKey(error) || "errorGeneric");
  if (isWrongPassword(error)) return t("errorWrongPassword");
  if (isExisting(error)) return t("errorExisting");
  if (code === "network") return t("errorNetwork");
  if (code === "rate_limit" || code === "over_email_send_rate_limit" || /rate limit|too many/i.test(message)) return t("errorRate");
  if (code === "session" || code === "session_expired") return t("errorExpired");
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) return t("errorNotConfirmed");
  return t("errorGeneric");
}

function validEmail(value) {
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(value);
}

async function onSubmit(event) {
  event.preventDefault();
  const email = String(els.email?.value || "").trim().toLowerCase();
  const password = String(els.password?.value || "");
  const name = String(els.name?.value || "").trim();
  setError("");
  setStatus("");
  clearActions();
  if (!validEmail(email)) {
    setError(t("errorEmail"), "email");
    els.email?.focus();
    return;
  }
  if (tab === "password" && password.length < 6) {
    setError(t("errorPassword"), "password");
    els.password?.focus();
    return;
  }
  setBusy(true);
  try {
    if (mode === "signup") {
      const payload = await signUp({ email, password, name });
      if (payload?.access_token) {
        saveSession(payload);
        await afterSignIn();
      } else {
        setMode("signin");
        if (els.email) els.email.value = email;
        setStatus(t("errorNotConfirmed"));
      }
    } else {
      await signInPassword({ email, password });
      if (els.password) els.password.value = "";
      await afterSignIn();
    }
  } catch (error) {
    if (isExisting(error)) {
      setError(t("errorExisting"), "email");
      showActions({ signIn: true, reset: true });
    } else if (isWrongPassword(error)) {
      setError(t("errorWrongPassword"), "password");
      setHint(t("noPasswordHint"));
      showActions({ reset: true });
    } else {
      setError(friendly(error), mailErrorKey(error) ? "email" : null);
    }
  } finally {
    setBusy(false);
  }
}

async function onResetRequest() {
  const email = String(els.email?.value || "").trim().toLowerCase();
  setError("");
  setStatus("");
  if (!validEmail(email)) {
    setError(t("errorEmail"), "email");
    els.email?.focus();
    return;
  }
  setBusy(true);
  try {
    await resetPasswordForEmail({ email });
    clearActions();
    setStatus(t("resetSent"));
  } catch (error) {
    if (mailErrorText(error)) setError(t(mailErrorKey(error) || "errorGeneric"), "email");
    else setError(friendly(error));
  } finally {
    setBusy(false);
  }
}

async function onMagic() {
  const email = String(els.email?.value || "").trim().toLowerCase();
  setError("");
  if (!validEmail(email)) {
    setError(t("errorEmail"), "email");
    els.email?.focus();
    return;
  }
  setBusy(true);
  try {
    await sendMagicLink({ email });
    setStatus(t("magicSent"));
    startResend();
  } catch (error) {
    setError(friendly(error), mailErrorKey(error) ? "email" : null);
  } finally {
    setBusy(false);
  }
}

function startResend() {
  stopResend();
  resendLeft = 30;
  if (els.resend) {
    els.resend.hidden = false;
    els.resend.disabled = true;
    els.resend.textContent = t("resendIn", { s: resendLeft });
  }
  resendTimer = setInterval(() => {
    resendLeft -= 1;
    if (resendLeft <= 0) {
      stopResend();
      if (els.resend) {
        els.resend.disabled = false;
        els.resend.textContent = t("resend");
      }
      return;
    }
    if (els.resend) els.resend.textContent = t("resendIn", { s: resendLeft });
  }, 1000);
}

function stopResend() {
  if (resendTimer) clearInterval(resendTimer);
  resendTimer = 0;
  resendLeft = 0;
}

function isRecoveryLink() {
  const raw = location.hash.replace(/^#/, "");
  return Boolean(raw) && /(^|&)type=recovery(&|$)/.test(raw);
}

async function afterSignIn() {
  await refresh();
  close();
  document.dispatchEvent(new CustomEvent("uplift:auth", { detail: { signedIn: true } }));
}

function close() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

export function openSignIn() {
  buildDialog();
  setMode("signin");
  setTab("password");
  setError("");
  setStatus("");
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  setTimeout(() => els.email?.focus(), 40);
}

/* ------------------------------------------------------------- header chip */

function chipMarkup() {
  const name = profileName || displayName(user, null);
  const face = profileAvatar
    ? `<img src="${esc(profileAvatar)}" alt="" width="32" height="32" referrerpolicy="no-referrer">`
    : esc(firstLetter(name, user?.email || ""));
  return `<div class="auth-chip">
    <button class="auth-chip__btn" type="button" data-auth-toggle aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t("signedIn", { name }))}">
      <span class="auth-chip__avatar" aria-hidden="true">${face}</span>
      <span class="auth-chip__name">${esc(name)}</span>
    </button>
    <div class="auth-menu" role="menu" data-auth-menu hidden>
      <a role="menuitem" href="/account">${esc(t("account"))}</a>
      <a role="menuitem" href="/account#published">${esc(t("mySites"))}</a>
      <button role="menuitem" type="button" data-auth-signout>${esc(t("signOut"))}</button>
    </div>
  </div>`;
}

function renderSlots() {
  for (const slot of document.querySelectorAll("[data-auth-slot]")) {
    if (user) {
      slot.innerHTML = chipMarkup();
      const toggle = slot.querySelector("[data-auth-toggle]");
      const menu = slot.querySelector("[data-auth-menu]");
      toggle?.addEventListener("click", () => {
        const open = menu.hidden;
        menu.hidden = !open;
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      slot.querySelector("[data-auth-signout]")?.addEventListener("click", onSignOut);
    } else {
      slot.innerHTML = `<button class="auth-signin" type="button" data-signin>${esc(t("signIn"))}</button>`;
      slot.querySelector("[data-signin]")?.addEventListener("click", openSignIn);
    }
  }
  for (const button of document.querySelectorAll("[data-signin]")) {
    if (button.closest("[data-auth-slot]")) continue;
    button.hidden = Boolean(user);
    if (!button.dataset.signinBound) {
      button.dataset.signinBound = "1";
      button.addEventListener("click", openSignIn);
    }
  }
}

async function onSignOut() {
  await signOut();
  user = null;
  profileName = "";
  profileAvatar = "";
  renderSlots();
  document.dispatchEvent(new CustomEvent("uplift:auth", { detail: { signedIn: false } }));
}

export async function refresh() {
  try {
    const session = await getSession();
    if (!session) {
      user = null;
      profileName = "";
      renderSlots();
      return null;
    }
    user = await currentUser(session);
    if (!user) {
      user = null;
      renderSlots();
      return null;
    }
    profileName = displayName(user, null);
    profileAvatar = "";
    try {
      const [row] = await accountRequest("/upl_profiles?select=name,avatar_url&limit=1");
      if (row) {
        profileName = displayName(user, row);
        profileAvatar = avatarSrc(row);
      }
    } catch {
      // The chip still shows the first letter.
    }
    renderSlots();
    return user;
  } catch {
    user = null;
    renderSlots();
    return null;
  }
}

export function initSignIn() {
  if (isRecoveryLink()) {
    location.replace(`/reset${location.hash}`);
    return;
  }
  buildDialog();
  captureHashSession();
  renderSlots();
  document.addEventListener("uplift:avatar", (event) => {
    profileAvatar = String(event.detail?.url || "");
    renderSlots();
  });
  void refresh();
  document.addEventListener("click", (event) => {
    for (const chip of document.querySelectorAll(".auth-chip")) {
      if (chip.contains(event.target)) continue;
      const menu = chip.querySelector("[data-auth-menu]");
      const toggle = chip.querySelector("[data-auth-toggle]");
      if (menu && !menu.hidden) {
        menu.hidden = true;
        toggle?.setAttribute("aria-expanded", "false");
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const menu of document.querySelectorAll("[data-auth-menu]")) menu.hidden = true;
  });
  document.addEventListener("uplift:restore", () => void refresh());
  document.addEventListener("uplift:lang", () => {
    if (!dialog) return;
    const open = dialog.open;
    dialog.remove();
    dialog = null;
    els = null;
    buildDialog();
    renderSlots();
    if (open) openSignIn();
  });
}

initSignIn();
