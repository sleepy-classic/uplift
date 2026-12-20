// Uplift — account. Optional accounts only save work; the audit stays open.
// Every read and write runs through the verified Supabase session. The screen
// never supplies a user id.
import { VERSION } from "./config.js?v=1.50.0";
import { paintFirst } from "./paint.js?v=1.50.0";
import {
  accountRequest,
  accountRpc,
  authSettings,
  avatarSrc,
  captureHashSession,
  clearSession,
  currentUser,
  displayName,
  firstLetter,
  getSession,
  initials,
  mailErrorText,
  resetPasswordForEmail,
  saveSession,
  sendMagicLink,
  signInGithub,
  signInPassword,
  signOut,
  signUp,
} from "./auth.js?v=1.50.0";
import { initPageView, recordEvent } from "./stats.js?v=1.50.0";
import { initInstall } from "./install.js?v=1.50.0";
import { initSettings } from "./settings.js?v=1.50.0";
import { initLanguage, setLang } from "./i18n.js?v=1.50.0";
import { canUse, normalizePlan, planFor, usageLine } from "./plans.js?v=1.0.0";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config.js?v=1.50.0";
import {
  formatDate,
  initAura,
  initGlassLit,
  initTheme,
  yieldBudget,
} from "./ui.js?v=1.50.0";

const els = {
  signedOut: document.querySelector("[data-signed-out]"),
  signedIn: document.querySelector("[data-signed-in]"),
  authForm: document.querySelector("[data-auth-form]"),
  authMode: [...document.querySelectorAll("[data-auth-mode]")],
  nameField: document.querySelector("[data-name-field]"),
  name: document.querySelector("#account-name"),
  email: document.querySelector("#account-email"),
  password: document.querySelector("#account-password"),
  passwordHint: document.querySelector("[data-password-hint]"),
  authSubmit: document.querySelector("[data-auth-submit]"),
  authSubmitLabel: document.querySelector("[data-auth-submit-label]"),
  authError: document.querySelector("[data-auth-error]"),
  authHint: document.querySelector("[data-auth-hint]"),
  authActions: document.querySelector("[data-auth-actions]"),
  authActionSignIn: document.querySelector("[data-auth-action-signin]"),
  authActionReset: document.querySelector("[data-auth-action-reset]"),
  authStatus: document.querySelector("[data-auth-status]"),
  magic: document.querySelector("[data-magic]"),
  github: document.querySelector("[data-github]"),
  profileName: document.querySelector("[data-profile-name]"),
  profileEmail: document.querySelector("[data-profile-email]"),
  avatar: document.querySelector("[data-avatar]"),
  avatarImage: document.querySelector("[data-avatar-image]"),
  avatarInitials: document.querySelector("[data-avatar-initials]"),
  avatarPick: document.querySelector("[data-avatar-pick]"),
  avatarFile: document.querySelector("[data-avatar-file]"),
  avatarStatus: document.querySelector("[data-avatar-status]"),
  signOut: document.querySelector("[data-signout]"),
  accountStatus: document.querySelector("[data-account-status]"),
  planCard: document.querySelector("[data-plan-card]"),
  planName: document.querySelector("[data-plan-name]"),
  planLine: document.querySelector("[data-plan-line]"),
  planLink: document.querySelector("[data-plan-link]"),
  freeCard: document.querySelector("[data-free-card]"),
  freeLine: document.querySelector("[data-free-line]"),
  freeNote: document.querySelector("[data-free-note]"),
  linkedDot: document.querySelector("[data-linked-dot]"),
  discordUnlinked: document.querySelector("[data-discord-unlinked]"),
  discordCode: document.querySelector("[data-discord-code]"),
  discordCodeValue: document.querySelector("[data-discord-code-value]"),
  discordCountdown: document.querySelector("[data-discord-countdown]"),
  discordConnect: document.querySelector("[data-discord-connect]"),
  discordNew: document.querySelector("[data-discord-new]"),
  discordCopy: document.querySelector("[data-discord-copy]"),
  discordLinked: document.querySelector("[data-discord-linked]"),
  discordName: document.querySelector("[data-discord-name]"),
  discordDate: document.querySelector("[data-discord-date]"),
  discordAvatar: document.querySelector("[data-discord-avatar]"),
  discordAvatarImage: document.querySelector("[data-discord-avatar-image]"),
  discordInitials: document.querySelector("[data-discord-initials]"),
  discordDisconnect: document.querySelector("[data-discord-disconnect]"),
  discordStatus: document.querySelector("[data-discord-status]"),
  tabs: [...document.querySelectorAll("[data-account-tab]")],
  panels: [...document.querySelectorAll("[data-account-panel]")],
  countSites: document.querySelector("[data-count-sites]"),
  countUpgrades: document.querySelector("[data-count-upgrades]"),
  countDownloads: document.querySelector("[data-count-downloads]"),
  sites: document.querySelector("[data-sites]"),
  sitesEmpty: document.querySelector("[data-sites-empty]"),
  buildList: document.querySelector("[data-build-list]"),
  buildsEmpty: document.querySelector("[data-builds-empty]"),
  buildCount: document.querySelector("[data-build-count]"),
  buildsStatus: document.querySelector("[data-builds-status]"),
  publishedList: document.querySelector("[data-published-list]"),
  publishedEmpty: document.querySelector("[data-published-empty]"),
  publishedStatus: document.querySelector("[data-published-status]"),
  publishedCount: document.querySelector("[data-published-count]"),
  upgrades: document.querySelector("[data-upgrades]"),
  upgradesEmpty: document.querySelector("[data-upgrades-empty]"),
  downloads: document.querySelector("[data-downloads]"),
  downloadsEmpty: document.querySelector("[data-downloads-empty]"),
  referralCode: document.querySelector("[data-referral-code]"),
  referralCount: document.querySelector("[data-referral-count]"),
  referralCountLabel: document.querySelector("[data-referral-count-label]"),
  referralLink: document.querySelector("[data-referral-link]"),
  referralCopyStatus: document.querySelector("[data-referral-copy-status]"),
  referralLinkStatus: document.querySelector("[data-referral-link-status]"),
  profileForm: document.querySelector("[data-profile-form]"),
  settingsName: document.querySelector("#settings-name"),
  settingsLanguage: document.querySelector("#settings-language"),
  settingsTheme: document.querySelector("#settings-theme"),
  profileStatus: document.querySelector("[data-profile-status]"),
  notices: [...document.querySelectorAll("[data-notice]")],
  noticesStatus: document.querySelector("[data-notices-status]"),
  exportData: document.querySelector("[data-export]"),
  deleteAccount: document.querySelector("[data-delete-account]"),
  version: [...document.querySelectorAll("[data-version]")],
};

const state = {
  mode: "signin",
  user: null,
  profile: null,
  planUsage: null,
  sites: [],
  builds: [],
  published: [],
  freeSite: null,
  upgrades: [],
  downloads: [],
  referrals: [],
  discord: {
    linked: false,
    name: "",
    avatar: "",
    createdAt: "",
    code: "",
    expiresAt: "",
    lockedUntil: "",
    timer: 0,
  },
  tab: "sites",
  github: false,
  loading: 0,
};

els.version.forEach((node) => {
  node.textContent = VERSION;
});

/* ------------------------------------------------------- password reveal */

const REVEAL_COPY = {
  en: ["Show password", "Hide password"],
  de: ["Passwort zeigen", "Passwort verbergen"],
  es: ["Mostrar contraseña", "Ocultar contraseña"],
  fr: ["Afficher le mot de passe", "Masquer le mot de passe"],
  tr: ["Parolayı göster", "Parolayı gizle"],
};

function initPasswordReveal() {
  const input = document.querySelector("#account-password");
  if (!input) return;
  let wrap = input.closest(".password-wrap");
  if (wrap?.querySelector(".password-toggle")) return;
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "password-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "password-toggle";
  button.setAttribute("aria-pressed", "false");
  button.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

  const label = () => {
    const lang = String(document.documentElement.lang || "en").slice(0, 2);
    const pair = REVEAL_COPY[lang] || REVEAL_COPY.en;
    return pair[input.type === "password" ? 0 : 1];
  };
  const sync = () => {
    button.setAttribute("aria-pressed", input.type === "text" ? "true" : "false");
    button.setAttribute("aria-label", label());
    button.title = label();
  };

  button.addEventListener("click", () => {
    input.type = input.type === "password" ? "text" : "password";
    sync();
    input.focus({ preventScroll: true });
  });

  wrap.appendChild(button);
  sync();
  document.addEventListener("uplift:lang", sync);
}

function initForgot() {
  const forgot = document.querySelector("[data-forgot]");
  const reset = document.querySelector("[data-auth-action-reset]");
  if (!forgot || !reset) return;
  forgot.addEventListener("click", () => reset.click());
}

initPasswordReveal();
initForgot();
initLanguage();
void initSettings();
initTheme();
initAura();
initGlassLit();
initInstall();
initPageView();
captureReferral();
bindAuth();
bindTabs();
bindAccount();
void loadAccount();
document.addEventListener("uplift:leave", () => {
  if (state.discord.timer) clearInterval(state.discord.timer);
  state.discord.timer = 0;
});
document.addEventListener("uplift:restore", async () => {
  if (state.discord.linked || state.discord.code) { renderDiscordTimer(); startDiscordTimer(); }
  const session = await getSession().catch(() => null);
  if ((session?.user?.id || "") !== (state.user?.id || "")) return void loadAccount();
  if (state.user) { renderProfile(); showSignedIn(); }
});
void prepareGithub();
void populateDeletedState();

/* --------------------------------------------------------------- startup */

function captureReferral() {
  try {
    const ref = String(new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
    if (/^UP-[A-Z0-9]{5}$/.test(ref)) localStorage.setItem("uplift:ref", ref);
  } catch {
    /* private mode */
  }
}

function storedReferral() {
  try {
    const ref = String(localStorage.getItem("uplift:ref") || "").toUpperCase();
    return /^UP-[A-Z0-9]{5}$/.test(ref) ? ref : "";
  } catch {
    return "";
  }
}

async function populateDeletedState() {
  if (new URLSearchParams(location.search).get("deleted") !== "1") return;
  setAuthStatus("Your account is deleted. The checker still works without one.");
  try {
    history.replaceState(null, "", "/account");
  } catch {
    /* file URLs */
  }
}

async function prepareGithub() {
  const settings = await authSettings();
  state.github = Boolean(settings?.github);
  if (state.github && els.github) {
    els.github.hidden = false;
    els.github.addEventListener("click", () => signInGithub());
  }
}

/* ---------------------------------------------------------------- loading */

async function loadAccount() {
  const id = ++state.loading;
  setAuthError("");
  try {
    let session = captureHashSession();
    if (!session) session = await getSession();
    if (!session) {
      showSignedOut();
      return;
    }

    const user = await currentUser(session);
    if (!user?.id) {
      showSignedOut("We could not check your session. Sign in again.");
      return;
    }

    const profile = await loadProfile(user);
    if (id !== state.loading) return;

    const [sites, upgrades, downloads, referrals, planUsage] = await Promise.all([
      accountRequest("/upl_saved_sites?select=id,host,title,score,history,plan,updated_at&order=updated_at.desc&limit=10"),
      accountRequest("/upl_upgrades?select=id,host,style,score_before,score_after,html,plan,created_at&order=created_at.desc&limit=50"),
      accountRequest("/upl_downloads?select=id,host,style,html,plan,created_at&order=created_at.desc&limit=50"),
      accountRequest("/upl_referrals?select=id,created_at&order=created_at.desc&limit=1000"),
      accountRpc("upl_plan_usage", {}).catch(() => null),
    ]);
    if (id !== state.loading) return;

    state.user = user;
    state.profile = profile;
    state.planUsage = planUsage?.ok ? planUsage : null;
    state.sites = Array.isArray(sites) ? sites : [];
    state.upgrades = Array.isArray(upgrades) ? upgrades : [];
    state.downloads = Array.isArray(downloads) ? downloads : [];
    state.referrals = Array.isArray(referrals) ? referrals : [];

    await renderAccount();
    showSignedIn();
    void loadBuilds();
    void loadPublished();
    void loadDiscord();
  } catch (error) {
    if (id !== state.loading) return;
    if (error?.status === 401) {
      clearSession();
      showSignedOut("Your session ended. Sign in again.");
      return;
    }
    if (state.user) {
      showSignedIn();
      setAccountStatus(error?.message || "We could not load your saved work.");
    } else {
      showSignedOut(error?.message || "We could not load your account.");
    }
  }
}

async function loadProfile(user) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const rows = await accountRequest("/upl_profiles?select=*&limit=1");
    if (Array.isArray(rows) && rows[0]) return rows[0];
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 450));
  }
  throw new Error("Your profile is still being created. Reload in a moment.");
}

function showSignedOut(message = "") {
  state.user = null;
  state.profile = null;
  if (els.signedOut) els.signedOut.hidden = false;
  if (els.signedIn) els.signedIn.hidden = true;
  if (els.authError) {
    els.authError.hidden = true;
    els.authError.textContent = "";
  }
  if (message) setAuthStatus(message);
  document.title = "Your account — Uplift";
}

function showSignedIn() {
  if (els.signedOut) els.signedOut.hidden = true;
  if (els.signedIn) els.signedIn.hidden = false;
  document.title = "Your account — Uplift";
}

/* ------------------------------------------------------------------- auth */

function bindAuth() {
  els.authMode.forEach((button) => {
    button.addEventListener("click", () => setMode(button.getAttribute("data-auth-mode")));
  });
  if (els.authForm) els.authForm.addEventListener("submit", onAuthSubmit);
  if (els.magic) els.magic.addEventListener("click", onMagicLink);
  if (els.authActionSignIn) els.authActionSignIn.addEventListener("click", () => setMode("signin"));
  if (els.authActionReset) els.authActionReset.addEventListener("click", onResetPassword);
  if (els.signOut) els.signOut.addEventListener("click", onSignOut);
}

const AUTH_COPY = {
  en: {
    errorEmail: "Add a real email address, like you@your-shop.de, then try again.",
    errorPassword: "The password needs at least 6 characters. Add more, then try again.",
    errorMagicEmail: "Add your email first, then ask for the link.",
    errorExisting: "This email already has an account. Sign in or set a password.",
    errorWrongPassword: "Wrong password. Try again or use Set a password.",
    errorNotConfirmed: "Check your email to confirm the address, then sign in.",
    magicSent: "The link is on its way. Open it on this device to sign in.",
    noPasswordHint: "No password yet? Set one.",
    resetSent: "Check your email for the link to set a password.",
    resetFailed: "The email could not be sent. Try again.",
    errorRate: "Too many tries just now. Wait a minute and try again.",
    errorExpired: "Your session has ended. Sign in again.",
    errorNetwork: "This device cannot reach the account service. Check your connection and try again.",
    errorGeneric: "That did not work. Check the details and try again.",
    errorMailDaily: "Today's mail is used up. Try again tomorrow, or write to signtouplift@gmail.com.",
    errorMailBusy: "Too many tries just now. Wait a minute, then ask for a new code.",
    errorMailDown: "Mail stopped on our side. Try again later, or write to signtouplift@gmail.com.",
    errorMailSetup: "Mail is not switched on yet. Write to signtouplift@gmail.com and I will send your code.",
  },
  de: {
    errorEmail: "Geben Sie eine echte E-Mail-Adresse an, zum Beispiel sie@ihr-laden.de, und versuchen Sie es erneut.",
    errorPassword: "Das Passwort braucht mindestens 6 Zeichen. Ergänzen Sie es und versuchen Sie es erneut.",
    errorMagicEmail: "Geben Sie zuerst Ihre E-Mail an und fordern Sie dann den Link an.",
    errorExisting: "Diese E-Mail hat schon ein Konto. Melden Sie sich an oder setzen Sie ein Passwort.",
    errorWrongPassword: "Falsches Passwort. Versuchen Sie es erneut oder setzen Sie ein Passwort.",
    errorNotConfirmed: "Bestätigen Sie die E-Mail, dann melden Sie sich an.",
    magicSent: "Der Link ist unterwegs. Öffnen Sie ihn auf diesem Gerät, um sich anzumelden.",
    noPasswordHint: "Noch kein Passwort? Setzen Sie eins.",
    resetSent: "Prüfen Sie Ihre E-Mail. Der Link zum Setzen des Passworts ist unterwegs.",
    resetFailed: "Die E-Mail konnte nicht gesendet werden. Versuchen Sie es erneut.",
    errorRate: "Zu viele Versuche. Warten Sie eine Minute und versuchen Sie es erneut.",
    errorExpired: "Ihre Sitzung ist abgelaufen. Melden Sie sich erneut an.",
    errorNetwork: "Dieses Gerät erreicht den Kontodienst nicht. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
    errorGeneric: "Das hat nicht geklappt. Prüfen Sie die Angaben und versuchen Sie es erneut.",
    errorMailDaily: "Das heutige E-Mail-Kontingent ist aufgebraucht. Versuchen Sie es morgen erneut oder schreiben Sie an signtouplift@gmail.com.",
    errorMailBusy: "Zu viele Versuche. Warten Sie eine Minute und fordern Sie dann einen neuen Code an.",
    errorMailDown: "Der E-Mail-Versand wurde auf unserer Seite gestoppt. Versuchen Sie es später erneut oder schreiben Sie an signtouplift@gmail.com.",
    errorMailSetup: "Der E-Mail-Versand ist noch nicht eingeschaltet. Schreiben Sie an signtouplift@gmail.com, dann sende ich Ihnen den Code.",
  },
  es: {
    errorEmail: "Añade un correo real, como tu@tu-tienda.es, e inténtalo otra vez.",
    errorPassword: "La contraseña necesita al menos 6 caracteres. Añade más e inténtalo otra vez.",
    errorMagicEmail: "Añade tu correo primero y luego pide el enlace.",
    errorExisting: "Este correo ya tiene una cuenta. Inicia sesión o crea una contraseña.",
    errorWrongPassword: "Contraseña incorrecta. Inténtalo otra vez o usa Crear una contraseña.",
    errorNotConfirmed: "Revisa tu correo para confirmar la dirección y luego inicia sesión.",
    magicSent: "El enlace va de camino. Ábrelo en este dispositivo para iniciar sesión.",
    noPasswordHint: "¿Aún no tienes contraseña? Crea una.",
    resetSent: "Revisa tu correo. El enlace para crear la contraseña va de camino.",
    resetFailed: "No se pudo enviar el correo. Inténtalo otra vez.",
    errorRate: "Demasiados intentos ahora mismo. Espera un minuto e inténtalo otra vez.",
    errorExpired: "Tu sesión ha terminado. Inicia sesión de nuevo.",
    errorNetwork: "Este dispositivo no puede conectar con el servicio de cuentas. Comprueba la conexión e inténtalo otra vez.",
    errorGeneric: "No ha funcionado. Revisa los datos e inténtalo otra vez.",
    errorMailDaily: "El correo de hoy se ha agotado. Inténtalo mañana o escribe a signtouplift@gmail.com.",
    errorMailBusy: "Demasiados intentos ahora mismo. Espera un minuto y pide un código nuevo.",
    errorMailDown: "El envío de correo se detuvo por nuestra parte. Inténtalo más tarde o escribe a signtouplift@gmail.com.",
    errorMailSetup: "El envío de correo aún no está activado. Escribe a signtouplift@gmail.com y te enviaré el código.",
  },
  fr: {
    errorEmail: "Ajoutez une vraie adresse e-mail, comme vous@votre-boutique.fr, puis réessayez.",
    errorPassword: "Le mot de passe doit contenir au moins 6 caractères. Ajoutez-en, puis réessayez.",
    errorMagicEmail: "Ajoutez d’abord votre e-mail, puis demandez le lien.",
    errorExisting: "Cet e-mail a déjà un compte. Connectez-vous ou créez un mot de passe.",
    errorWrongPassword: "Mot de passe incorrect. Réessayez ou utilisez Créer un mot de passe.",
    errorNotConfirmed: "Vérifiez votre e-mail pour confirmer l’adresse, puis connectez-vous.",
    magicSent: "Le lien est en route. Ouvrez-le sur cet appareil pour vous connecter.",
    noPasswordHint: "Pas encore de mot de passe ? Créez-en un.",
    resetSent: "Vérifiez votre e-mail. Le lien pour créer le mot de passe est en route.",
    resetFailed: "L’e-mail n’a pas pu être envoyé. Réessayez.",
    errorRate: "Trop d’essais en ce moment. Attendez une minute et réessayez.",
    errorExpired: "Votre session est terminée. Connectez-vous de nouveau.",
    errorNetwork: "Cet appareil ne peut pas joindre le service de compte. Vérifiez la connexion et réessayez.",
    errorGeneric: "Cela n’a pas fonctionné. Vérifiez les informations et réessayez.",
    errorMailDaily: "Le courrier du jour est épuisé. Réessayez demain ou écrivez à signtouplift@gmail.com.",
    errorMailBusy: "Trop d’essais en ce moment. Attendez une minute, puis demandez un nouveau code.",
    errorMailDown: "L’envoi d’e-mails s’est arrêté de notre côté. Réessayez plus tard ou écrivez à signtouplift@gmail.com.",
    errorMailSetup: "L’envoi d’e-mails n’est pas encore activé. Écrivez à signtouplift@gmail.com et je vous enverrai le code.",
  },
  tr: {
    errorEmail: "Gerçek bir e-posta ekleyin, örneğin siz@dukkaniniz.com, sonra tekrar deneyin.",
    errorPassword: "Parola en az 6 karakter olmalı. Biraz daha ekleyip tekrar deneyin.",
    errorMagicEmail: "Önce e-postanızı ekleyip sonra bağlantıyı isteyin.",
    errorExisting: "Bu e-postanın zaten bir hesabı var. Giriş yapın veya parola oluşturun.",
    errorWrongPassword: "Parola yanlış. Tekrar deneyin veya Parola oluştur düğmesini kullanın.",
    errorNotConfirmed: "Adresi onaylamak için e-postanızı kontrol edip giriş yapın.",
    magicSent: "Bağlantı yolda. Giriş yapmak için bu cihazda açın.",
    noPasswordHint: "Henüz parolanız yok mu? Bir tane oluşturun.",
    resetSent: "E-postanızı kontrol edin. Parola oluşturma bağlantısı yolda.",
    resetFailed: "E-posta gönderilemedi. Tekrar deneyin.",
    errorRate: "Şu anda çok fazla deneme yapıldı. Bir dakika bekleyip tekrar deneyin.",
    errorExpired: "Oturumunuz bitti. Yeniden giriş yapın.",
    errorNetwork: "Bu cihaz hesap hizmetine ulaşamıyor. Bağlantınızı kontrol edip tekrar deneyin.",
    errorGeneric: "Bu işe yaramadı. Bilgileri kontrol edip tekrar deneyin.",
    errorMailDaily: "Bugünün posta hakkı bitti. Yarın tekrar deneyin veya signtouplift@gmail.com adresine yazın.",
    errorMailBusy: "Şu anda çok fazla deneme yapıldı. Bir dakika bekleyip yeni bir kod isteyin.",
    errorMailDown: "Posta gönderimi bizim tarafımızda durdu. Daha sonra tekrar deneyin veya signtouplift@gmail.com adresine yazın.",
    errorMailSetup: "Posta gönderimi henüz açık değil. signtouplift@gmail.com adresine yazın, kodunuzu göndereyim.",
  },
};

function authCopy(key) {
  const code = String(document.documentElement.lang || "en").slice(0, 2);
  return (AUTH_COPY[code] || AUTH_COPY.en)[key] || AUTH_COPY.en[key];
}

function setAuthHint(message = "") {
  if (!els.authHint) return;
  els.authHint.textContent = message;
  els.authHint.hidden = !message;
}

function showAuthActions({ signIn = false, reset = false } = {}) {
  if (!els.authActions) return;
  els.authActions.hidden = !(signIn || reset);
  if (els.authActionSignIn) els.authActionSignIn.hidden = !signIn;
  if (els.authActionReset) els.authActionReset.hidden = !reset;
}

function clearAuthActions() {
  setAuthHint("");
  showAuthActions({});
}

function setMode(mode) {
  state.mode = mode === "signup" ? "signup" : "signin";
  els.authMode.forEach((button) => {
    const on = button.getAttribute("data-auth-mode") === state.mode;
    button.setAttribute("aria-selected", on ? "true" : "false");
    button.tabIndex = on ? 0 : -1;
  });
  if (els.nameField) els.nameField.hidden = state.mode !== "signup";
  if (els.passwordHint) els.passwordHint.hidden = state.mode !== "signup";
  if (els.authSubmitLabel) {
    els.authSubmitLabel.textContent = state.mode === "signup" ? "Create account" : "Sign in";
  }
  if (els.authForm) {
    els.authForm.setAttribute("aria-labelledby", state.mode === "signup" ? "tab-signup" : "tab-signin");
  }
  if (els.password) {
    els.password.autocomplete = state.mode === "signup" ? "new-password" : "current-password";
  }
  setAuthError("");
  setAuthStatus("");
  clearAuthActions();
}

function setAuthStatus(message = "") {
  if (!els.authStatus) return;
  els.authStatus.textContent = message;
}

function setAuthError(message = "", field = null) {
  for (const input of [els.name, els.email, els.password]) input?.removeAttribute("aria-invalid");
  const target = field === "name" ? els.name : field === "email" ? els.email : field === "password" ? els.password : null;
  if (message && target) target.setAttribute("aria-invalid", "true");
  if (!els.authError) return;
  els.authError.textContent = message;
  els.authError.hidden = !message;
}

function setAuthBusy(busy) {
  [els.authSubmit, els.magic, els.github, els.authActionReset].forEach((button) => {
    if (button) button.disabled = busy;
  });
}

function authErrorCode(error) {
  return String(error?.code || "");
}


function isExistingAuth(error) {
  return authErrorCode(error) === "user_already_exists" || /already registered|already exists/i.test(String(error?.message || ""));
}

function isWrongPassword(error) {
  return authErrorCode(error) === "invalid_credentials" || /invalid login|invalid credentials/i.test(String(error?.message || ""));
}

function authMailErrorKey(error) {
  const code = authErrorCode(error);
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

function friendlyAuthError(error) {
  const code = authErrorCode(error);
  const message = String(error?.message || "");
  const mailText = mailErrorText(error);
  if (String(document.documentElement.lang || "en").slice(0, 2) === "en") {
    if (mailText) return mailText;
  }
  if (isWrongPassword(error)) return authCopy("errorWrongPassword");
  if (isExistingAuth(error)) return authCopy("errorExisting");
  if (code === "network") return authCopy("errorNetwork");
  if (code === "rate_limit" || code === "over_email_send_rate_limit" || /rate limit|too many/i.test(message)) return authCopy("errorRate");
  if (code === "session" || code === "session_expired") return authCopy("errorExpired");
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) return authCopy("errorNotConfirmed");
  if (mailText) return authCopy(authMailErrorKey(error) || "errorGeneric");
  return authCopy("errorGeneric");
}

async function onResetPassword() {
  if (!els.email) return;
  const email = String(els.email.value || "").trim().toLowerCase();
  setAuthError("");
  setAuthStatus("");
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
    setAuthError(authCopy("errorEmail"), "email");
    els.email.focus();
    return;
  }
  setAuthBusy(true);
  try {
    await resetPasswordForEmail({ email });
    clearAuthActions();
    setAuthStatus(authCopy("resetSent"));
  } catch (error) {
    if (mailErrorText(error)) setAuthError(authCopy(authMailErrorKey(error) || "errorGeneric"), "email");
    else setAuthError(friendlyAuthError(error));
  } finally {
    setAuthBusy(false);
  }
}

async function onAuthSubmit(event) {
  event.preventDefault();
  if (!els.email || !els.password) return;
  const email = String(els.email.value || "").trim().toLowerCase();
  const password = String(els.password.value || "");
  const name = String(els.name?.value || "").trim();
  setAuthError("");
  setAuthStatus("");
  clearAuthActions();

  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
    setAuthError(authCopy("errorEmail"), "email");
    els.email.focus();
    return;
  }
  if (password.length < 6) {
    setAuthError(authCopy("errorPassword"), "password");
    els.password.focus();
    return;
  }

  setAuthBusy(true);
  try {
    if (state.mode === "signup") {
      const payload = await signUp({
        email,
        password,
        name,
        referredBy: storedReferral(),
      });
      if (payload?.access_token) {
        saveSession(payload);
        await loadAccount();
      } else {
        setMode("signin");
        if (els.email) els.email.value = email;
        setAuthStatus(authCopy("errorNotConfirmed"));
      }
    } else {
      await signInPassword({ email, password });
      if (els.password) els.password.value = "";
      await loadAccount();
    }
  } catch (error) {
    if (isExistingAuth(error)) {
      setAuthError(authCopy("errorExisting"), "email");
      showAuthActions({ signIn: true, reset: true });
    } else if (isWrongPassword(error)) {
      setAuthError(authCopy("errorWrongPassword"), "password");
      setAuthHint(authCopy("noPasswordHint"));
      showAuthActions({ reset: true });
    } else {
      setAuthError(friendlyAuthError(error), authMailErrorKey(error) ? "email" : null);
    }
  } finally {
    setAuthBusy(false);
  }
}

async function onMagicLink() {
  const email = String(els.email?.value || "").trim().toLowerCase();
  setAuthError("");
  setAuthStatus("");
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) {
    setAuthError(authCopy("errorMagicEmail"), "email");
    els.email?.focus();
    return;
  }
  setAuthBusy(true);
  try {
    await sendMagicLink({ email, referredBy: storedReferral() });
    setAuthStatus(authCopy("magicSent"));
  } catch (error) {
    setAuthError(friendlyAuthError(error), authMailErrorKey(error) ? "email" : null);
  } finally {
    setAuthBusy(false);
  }
}

async function onSignOut() {
  state.loading += 1;
  await signOut();
  if (els.password) els.password.value = "";
  state.sites = [];
  state.upgrades = [];
  state.downloads = [];
  state.referrals = [];
  state.builds = [];
  state.published = [];
  if (state.discord.timer) clearInterval(state.discord.timer);
  state.discord = {
    linked: false,
    name: "",
    avatar: "",
    createdAt: "",
    code: "",
    expiresAt: "",
    lockedUntil: "",
    timer: 0,
  };
  renderDiscord();
  renderBuilds();
  renderPublished();
  showSignedOut("Signed out. The checker still works without an account.");
}

/* ---------------------------------------------------------------- account */

function bindTabs() {
  els.tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(tab.getAttribute("data-account-tab"), { defer: true }));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const next = (index + (event.key === "ArrowRight" ? 1 : -1) + els.tabs.length) % els.tabs.length;
      els.tabs[next].focus();
      selectTab(els.tabs[next].getAttribute("data-account-tab"), { defer: true });
    });
  });
}

function selectTab(name, { defer = false } = {}) {
  if (!name) return;
  state.tab = name;
  const showPanel = () => {
    els.panels.forEach((panel) => {
      panel.hidden = panel.getAttribute("data-account-panel") !== name;
    });
  };
  const paintTabs = () => {
    els.tabs.forEach((tab) => {
      const on = tab.getAttribute("data-account-tab") === name;
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
    });
    showPanel();
  };
  if (!defer) {
    paintTabs();
    showPanel();
    return;
  }
  // The selected tab and its panel land on this paint; heavy work can follow.
  void paintFirst(paintTabs).then(showPanel);
}

function bindAccount() {
  els.sites?.addEventListener("click", onSiteAction);
  els.buildList?.addEventListener("click", onBuildAction);
  els.publishedList?.addEventListener("click", onPublishedAction);
  els.discordConnect?.addEventListener("click", onDiscordConnect);
  els.discordNew?.addEventListener("click", onDiscordConnect);
  els.discordCopy?.addEventListener("click", onDiscordCopy);
  els.discordDisconnect?.addEventListener("click", onDiscordDisconnect);
  els.upgrades?.addEventListener("click", onWorkAction);
  els.downloads?.addEventListener("click", onWorkAction);
  els.profileForm?.addEventListener("submit", onProfileSave);
  els.avatarPick?.addEventListener("click", () => els.avatarFile?.click());
  els.avatarFile?.addEventListener("change", onAvatarPick);
  document.addEventListener("uplift:lang", renderProfile);
  els.notices.forEach((box) => box.addEventListener("change", onNoticesChange));
  els.exportData?.addEventListener("click", exportData);
  els.deleteAccount?.addEventListener("click", deleteAccount);
  document.querySelector("[data-copy-referral]")?.addEventListener("click", copyReferral);
  document.querySelector("[data-copy-referral-link]")?.addEventListener("click", copyReferralLink);
  document.addEventListener("uplift:lang", renderDynamicDates);
  document.addEventListener("uplift:lang", renderPlan);
  document.addEventListener("uplift:lang", () => renderFreeSite(state.freeSite));
}

async function renderAccount() {
  renderProfile();
  renderPlan();
  await renderSites();
  await renderWork(els.upgrades, els.upgradesEmpty, state.upgrades, "upgrade");
  await renderWork(els.downloads, els.downloadsEmpty, state.downloads, "download");
  renderReferrals();
  renderSettings();
  if (els.countSites) els.countSites.textContent = String(state.sites.length);
  if (els.countUpgrades) els.countUpgrades.textContent = String(state.upgrades.length);
  if (els.countDownloads) els.countDownloads.textContent = String(state.downloads.length);
  selectTab(state.tab);
}

function renderProfile() {
  const name = displayName(state.user, state.profile);
  if (els.profileName) els.profileName.textContent = name;
  if (els.profileEmail) els.profileEmail.textContent = state.user?.email || "";
  if (els.avatarInitials) els.avatarInitials.textContent = firstLetter(name, state.user?.email || "");
  if (els.avatarPick) els.avatarPick.setAttribute("aria-label", avatarCopy().pick);

  const avatarUrl = avatarSrc(state.profile);
  if (els.avatarImage && avatarUrl) {
    els.avatarImage.hidden = false;
    els.avatarImage.src = avatarUrl;
    els.avatarImage.alt = `${name} avatar`;
    els.avatarImage.onload = () => {
      if (els.avatarImage) els.avatarImage.hidden = false;
      if (els.avatarInitials) els.avatarInitials.hidden = true;
    };
    els.avatarImage.onerror = () => {
      if (els.avatarImage) els.avatarImage.hidden = true;
      if (els.avatarInitials) els.avatarInitials.hidden = false;
    };
  } else {
    if (els.avatarImage) {
      els.avatarImage.hidden = true;
      els.avatarImage.removeAttribute("src");
    }
    if (els.avatarInitials) els.avatarInitials.hidden = false;
  }
}

/* ---------------------------------------------------------------- avatar */

const AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AVATAR_MAX = 2 * 1024 * 1024;

const AVATAR_COPY = {
  en: {
    pick: "Change profile picture",
    type: "Use a JPG, PNG or WebP picture.",
    size: "The picture must be 2 MB or less.",
    saving: "Uploading your picture…",
    saved: "Picture saved.",
    failed: "The picture did not upload. Try again.",
  },
  de: {
    pick: "Profilbild ändern",
    type: "Bitte ein Bild als JPG, PNG oder WebP wählen.",
    size: "Das Bild darf höchstens 2 MB groß sein.",
    saving: "Bild wird gesendet…",
    saved: "Bild gespeichert.",
    failed: "Das Bild wurde nicht gesendet. Versuchen Sie es erneut.",
  },
};

function avatarCopy() {
  return AVATAR_COPY[document.documentElement.lang === "de" ? "de" : "en"];
}

function setAvatarStatus(text = "") {
  if (els.avatarStatus) els.avatarStatus.textContent = text;
}

/** Crop the middle square of the picture and shrink it to 512 px. */
async function squareAvatar(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const side = Math.min(width, height);
  if (!side) throw new Error("image");

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d");
  context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, 512, 512);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("image");
  return blob;
}

async function onAvatarPick(event) {
  const input = event.target;
  const file = input.files?.[0];
  input.value = "";
  if (!file || !state.user || !state.profile) return;
  const copy = avatarCopy();
  if (!AVATAR_TYPES.has(file.type)) {
    setAvatarStatus(copy.type);
    return;
  }
  if (file.size > AVATAR_MAX) {
    setAvatarStatus(copy.size);
    return;
  }

  setAvatarStatus(copy.saving);
  if (els.avatarPick) els.avatarPick.disabled = true;
  try {
    const blob = await squareAvatar(file);
    const session = await getSession();
    if (!session?.access_token) throw new Error("auth");
    const path = `${state.user.id}/avatar.jpg`;
    const upload = await fetch(`${SUPABASE_URL}/storage/v1/object/upl-avatars/${path}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        authorization: `Bearer ${session.access_token}`,
        "cache-control": "max-age=31536000",
        "x-upsert": "true",
        "content-type": "image/jpeg",
      },
      body: blob,
    });
    if (!upload.ok) throw new Error("upload");

    const avatarUrl = `${SUPABASE_URL}/storage/v1/object/public/upl-avatars/${path}?v=${Date.now()}`;
    const rows = await accountRequest(`/upl_profiles?id=eq.${encodeURIComponent(state.user.id)}`, {
      method: "PATCH",
      body: { avatar_url: avatarUrl },
      prefer: "return=representation",
    });
    state.profile = Array.isArray(rows) && rows[0] ? rows[0] : { ...state.profile, avatar_url: avatarUrl };
    renderProfile();
    setAvatarStatus(copy.saved);
    document.dispatchEvent(new CustomEvent("uplift:avatar", { detail: { url: avatarUrl } }));
  } catch {
    setAvatarStatus(copy.failed);
  } finally {
    if (els.avatarPick) els.avatarPick.disabled = false;
  }
}

function renderPlan() {
  if (!els.planCard) return;
  const plan = normalizePlan(state.planUsage?.plan || state.profile?.plan || "free");
  const used = Number(state.planUsage?.used ?? state.profile?.upgrade_count ?? 0) || 0;
  const lang = document.documentElement.lang === "de" ? "de" : "en";
  els.planCard.dataset.plan = plan;
  if (els.planName) els.planName.textContent = planFor(plan).name;
  if (els.planLine) els.planLine.textContent = usageLine(plan, used, lang);
  if (els.planLink) {
    els.planLink.textContent = plan === "max" ? (lang === "de" ? "Pläne ansehen" : "See plans") : (lang === "de" ? "Upgrade ansehen" : "See the upgrade");
  }
}

function setAccountStatus(message = "") {
  if (els.accountStatus) els.accountStatus.textContent = message;
}

async function loadBuilds() {
  const session = await getSession();
  if (!session?.access_token) return;
  try {
    const response = await fetch("/build/api?action=list", {
      headers: { authorization: `Bearer ${session.access_token}`, accept: "application/json" },
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "Your built sites could not be read.");
    state.builds = Array.isArray(payload.builds) ? payload.builds : [];
    renderBuilds();
    if (els.buildsStatus) els.buildsStatus.textContent = payload.limit ? `Your free plan holds ${payload.limit} built sites.` : "";
  } catch (error) {
    if (els.buildsStatus) els.buildsStatus.textContent = error?.message || "Your built sites could not be read.";
  }
}

function renderBuilds() {
  if (!els.buildList) return;
  els.buildList.replaceChildren();
  if (els.buildCount) els.buildCount.textContent = String(state.builds.length);
  if (els.buildsEmpty) els.buildsEmpty.hidden = state.builds.length > 0;
  for (const build of state.builds) {
    const row = document.createElement("article");
    row.className = "build-row glass";
    row.dataset.buildId = build.id;
    const text = document.createElement("div");
    text.className = "build-row__text";
    const title = document.createElement("h3");
    title.textContent = build.title || "Built site";
    const meta = document.createElement("p");
    meta.className = "small muted";
    meta.textContent = `${build.language === "de" ? "Deutsch" : "English"} · ${build.style || "brand"} · ${build.version} version${Number(build.version) === 1 ? "" : "s"}`;
    text.append(title, meta);
    const score = document.createElement("span");
    score.className = "build-row__score";
    score.textContent = `${Number(build.score) || 0}/100`;
    score.setAttribute("aria-label", `Audit score ${Number(build.score) || 0} out of 100`);
    const download = document.createElement("button");
    download.type = "button";
    download.className = "btn btn--quiet";
    download.dataset.downloadBuild = build.id;
    download.dataset.buildVersion = String(build.version || 1);
    download.textContent = "Download zip";
    download.setAttribute("aria-label", `Download ${build.title || "built site"} as a zip`);
    row.append(text, score, download);
    els.buildList.append(row);
  }
}

/* --------------------------------------------------------------- Discord */

async function discordApi(action, method = "GET") {
  const session = await getSession();
  if (!session?.access_token) throw new Error("Sign in to link Discord.");
  const response = await fetch(`/publish/api?action=${encodeURIComponent(action)}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      authorization: `Bearer ${session.access_token}`,
      accept: "application/json",
      ...(method === "POST" ? { "content-type": "application/json" } : {}),
    },
    body: method === "POST" ? "{}" : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    const error = new Error(payload?.message || payload?.error?.message || `That did not work (${response.status}).`);
    error.reason = payload?.reason || payload?.error?.code || "";
    error.status = response.status;
    error.lockedUntil = payload?.lockedUntil || "";
    throw error;
  }
  return payload;
}

async function loadDiscord() {
  try {
    const payload = await discordApi("link-status");
    state.discord.linked = Boolean(payload.linked);
    state.discord.name = String(payload.discordName || "");
    state.discord.avatar = String(payload.discordAvatar || "");
    state.discord.createdAt = payload.createdAt || "";
    state.discord.lockedUntil = payload.lockedUntil || "";
    renderDiscord();
    if (state.discord.lockedUntil) setDiscordStatus(lockLine(state.discord.lockedUntil));
  } catch (error) {
    setDiscordStatus(error?.message || "Discord linking is unavailable just now.");
  }
}

function lockLine(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Too many wrong codes. New codes are paused for an hour.";
  return `Too many wrong codes. New codes are paused until ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`;
}

function renderDiscord() {
  const linked = Boolean(state.discord.linked);
  if (els.linkedDot) els.linkedDot.hidden = !linked;
  if (els.discordUnlinked) els.discordUnlinked.hidden = linked;
  if (els.discordLinked) els.discordLinked.hidden = !linked;
  if (els.discordConnect) els.discordConnect.hidden = Boolean(state.discord.code) || linked;
  if (els.discordCode) els.discordCode.hidden = !state.discord.code;
  if (els.discordCodeValue) els.discordCodeValue.textContent = state.discord.code || "000000";

  if (linked) {
    const name = state.discord.name || "Discord";
    if (els.discordName) els.discordName.textContent = name;
    if (els.discordDate) els.discordDate.textContent = state.discord.createdAt ? `Linked ${formatDate(state.discord.createdAt)}` : "Linked";
    if (els.discordInitials) els.discordInitials.textContent = initials(name, "") || "D";
    const avatar = state.discord.avatar;
    if (els.discordAvatarImage && /^https:\/\//i.test(avatar)) {
      els.discordAvatarImage.hidden = false;
      els.discordAvatarImage.src = avatar;
      els.discordAvatarImage.alt = `${name} Discord avatar`;
      els.discordAvatarImage.onload = () => {
        if (els.discordAvatarImage) els.discordAvatarImage.hidden = false;
        if (els.discordInitials) els.discordInitials.hidden = true;
      };
      els.discordAvatarImage.onerror = () => {
        if (els.discordAvatarImage) els.discordAvatarImage.hidden = true;
        if (els.discordInitials) els.discordInitials.hidden = false;
      };
    } else {
      if (els.discordAvatarImage) {
        els.discordAvatarImage.hidden = true;
        els.discordAvatarImage.removeAttribute("src");
      }
      if (els.discordInitials) els.discordInitials.hidden = false;
    }
  }
  renderDiscordTimer();
}

function renderDiscordTimer() {
  if (!els.discordCountdown) return;
  if (!state.discord.code || !state.discord.expiresAt) {
    els.discordCountdown.textContent = "Code expires in 10:00.";
    return;
  }
  const left = Date.parse(state.discord.expiresAt) - Date.now();
  if (!Number.isFinite(left) || left <= 0) {
    els.discordCountdown.textContent = "Code expired. Make a new one.";
    return;
  }
  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  els.discordCountdown.textContent = `Code expires in ${minutes}:${String(seconds).padStart(2, "0")}.`;
}

function startDiscordTimer() {
  if (state.discord.timer) clearInterval(state.discord.timer);
  state.discord.timer = setInterval(renderDiscordTimer, 1000);
}

function setDiscordStatus(message = "") {
  if (els.discordStatus) els.discordStatus.textContent = message;
}

async function onDiscordConnect() {
  if (!els.discordConnect) return;
  els.discordConnect.disabled = true;
  setDiscordStatus("Making a code…");
  try {
    const payload = await discordApi("link-code", "POST");
    state.discord.code = String(payload.code || "");
    state.discord.expiresAt = payload.expiresAt || "";
    state.discord.lockedUntil = "";
    renderDiscord();
    startDiscordTimer();
    setDiscordStatus("");
    els.discordCodeValue?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } catch (error) {
    setDiscordStatus(error?.reason === "locked" ? lockLine(error?.lockedUntil || "") : (error?.message || "The code could not be made."));
  } finally {
    els.discordConnect.disabled = false;
  }
}

async function onDiscordCopy() {
  if (!state.discord.code) return;
  const ok = await copyText(state.discord.code);
  setDiscordStatus(ok ? "Code copied." : "Select the code and copy it.");
}

async function onDiscordDisconnect() {
  if (!window.confirm("Disconnect Discord? The bot will stop showing your sites until you link again.")) return;
  if (els.discordDisconnect) els.discordDisconnect.disabled = true;
  setDiscordStatus("Disconnecting…");
  try {
    await discordApi("link-disconnect", "POST");
    if (state.discord.timer) clearInterval(state.discord.timer);
    state.discord = {
      linked: false,
      name: "",
      avatar: "",
      createdAt: "",
      code: "",
      expiresAt: "",
      lockedUntil: "",
      timer: 0,
    };
    renderDiscord();
    setDiscordStatus("Discord is disconnected.");
  } catch (error) {
    setDiscordStatus(error?.message || "Discord could not be disconnected.");
  } finally {
    if (els.discordDisconnect) els.discordDisconnect.disabled = false;
  }
}

async function loadPublished() {
  const session = await getSession();
  if (!session?.access_token) return;
  try {
    const response = await fetch("/publish/api?action=list", {
      headers: { authorization: `Bearer ${session.access_token}`, accept: "application/json" },
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "Your published sites could not be read.");
    state.published = Array.isArray(payload.sites) ? payload.sites : [];
    state.freeSite = payload.freeSite || null;
    renderPublished();
    renderFreeSite(payload.freeSite);
  } catch (error) {
    if (els.publishedStatus) els.publishedStatus.textContent = error?.message || "Your published sites could not be read.";
  }
}

function renderFreeSite(free) {
  if (!els.freeCard) return;
  if (!free || free.supported === false) {
    els.freeCard.hidden = true;
    return;
  }
  els.freeCard.hidden = false;
  const de = document.documentElement.lang === "de";
  if (free.available) {
    els.freeLine.textContent = de ? "Freie Seite: 1 von 1 frei, noch nicht genutzt." : "Free site: 1 of 1 free, not used yet.";
    els.freeNote.textContent = de ? "Ihre erste veröffentlichte Seite ist frei. Weitere Seiten kosten 19 €." : "Your first published site is free. Later sites cost 19 €.";
  } else {
    const where = free.site?.address || "";
    els.freeLine.textContent = de ? `Freie Seite: genutzt für ${where}` : `Free site: used on ${where}`;
    els.freeNote.textContent = de ? "Weitere veröffentlichte Seiten kosten 19 €." : "Another published site costs 19 €.";
  }
}

function renderPublished() {
  if (!els.publishedList) return;
  els.publishedList.replaceChildren();
  if (els.publishedCount) els.publishedCount.textContent = String(state.published.length);
  if (els.publishedEmpty) els.publishedEmpty.hidden = state.published.length > 0;
  for (const site of state.published) {
    const row = document.createElement("article");
    row.className = "published-row glass";
    row.dataset.publishedSlug = site.slug;

    const text = document.createElement("div");
    text.className = "published-row__text";
    const title = document.createElement("h3");
    title.className = "published-row__title";
    const link = document.createElement("a");
    link.href = site.address;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = site.title || site.slug;
    title.append(link);
    const meta = document.createElement("p");
    meta.className = "published-row__meta";
    meta.append(
      document.createTextNode(`${site.address.replace(/^https?:\/\//, "")} · ${Number(site.views) || 0} view${Number(site.views) === 1 ? "" : "s"} · version ${Number(site.version) || 1}`),
    );
    text.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "published-row__actions";
    const share = document.createElement("button");
    share.type = "button";
    share.className = "btn btn--quiet";
    share.dataset.publishedShare = site.slug;
    share.textContent = "Share";
    const qr = document.createElement("a");
    qr.className = "btn btn--quiet";
    qr.href = `${site.address}/qr.png`;
    qr.target = "_blank";
    qr.rel = "noopener";
    qr.dataset.publishedQr = site.slug;
    qr.textContent = "QR";
    const offline = document.createElement("button");
    offline.type = "button";
    offline.className = "btn btn--quiet";
    offline.dataset.publishedOffline = site.slug;
    offline.textContent = "Offline";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "published-delete";
    del.dataset.publishedDelete = site.slug;
    del.textContent = "Delete";
    actions.append(share, qr, offline, del);
    row.append(text, actions);
    els.publishedList.append(row);
  }
}

async function publishedRequest(action, slug) {
  const session = await getSession();
  if (!session?.access_token) throw new Error("Sign in again to change this site.");
  const response = await fetch(`/publish/api?action=${action}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${session.access_token}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    credentials: "same-origin",
    body: JSON.stringify({ slug }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "That did not work. Try again.");
  return payload;
}

async function onPublishedAction(event) {
  const share = event.target.closest("[data-published-share]");
  const qr = event.target.closest("[data-published-qr]");
  const offline = event.target.closest("[data-published-offline]");
  const del = event.target.closest("[data-published-delete]");
  const button = share || qr || offline || del;
  if (!button) return;
  const slug = button.dataset.publishedShare || button.dataset.publishedQr || button.dataset.publishedOffline || button.dataset.publishedDelete;
  const site = state.published.find((entry) => entry.slug === slug);
  if (!site) return;
  if (share) {
    share.disabled = true;
    const line = `${site.title || site.slug} is online: ${site.address}`;
    try {
      if (navigator.share) await navigator.share({ title: site.title || "My Uplift site", text: line, url: site.address });
      else await navigator.clipboard.writeText(line);
      if (els.publishedStatus) els.publishedStatus.textContent = navigator.share ? "Shared." : "The link is copied.";
    } catch {
      if (els.publishedStatus) els.publishedStatus.textContent = "Copy the address from the card and share it.";
    } finally {
      share.disabled = false;
    }
    return;
  }
  if (qr) {
    window.open(`${site.address}/qr.png`, "_blank", "noopener");
    return;
  }
  if (offline) {
    if (!window.confirm(`Take ${site.address.replace(/^https?:\/\//, "")} offline? The address will show a quiet offline page.`)) return;
    offline.disabled = true;
    try {
      await publishedRequest("offline", slug);
      state.published = state.published.filter((entry) => entry.slug !== slug);
      renderPublished();
      if (els.publishedStatus) els.publishedStatus.textContent = "The site is offline. The name stays reserved for 30 days.";
    } catch (error) {
      if (els.publishedStatus) els.publishedStatus.textContent = error?.message || "The site could not be taken offline.";
      offline.disabled = false;
    }
    return;
  }
  if (!window.confirm(`Delete ${site.address.replace(/^https?:\/\//, "")} and its files? This cannot be undone.`)) return;
  del.disabled = true;
  try {
    await publishedRequest("delete", slug);
    state.published = state.published.filter((entry) => entry.slug !== slug);
    renderPublished();
    if (els.publishedStatus) els.publishedStatus.textContent = "Deleted. The address is free.";
  } catch (error) {
    if (els.publishedStatus) els.publishedStatus.textContent = error?.message || "The site could not be deleted.";
    del.disabled = false;
  }
}

async function onBuildAction(event) {
  const button = event.target.closest("[data-download-build]");
  if (!button) return;
  const id = button.getAttribute("data-download-build");
  const version = button.getAttribute("data-build-version") || "1";
  button.disabled = true;
  try {
    const session = await getSession();
    if (!session?.access_token) throw new Error("Sign in again to download.");
    const response = await fetch(`/build/api?action=zip&version=${encodeURIComponent(version)}&buildId=${encodeURIComponent(id)}`, {
      headers: { authorization: `Bearer ${session.access_token}` },
      credentials: "same-origin",
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error?.message || "The zip could not be downloaded.");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uplift-site.zip";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (els.buildsStatus) els.buildsStatus.textContent = "The zip is ready.";
  } catch (error) {
    if (els.buildsStatus) els.buildsStatus.textContent = error?.message || "The zip could not be downloaded.";
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------------------------------------- saved sites */

let sitesRun = 0;

async function renderSites() {
  if (!els.sites) return;
  const run = (sitesRun += 1);
  const slice = yieldBudget();
  els.sites.replaceChildren();
  if (els.sitesEmpty) els.sitesEmpty.hidden = state.sites.length > 0;
  if (els.countSites) els.countSites.textContent = String(state.sites.length);

  for (const site of state.sites) {
    if (run !== sitesRun) return;
    const card = document.createElement("article");
    card.className = "site-card glass";
    card.dataset.siteId = site.id;

    const top = document.createElement("div");
    top.className = "site-card__top";
    const host = document.createElement("div");
    host.className = "site-card__host";
    const title = document.createElement("h3");
    title.textContent = site.title || site.host;
    const hostName = document.createElement("p");
    hostName.textContent = site.host;
    host.append(title, hostName);

    const score = document.createElement("span");
    score.className = "site-score";
    score.textContent = String(Number(site.score) || 0);
    score.setAttribute("aria-label", `Last score ${Number(site.score) || 0} out of 100`);
    top.append(host, score);

    const history = Array.isArray(site.history)
      ? site.history.map(Number).filter((value) => Number.isFinite(value)).slice(-12)
      : [];
    const spark = sparkline(history);
    const values = history.length ? history.join(", ") : "no checks yet";
    spark.setAttribute("role", "img");
    spark.setAttribute("aria-label", `Score history: ${values}`);

    const meta = document.createElement("div");
    meta.className = "site-card__meta";
    const count = document.createElement("span");
    count.className = "small";
    const sitePlan = planFor(site.plan).name;
    count.textContent = `${history.length === 1 ? "1 check" : `${history.length} checks`} · ${sitePlan}`;
    const actions = document.createElement("div");
    actions.className = "site-card__actions";
    const again = document.createElement("a");
    again.href = `/result#u=${encodeURIComponent(site.host)}`;
    again.textContent = "Check again";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.removeSite = site.id;
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${site.host} from saved sites`);
    actions.append(again, remove);
    meta.append(count, actions);

    card.append(top, spark, meta);
    if (run !== sitesRun) return;
    els.sites.append(card);
    await slice();
  }
}

function sparkline(values) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "site-spark");
  svg.setAttribute("viewBox", "0 0 240 38");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  if (!values.length) {
    svg.removeAttribute("aria-hidden");
    return svg;
  }

  const points = values.length === 1 ? [values[0], values[0]] : values;
  const low = Math.min(...points);
  const high = Math.max(...points);
  const span = high - low || 1;
  const pad = 3;
  const coords = points.map((value, index) => {
    const x = pad + (index * (240 - pad * 2)) / Math.max(1, points.length - 1);
    const y = 38 - pad - ((value - low) / span) * (38 - pad * 2);
    return [x, y];
  });
  const d = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  svg.append(path);

  const ghost = document.createElementNS(ns, "path");
  ghost.setAttribute("class", "site-spark__ghost");
  ghost.setAttribute("d", `M${pad} ${38 - pad}L${240 - pad} ${38 - pad}`);
  svg.prepend(ghost);
  svg.removeAttribute("aria-hidden");
  return svg;
}

async function onSiteAction(event) {
  const button = event.target.closest("[data-remove-site]");
  if (!button) return;
  const id = button.getAttribute("data-remove-site");
  if (!id) return;
  button.disabled = true;
  try {
    await accountRequest(`/upl_saved_sites?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    state.sites = state.sites.filter((site) => site.id !== id);
    await renderSites();
    if (els.countSites) els.countSites.textContent = String(state.sites.length);
    setAccountStatus("Site removed from your list.");
  } catch (error) {
    button.disabled = false;
    setAccountStatus(error?.message || "We could not remove that site.");
  }
}

/* ------------------------------------------------------ upgrades/downloads */

const workRuns = new WeakMap();

async function renderWork(target, empty, items, kind) {
  if (!target) return;
  const run = (workRuns.get(target) || 0) + 1;
  workRuns.set(target, run);
  const slice = yieldBudget();
  target.replaceChildren();
  if (empty) empty.hidden = items.length > 0;
  if (kind === "upgrade" && els.countUpgrades) els.countUpgrades.textContent = String(items.length);
  if (kind === "download" && els.countDownloads) els.countDownloads.textContent = String(items.length);

  for (const item of items) {
    if (workRuns.get(target) !== run) return;
    const row = document.createElement("article");
    row.className = "work-row glass";
    row.dataset.workId = item.id;
    row.dataset.workKind = kind;

    const text = document.createElement("div");
    text.className = "work-row__text";
    const host = document.createElement("h3");
    host.textContent = item.host || "Saved page";
    const meta = document.createElement("p");
    const date = formatDate(item.created_at);
    meta.textContent = `${date} · ${item.style || "brand"} · ${planFor(item.plan).name}`;
    meta.dataset.date = item.created_at || "";
    text.append(host, meta);

    let jump = null;
    if (kind === "upgrade") {
      jump = document.createElement("p");
      jump.className = "work-jump";
      const before = document.createElement("span");
      before.textContent = String(Number(item.score_before) || 0);
      const arrow = document.createElement("b");
      arrow.textContent = "→";
      arrow.setAttribute("aria-hidden", "true");
      const after = document.createElement("span");
      after.textContent = String(Number(item.score_after) || 0);
      jump.append(before, arrow, after);
      jump.setAttribute("aria-label", `Score ${before.textContent} before, ${after.textContent} after`);
    }

    const download = document.createElement("button");
    download.type = "button";
    download.className = "btn btn--quiet";
    download.dataset.downloadWork = item.id;
    download.textContent = "Download again";
    download.setAttribute("aria-label", `Download ${item.host || "page"} again`);

    row.append(text);
    if (jump) row.append(jump);
    row.append(download);
    if (workRuns.get(target) !== run) return;
    target.append(row);
    await slice();
  }
}

async function onWorkAction(event) {
  const button = event.target.closest("[data-download-work]");
  if (!button) return;
  const plan = normalizePlan(state.planUsage?.plan || state.profile?.plan || "free");
  if (!canUse(plan, "code")) {
    setAccountStatus("The code download is part of Premium. Your page still works on Uplift.");
    window.location.hash = "#plan";
    return;
  }
  const row = button.closest("[data-work-kind]");
  const kind = row?.getAttribute("data-work-kind");
  const id = button.getAttribute("data-download-work");
  const list = kind === "download" ? state.downloads : state.upgrades;
  const item = list.find((entry) => entry.id === id);
  if (!item?.html) {
    setAccountStatus("That file is not available any more.");
    return;
  }
  downloadBlob(item.html, "text/html;charset=utf-8", fileName(item.host, item.style));
  button.textContent = "Downloaded";
  setTimeout(() => {
    button.textContent = "Download again";
  }, 1800);
  void recordEvent("download", { host: item.host, style: item.style });
}

function fileName(host, style) {
  const cleanHost = String(host || "uplift-page").toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 80) || "uplift-page";
  const cleanStyle = String(style || "brand").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24) || "brand";
  return `${cleanHost}-${cleanStyle}.html`;
}

function downloadBlob(text, type, name) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let dynamicRun = 0;

async function renderDynamicDates() {
  const run = (dynamicRun += 1);
  if (!state.user) return;
  await renderSites();
  if (run !== dynamicRun) return;
  await renderWork(els.upgrades, els.upgradesEmpty, state.upgrades, "upgrade");
  if (run !== dynamicRun) return;
  await renderWork(els.downloads, els.downloadsEmpty, state.downloads, "download");
}

/* -------------------------------------------------------------- referrals */

function renderReferrals() {
  const code = String(state.profile?.referral_code || "");
  if (els.referralCode) els.referralCode.textContent = code || "UP-•••••";
  const count = state.referrals.length;
  if (els.referralCount) els.referralCount.textContent = String(count);
  if (els.referralCountLabel) els.referralCountLabel.textContent = count === 1 ? "shop" : "shops";
  if (els.referralLink) {
    els.referralLink.value = code ? `${location.origin}/account?ref=${encodeURIComponent(code)}` : "";
  }
}

async function copyReferral() {
  const code = String(state.profile?.referral_code || "");
  if (!code) {
    setReferralStatus("Your code is still being made. Reload in a moment.");
    return;
  }
  const ok = await copyText(code);
  setReferralStatus(ok ? "Code copied." : "Select the code and copy it.");
}

async function copyReferralLink() {
  const link = els.referralLink?.value || "";
  if (!link) {
    setReferralLinkStatus("Your link is still being made. Reload in a moment.");
    return;
  }
  const ok = await copyText(link);
  setReferralLinkStatus(ok ? "Link copied." : "Select the link and copy it.");
}

function setReferralStatus(message) {
  if (els.referralCopyStatus) els.referralCopyStatus.textContent = message;
}

function setReferralLinkStatus(message) {
  if (els.referralLinkStatus) els.referralLinkStatus.textContent = message;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const input = document.createElement("textarea");
      input.value = text;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.append(input);
      input.select();
      const ok = document.execCommand("copy");
      input.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/* --------------------------------------------------------------- settings */

function renderSettings() {
  if (els.settingsName) els.settingsName.value = String(state.profile?.name || "");
  if (els.settingsLanguage) els.settingsLanguage.value = state.profile?.language === "de" ? "de" : "en";
  if (els.settingsTheme) {
    const theme = state.profile?.theme;
    els.settingsTheme.value = theme === "light" || theme === "dark" ? theme : "system";
  }
  const notices = state.profile?.email_notices || {};
  els.notices.forEach((box) => {
    const key = box.getAttribute("data-notice");
    box.checked = Boolean(notices?.[key]);
  });
}

async function onProfileSave(event) {
  event.preventDefault();
  if (!state.user || !state.profile) return;
  const name = String(els.settingsName?.value || "").trim();
  const language = els.settingsLanguage?.value === "de" ? "de" : "en";
  const themeValue = els.settingsTheme?.value;
  const theme = themeValue === "light" || themeValue === "dark" ? themeValue : "system";
  if (!name) {
    if (els.profileStatus) els.profileStatus.textContent = "Add a name first.";
    els.settingsName?.focus();
    return;
  }

  const button = els.profileForm?.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  if (els.profileStatus) els.profileStatus.textContent = "Saving…";
  try {
    const rows = await accountRequest(`/upl_profiles?id=eq.${encodeURIComponent(state.user.id)}`, {
      method: "PATCH",
      body: { name, language, theme },
      prefer: "return=representation",
    });
    state.profile = Array.isArray(rows) && rows[0] ? rows[0] : { ...state.profile, name, language, theme };
    applyTheme(theme);
    if (language !== document.documentElement.lang) setLang(language);
    renderProfile();
    if (els.profileStatus) els.profileStatus.textContent = "Profile saved.";
  } catch (error) {
    if (els.profileStatus) els.profileStatus.textContent = error?.message || "We could not save that.";
  } finally {
    if (button) button.disabled = false;
  }
}

function applyTheme(theme) {
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("uplift:theme", theme);
    } catch {
      /* private mode */
    }
  } else {
    delete document.documentElement.dataset.theme;
    try {
      localStorage.removeItem("uplift:theme");
    } catch {
      /* private mode */
    }
  }
}

let noticesRun = 0;

async function onNoticesChange() {
  if (!state.user || !state.profile) return;
  const run = ++noticesRun;
  const notices = {};
  els.notices.forEach((box) => {
    notices[box.getAttribute("data-notice")] = box.checked;
  });
  if (els.noticesStatus) els.noticesStatus.textContent = "Saving…";
  try {
    const rows = await accountRequest(`/upl_profiles?id=eq.${encodeURIComponent(state.user.id)}`, {
      method: "PATCH",
      body: { email_notices: notices },
      prefer: "return=representation",
    });
    if (run !== noticesRun) return;
    state.profile = Array.isArray(rows) && rows[0] ? rows[0] : { ...state.profile, email_notices: notices };
    if (els.noticesStatus) els.noticesStatus.textContent = "Saved.";
  } catch (error) {
    if (run !== noticesRun) return;
    if (els.noticesStatus) els.noticesStatus.textContent = error?.message || "We could not save that.";
  }
}

function exportData() {
  const data = {
    exportedAt: new Date().toISOString(),
    account: { email: state.user?.email || "" },
    profile: state.profile,
    savedSites: state.sites,
    upgrades: state.upgrades,
    downloads: state.downloads,
    referrals: state.referrals,
  };
  const date = new Date().toISOString().slice(0, 10);
  downloadBlob(JSON.stringify(data, null, 2), "application/json;charset=utf-8", `uplift-data-${date}.json`);
  if (els.profileStatus) els.profileStatus.textContent = "Export ready.";
}

async function deleteAccount() {
  if (!state.user) return;
  const confirmed = window.confirm(
    "Delete your account and all saved work? Your profile, sites, upgrades, downloads and referrals will be removed. This cannot be undone.",
  );
  if (!confirmed) return;

  const button = els.deleteAccount;
  if (button) button.disabled = true;
  setAccountStatus("Deleting your account…");
  try {
    const result = await accountRpc("upl_delete_me", {});
    const ok = Array.isArray(result) ? result[0]?.ok : result?.ok;
    if (!ok) throw new Error("The account was not deleted. Try again.");
    clearSession();
    state.user = null;
    state.profile = null;
    state.sites = [];
    state.upgrades = [];
    state.downloads = [];
    state.referrals = [];
    showSignedOut("Your account is deleted. The checker still works without one.");
  } catch (error) {
    setAccountStatus(error?.message || "We could not delete the account. Try again.");
  } finally {
    if (button) button.disabled = false;
  }
}
