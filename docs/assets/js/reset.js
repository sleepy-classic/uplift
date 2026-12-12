// Uplift — set a password. The recovery link signs the person in, then this
// page saves the new password with updateUser. Email and password sign-in
// works afterwards, also for an account that started with Google.
import {
  captureHashSession,
  readSession,
  resetPasswordForEmail,
  signOut,
  updatePassword,
} from "./auth.js?v=1.41.2";
import { initAura, initTheme } from "./ui.js?v=1.41.2";

const COPY = {
  en: {
    skip: "Skip to content",
    account: "Account",
    eyebrow: "Your account",
    title: "Set a password.",
    lede: "Choose a password for your account. This also works when you made the account with Google or a magic link.",
    formTitle: "New password",
    password: "New password",
    confirm: "Repeat the password",
    save: "Save password",
    invalidLink: "That link is not valid. Ask for a new one.",
    short: "The password needs at least 6 characters.",
    mismatch: "The two passwords are not the same.",
    failed: "That did not work. Try again.",
    requestNote: "Open the link from your email first. If the link expired, ask for a new one.",
    email: "Email",
    send: "Email me a new link",
    sent: "Check your email. The link is on its way.",
    successTitle: "Password saved.",
    successNote: "Sign in with your email and the new password.",
    go: "Go to sign in",
    back: "Back to the account",
  },
  de: {
    skip: "Zum Inhalt springen",
    account: "Konto",
    eyebrow: "Ihr Konto",
    title: "Passwort setzen.",
    lede: "Wählen Sie ein Passwort für Ihr Konto. Das geht auch, wenn Sie das Konto mit Google oder einem magischen Link angelegt haben.",
    formTitle: "Neues Passwort",
    password: "Neues Passwort",
    confirm: "Passwort wiederholen",
    save: "Passwort speichern",
    invalidLink: "Dieser Link ist nicht gültig. Fordern Sie einen neuen an.",
    short: "Das Passwort braucht mindestens 6 Zeichen.",
    mismatch: "Die beiden Passwörter sind nicht gleich.",
    failed: "Das hat nicht geklappt. Versuchen Sie es erneut.",
    requestNote: "Öffnen Sie zuerst den Link aus Ihrer E-Mail. Wenn der Link abgelaufen ist, fordern Sie einen neuen an.",
    email: "E-Mail",
    send: "Neuen Link per E-Mail schicken",
    sent: "Prüfen Sie Ihre E-Mail. Der Link ist unterwegs.",
    successTitle: "Passwort gespeichert.",
    successNote: "Melden Sie sich mit Ihrer E-Mail und dem neuen Passwort an.",
    go: "Zur Anmeldung",
    back: "Zurück zum Konto",
  },
};

const code = String(document.documentElement.lang || "en").slice(0, 2);
const t = COPY[code] || COPY.en;

const el = {
  form: document.querySelector("[data-reset-form]"),
  password: document.querySelector("#reset-password"),
  confirm: document.querySelector("#reset-confirm"),
  error: document.querySelector("[data-reset-error]"),
  status: document.querySelector("[data-reset-status]"),
  submit: document.querySelector("[data-reset-submit]"),
  request: document.querySelector("[data-reset-request]"),
  email: document.querySelector("#reset-email"),
  requestError: document.querySelector("[data-reset-request-error]"),
  requestStatus: document.querySelector("[data-reset-request-status]"),
  send: document.querySelector("[data-reset-send]"),
  success: document.querySelector("[data-reset-success]"),
  card: document.querySelector(".reset-card"),
};

function setText(selector, value) {
  const node = document.querySelector(selector);
  if (node) node.textContent = value;
}

function setError(node, message = "") {
  if (!node) return;
  node.textContent = message;
  node.hidden = !message;
}

function setStatus(node, message = "") {
  if (node) node.textContent = message;
}

function applyCopy() {
  if (code !== "de") return;
  setText("[data-reset-skip]", t.skip);
  setText("[data-reset-account]", t.account);
  setText("[data-reset-eyebrow]", t.eyebrow);
  setText("[data-reset-title]", t.title);
  setText("[data-reset-lede]", t.lede);
  setText("[data-reset-form-title]", t.formTitle);
  setText("[data-reset-password-label]", t.password);
  setText("[data-reset-confirm-label]", t.confirm);
  setText("[data-reset-save]", t.save);
  setText("[data-reset-request-note]", t.requestNote);
  setText("[data-reset-email-label]", t.email);
  setText("[data-reset-send-label]", t.send);
  setText("[data-reset-success-title]", t.successTitle);
  setText("[data-reset-success-note]", t.successNote);
  setText("[data-reset-go]", t.go);
  setText("[data-reset-back]", t.back);
}

function showForm() {
  setText("[data-reset-form-title]", t.formTitle);
  if (el.request) el.request.hidden = true;
  if (el.form) el.form.hidden = false;
}

function showRequest(message = "") {
  setText("[data-reset-form-title]", "");
  if (el.form) el.form.hidden = true;
  if (el.request) el.request.hidden = false;
  if (message) setError(el.requestError, message);
}

function showSuccess() {
  setText("[data-reset-form-title]", "");
  if (el.form) el.form.hidden = true;
  if (el.request) el.request.hidden = true;
  if (el.success) el.success.hidden = false;
}

async function onSave(event) {
  event.preventDefault();
  const password = String(el.password?.value || "");
  const confirm = String(el.confirm?.value || "");
  setError(el.error, "");
  setStatus(el.status, "");
  if (password.length < 6) {
    setError(el.error, t.short);
    el.password?.focus();
    return;
  }
  if (password !== confirm) {
    setError(el.error, t.mismatch);
    el.confirm?.focus();
    return;
  }
  if (el.submit) el.submit.disabled = true;
  try {
    await updatePassword({ password });
    await signOut();
    showSuccess();
  } catch (error) {
    if (String(error?.code || "") === "no_session" || error?.status === 401) {
      showRequest(t.invalidLink);
    } else {
      setError(el.error, t.failed);
    }
  } finally {
    if (el.submit) el.submit.disabled = false;
  }
}

async function onSend(event) {
  event.preventDefault();
  const email = String(el.email?.value || "").trim().toLowerCase();
  setError(el.requestError, "");
  setStatus(el.requestStatus, "");
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
    setError(el.requestError, t.email);
    el.email?.focus();
    return;
  }
  if (el.send) el.send.disabled = true;
  try {
    await resetPasswordForEmail({ email });
    setStatus(el.requestStatus, t.sent);
  } catch {
    setError(el.requestError, t.failed);
  } finally {
    if (el.send) el.send.disabled = false;
  }
}

const rawHash = location.hash.replace(/^#/, "");
const hashParams = new URLSearchParams(rawHash);
const linkError = hashParams.get("error_description") || hashParams.get("error") || "";
const recovery = hashParams.get("type") === "recovery";
const hadToken = Boolean(hashParams.get("access_token"));
const session = hadToken ? captureHashSession() : readSession();

applyCopy();
initAura();
initTheme();
el.form?.addEventListener("submit", onSave);
el.request?.addEventListener("submit", onSend);

if (session || (recovery && hadToken)) {
  showForm();
} else {
  showRequest(linkError ? t.invalidLink : "");
}
