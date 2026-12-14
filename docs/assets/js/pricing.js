// Uplift — the plans page. Every word is here in English and German. The
// Premium and Max buttons open a short waitlist form; there is no pay button.
import { WAITLIST_ENDPOINT } from "./config.js?v=1.48.2";
import { initAura } from "./ui.js?v=1.48.2";

const COPY = {
  en: {
    "meta.title": "Plans and prices — Uplift",
    "meta.description": "Free to look. Premium 24.99 € a month with five upgraded sites and the code. Max 49.99 € a month with no limit. The code for one site is 19 € once.",
    "a11y.skip": "Skip to content",
    "nav.build": "Build a new site",
    "nav.wall": "Wall",
    "nav.account": "Account",
    "hero.eyebrow": "Plans and prices",
    "hero.title": "Free to look.<br><em>19 EUR to keep the code.</em>",
    "hero.lede": "Check your page for free. Pay only when you want the new page, the code, or more than one upgrade a month.",
    "hero.note": "Prices in euro. Billed monthly. Cancel anytime. No card is asked for on this page. Stop when you like; you keep the code you already have.",
    "plan.free.eyebrow": "Start here",
    "plan.free.name": "Free",
    "plan.free.for": "For one page you want to look at first.",
    "plan.free.price": "0 €",
    "plan.free.cadence": "forever",
    "plan.free.button": "Start free",
    "plan.free.under": "Free forever, no card. The badge stays; the code comes with Premium.",
    "plan.free.1": "1 upgraded site a month",
    "plan.free.2": "The “Made with Uplift” badge stays on the page",
    "plan.free.3": "Share page and wall",
    "plan.free.4": "No code download",
    "plan.premium.badge": "Best for a shop",
    "plan.premium.eyebrow": "For a working shop",
    "plan.premium.name": "Premium",
    "plan.premium.for": "For a shop that changes its page every week.",
    "plan.premium.price": "24.99 €",
    "plan.premium.cadence": "a month",
    "plan.premium.button": "Get Premium",
    "plan.premium.under": "Billed monthly, cancel anytime, the code is yours at once.",
    "plan.premium.1": "5 upgraded sites a month",
    "plan.premium.2": "No “Made with Uplift” badge",
    "plan.premium.3": "Download the code and keep it",
    "plan.premium.4": "All builder features and languages",
    "plan.premium.5": "The strong NVIDIA model and priority queue",
    "plan.max.eyebrow": "For a team",
    "plan.max.name": "Max",
    "plan.max.for": "For a team with many pages and no time to watch them.",
    "plan.max.price": "49.99 €",
    "plan.max.cadence": "a month",
    "plan.max.button": "Get Max",
    "plan.max.under": "Billed monthly, cancel anytime, the code is yours at once.",
    "plan.max.1": "No monthly limit",
    "plan.max.2": "A research report before every build",
    "plan.max.3": "Every saved site rebuilt once a month",
    "plan.max.4": "First to new features",
    "plan.max.5": "Three team seats and custom domain help",
    "code.eyebrow": "One page, one payment",
    "code.title": "The code for one site: 19 € once.",
    "code.lede": "No subscription. You get the HTML file and keep it. The badge stays on this one.",
    "code.button": "Ask for the code",
    "compare.eyebrow": "Side by side",
    "compare.title": "What each plan gives you.",
    "compare.tab.free": "Free",
    "compare.tab.premium": "Premium",
    "compare.tab.max": "Max",
    "compare.feature": "Feature",
    "compare.price": "Price",
    "compare.price.free": "0 €",
    "compare.price.premium": "24.99 € / month",
    "compare.price.max": "49.99 € / month",
    "compare.upgrades": "Upgraded sites",
    "compare.upgrades.free": "1 a month",
    "compare.upgrades.premium": "5 a month",
    "compare.upgrades.max": "No limit",
    "compare.code": "Code download",
    "compare.badge": "Uplift badge",
    "compare.builder": "All builder features",
    "compare.research": "Research report",
    "compare.rebuild": "Monthly auto-rebuild",
    "compare.seats": "Team seats",
    "compare.seats.free": "1",
    "compare.seats.premium": "1",
    "compare.seats.max": "3",
    "compare.domain": "Custom domain help",
    "compare.yes": "Yes",
    "compare.no": "No",
    "faq.eyebrow": "Questions",
    "faq.title": "The short answers.",
    "faq.cancel.q": "Can I cancel?",
    "faq.cancel.a": "Yes. Cancel from your account at any time. You keep the code you already downloaded, and the pages you already published stay online until you take them down.",
    "faq.refund.q": "Do you give refunds?",
    "faq.refund.a": "If a paid month did not work for you, write to us within 14 days and we refund that month. The one-time code is not refunded after download.",
    "faq.site.q": "What counts as a site?",
    "faq.site.a": "One website address. A rebuilt page for that address counts once, even if you try several styles. A new address counts as another site.",
    "faq.code.q": "Do I own the code?",
    "faq.code.a": "Yes. On Premium and Max you download the HTML file and keep it. On the 19 € one-time plan you own that one file too. Free pages stay on Uplift and carry the badge.",
    "faq.hosting.q": "Is hosting included?",
    "faq.hosting.a": "Publishing on Uplift is included. If you want the page on your own server or host, download the code and upload it there. We do not sell server space.",
    "faq.domain.q": "Can I keep my domain?",
    "faq.domain.a": "Yes. Keep the domain you already have and point it at the page. Max includes help with the DNS records.",
    "faq.limit.q": "What happens when I reach the limit?",
    "faq.limit.a": "The next upgrade waits until the month turns, or you move up a plan. Your account shows one line with the count and the way up. Nothing is deleted.",
    "faq.month.q": "What do I get every month?",
    "faq.month.a": "Premium: five upgraded sites, the code, no badge and all builder features. Max: no limit, a research report before each build, and every saved site rebuilt once a month.",
    "foot.tagline": "Better web pages for small shops.",
    "foot.place": "Leipzig, Germany",
    "foot.pricing": "Plans",
    "foot.wall": "Wall",
    "foot.account": "Account",
    "foot.legal": "Impressum",
    "foot.privacy": "Datenschutz",
    "foot.what": "Prices in euro. No card is asked for on this page.",
    "dialog.eyebrow": "Opening soon",
    "dialog.title": "{plan} is opening soon.",
    "dialog.lede": "Leave your email and we write once, when this plan is ready. No card, no charge.",
    "dialog.label": "Email",
    "dialog.button": "Leave my email",
    "dialog.done": "You are on the list. We write once, when it is ready.",
    "dialog.bad": "That email address looks off. Check it and try again.",
    "dialog.saving": "Saving…",
    "dialog.failed": "That did not work. Try again in a moment.",
    "dialog.offline": "We cannot reach the list. Check your connection.",
    "dialog.close": "Close",
  },
  de: {
    "meta.title": "Pläne und Preise — Uplift",
    "meta.description": "Kostenlos ansehen. Premium 24,99 € im Monat mit fünf Upgrades und dem Code. Max 49,99 € im Monat ohne Limit. Der Code für eine Seite kostet einmalig 19 €.",
    "a11y.skip": "Zum Inhalt springen",
    "nav.build": "Neue Seite bauen",
    "nav.wall": "Wand",
    "nav.account": "Konto",
    "hero.eyebrow": "Pläne und Preise",
    "hero.title": "Kostenlos ansehen.<br><em>19 EUR für den Code.</em>",
    "hero.lede": "Prüfen Sie Ihre Seite kostenlos. Zahlen Sie erst, wenn Sie die neue Seite, den Code oder mehr als ein Upgrade im Monat wollen.",
    "hero.note": "Preise in Euro. Monatlich abgerechnet. Jederzeit kündbar. Auf dieser Seite wird keine Karte verlangt. Hören Sie auf, wann Sie wollen; den Code, den Sie schon haben, behalten Sie.",
    "plan.free.eyebrow": "Hier starten",
    "plan.free.name": "Free",
    "plan.free.for": "Für eine Seite, die Sie zuerst ansehen wollen.",
    "plan.free.price": "0 €",
    "plan.free.cadence": "dauerhaft",
    "plan.free.button": "Kostenlos starten",
    "plan.free.under": "Dauerhaft kostenlos, keine Karte. Das Zeichen bleibt; den Code gibt es mit Premium.",
    "plan.free.1": "1 Upgrade im Monat",
    "plan.free.2": "Das „Gemacht mit Uplift“-Zeichen bleibt auf der Seite",
    "plan.free.3": "Teilen-Seite und Wand",
    "plan.free.4": "Kein Code-Download",
    "plan.premium.badge": "Am besten für einen Laden",
    "plan.premium.eyebrow": "Für einen laufenden Laden",
    "plan.premium.name": "Premium",
    "plan.premium.for": "Für einen Laden, der seine Seite jede Woche ändert.",
    "plan.premium.price": "24,99 €",
    "plan.premium.cadence": "im Monat",
    "plan.premium.button": "Premium holen",
    "plan.premium.under": "Monatlich abgerechnet, jederzeit kündbar, der Code gehört sofort Ihnen.",
    "plan.premium.1": "5 Upgrades im Monat",
    "plan.premium.2": "Kein „Gemacht mit Uplift“-Zeichen",
    "plan.premium.3": "Code herunterladen und behalten",
    "plan.premium.4": "Alle Bau-Funktionen und Sprachen",
    "plan.premium.5": "Das starke NVIDIA-Modell und die bevorzugte Warteschlange",
    "plan.max.eyebrow": "Für ein Team",
    "plan.max.name": "Max",
    "plan.max.for": "Für ein Team mit vielen Seiten und wenig Zeit.",
    "plan.max.price": "49,99 €",
    "plan.max.cadence": "im Monat",
    "plan.max.button": "Max holen",
    "plan.max.under": "Monatlich abgerechnet, jederzeit kündbar, der Code gehört sofort Ihnen.",
    "plan.max.1": "Kein Monatslimit",
    "plan.max.2": "Ein Recherchebericht vor jedem Bau",
    "plan.max.3": "Jede gespeicherte Seite wird monatlich neu gebaut",
    "plan.max.4": "Zuerst bei neuen Funktionen",
    "plan.max.5": "Drei Team-Plätze und Hilfe bei der eigenen Domain",
    "code.eyebrow": "Eine Seite, eine Zahlung",
    "code.title": "Der Code für eine Seite: einmalig 19 €.",
    "code.lede": "Kein Abo. Sie bekommen die HTML-Datei und behalten sie. Das Zeichen bleibt auf dieser Seite.",
    "code.button": "Code anfragen",
    "compare.eyebrow": "Direkt nebeneinander",
    "compare.title": "Was jeder Plan gibt.",
    "compare.tab.free": "Free",
    "compare.tab.premium": "Premium",
    "compare.tab.max": "Max",
    "compare.feature": "Funktion",
    "compare.price": "Preis",
    "compare.price.free": "0 €",
    "compare.price.premium": "24,99 € / Monat",
    "compare.price.max": "49,99 € / Monat",
    "compare.upgrades": "Upgrades",
    "compare.upgrades.free": "1 im Monat",
    "compare.upgrades.premium": "5 im Monat",
    "compare.upgrades.max": "Kein Limit",
    "compare.code": "Code-Download",
    "compare.badge": "Uplift-Zeichen",
    "compare.builder": "Alle Bau-Funktionen",
    "compare.research": "Recherchebericht",
    "compare.rebuild": "Monatlicher Neu-Bau",
    "compare.seats": "Team-Plätze",
    "compare.seats.free": "1",
    "compare.seats.premium": "1",
    "compare.seats.max": "3",
    "compare.domain": "Hilfe bei der Domain",
    "compare.yes": "Ja",
    "compare.no": "Nein",
    "faq.eyebrow": "Fragen",
    "faq.title": "Die kurzen Antworten.",
    "faq.cancel.q": "Kann ich kündigen?",
    "faq.cancel.a": "Ja. Kündigen Sie jederzeit im Konto. Den Code, den Sie schon heruntergeladen haben, behalten Sie. Veröffentlichte Seiten bleiben online, bis Sie sie entfernen.",
    "faq.refund.q": "Gibt es Rückerstattungen?",
    "faq.refund.a": "Wenn ein bezahlter Monat für Sie nicht funktioniert hat, schreiben Sie uns innerhalb von 14 Tagen, und wir erstatten diesen Monat. Der einmalige Code wird nach dem Download nicht erstattet.",
    "faq.site.q": "Was zählt als eine Seite?",
    "faq.site.a": "Eine Website-Adresse. Eine neu gebaute Seite für diese Adresse zählt einmal, auch wenn Sie mehrere Stile probieren. Eine neue Adresse zählt als weitere Seite.",
    "faq.code.q": "Gehört mir der Code?",
    "faq.code.a": "Ja. Bei Premium und Max laden Sie die HTML-Datei herunter und behalten sie. Beim einmaligen 19-€-Plan gehört Ihnen diese eine Datei auch. Free-Seiten bleiben bei Uplift und tragen das Zeichen.",
    "faq.hosting.q": "Ist Hosting enthalten?",
    "faq.hosting.a": "Das Veröffentlichen bei Uplift ist enthalten. Wenn die Seite auf Ihren eigenen Server soll, laden Sie den Code herunter und laden ihn dort hoch. Wir verkaufen keinen Serverplatz.",
    "faq.domain.q": "Kann ich meine Domain behalten?",
    "faq.domain.a": "Ja. Behalten Sie Ihre Domain und richten Sie sie auf die Seite. Bei Max helfen wir mit den DNS-Einträgen.",
    "faq.limit.q": "Was passiert, wenn ich das Limit erreiche?",
    "faq.limit.a": "Das nächste Upgrade wartet bis zum Monatswechsel, oder Sie gehen einen Plan höher. Ihr Konto zeigt eine Zeile mit dem Stand und dem Weg nach oben. Nichts wird gelöscht.",
    "faq.month.q": "Was bekomme ich jeden Monat?",
    "faq.month.a": "Premium: fünf Upgrades, den Code, kein Zeichen und alle Bau-Funktionen. Max: kein Limit, einen Recherchebericht vor jedem Bau und jede gespeicherte Seite einmal im Monat neu gebaut.",
    "foot.tagline": "Bessere Webseiten für kleine Läden.",
    "foot.place": "Leipzig, Deutschland",
    "foot.pricing": "Pläne",
    "foot.wall": "Wand",
    "foot.account": "Konto",
    "foot.legal": "Impressum",
    "foot.privacy": "Datenschutz",
    "foot.what": "Preise in Euro. Auf dieser Seite wird keine Karte verlangt.",
    "dialog.eyebrow": "Öffnet bald",
    "dialog.title": "{plan} öffnet bald.",
    "dialog.lede": "Lassen Sie Ihre E-Mail da. Wir schreiben einmal, wenn dieser Plan bereit ist. Keine Karte, keine Kosten.",
    "dialog.label": "E-Mail",
    "dialog.button": "E-Mail eintragen",
    "dialog.done": "Sie stehen auf der Liste. Wir schreiben einmal, wenn es so weit ist.",
    "dialog.bad": "Diese E-Mail-Adresse sieht falsch aus. Prüfen Sie sie und versuchen Sie es erneut.",
    "dialog.saving": "Wird gespeichert…",
    "dialog.failed": "Das hat nicht geklappt. Versuchen Sie es gleich noch einmal.",
    "dialog.offline": "Wir erreichen die Liste nicht. Prüfen Sie Ihre Verbindung.",
    "dialog.close": "Schließen",
  },
};

const STORE_KEY = "uplift:lang";
const THEME_KEY = "uplift:theme";
let lang = "en";
let dialogPlan = "premium";

const dialog = document.querySelector("[data-plan-dialog]");
const form = document.querySelector("[data-plan-form]");
const email = document.querySelector("#plan-email");
const msg = document.querySelector("[data-plan-msg]");
const done = document.querySelector("[data-plan-done]");
const title = document.querySelector("[data-dialog-title]");
const lede = document.querySelector("[data-dialog-lede]");
const submit = form?.querySelector('button[type="submit"]');

function copy(key) {
  return COPY[lang]?.[key] ?? COPY.en[key] ?? key;
}

function applyCopy() {
  document.documentElement.lang = lang;
  document.title = copy("meta.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", copy("meta.description"));
  for (const node of document.querySelectorAll("[data-copy]")) {
    node.textContent = copy(node.getAttribute("data-copy"));
  }
  for (const node of document.querySelectorAll("[data-copy-html]")) {
    node.innerHTML = copy(node.getAttribute("data-copy-html"));
  }
  for (const node of document.querySelectorAll("[data-copy-attr]")) {
    const [key, attr] = String(node.getAttribute("data-copy-attr") || "").split(":");
    if (key && attr) node.setAttribute(attr, copy(key));
  }
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.setAttribute("aria-pressed", button.getAttribute("data-lang-switch") === lang ? "true" : "false");
  }
  if (dialog?.open) setDialogCopy();
}

function setLang(next) {
  lang = next === "de" ? "de" : "en";
  try {
    localStorage.setItem(STORE_KEY, lang);
  } catch {
    /* private window */
  }
  applyCopy();
}

function setDialogCopy() {
  const name = dialogPlan === "max" ? copy("plan.max.name") : dialogPlan === "code" ? copy("code.title") : copy("plan.premium.name");
  if (title) title.textContent = copy("dialog.title").replace("{plan}", name);
  if (lede) lede.textContent = copy("dialog.lede");
  if (msg) {
    msg.textContent = "";
    msg.removeAttribute("data-state");
  }
  if (form) form.hidden = false;
  if (done) done.hidden = true;
}

function openPlan(plan) {
  dialogPlan = plan === "max" ? "max" : plan === "code" ? "code" : "premium";
  if (!dialog) return;
  setDialogCopy();
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  window.setTimeout(() => email?.focus(), 40);
}

function closeDialog() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function isEmail(value) {
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(value);
}

async function submitPlan(event) {
  event.preventDefault();
  const value = String(email?.value || "").trim().toLowerCase();
  if (!isEmail(value)) {
    if (msg) {
      msg.textContent = copy("dialog.bad");
      msg.dataset.state = "error";
    }
    email?.focus();
    return;
  }
  const label = submit?.querySelector("span") || submit;
  const old = label?.textContent || "";
  if (submit) submit.disabled = true;
  if (label) label.textContent = copy("dialog.saving");
  if (msg) {
    msg.textContent = "";
    msg.removeAttribute("data-state");
  }
  const planName = dialogPlan === "max" ? "Max" : dialogPlan === "code" ? "Code 19 EUR" : "Premium";
  try {
    const response = await fetch(WAITLIST_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: value,
        source: "pricing",
        note: `Plan: ${planName}`,
      }),
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (response.ok && payload?.ok) {
      if (form) form.hidden = true;
      if (done) {
        done.hidden = false;
        done.setAttribute("tabindex", "-1");
        done.focus();
      }
      return;
    }
    if (msg) {
      msg.textContent = payload?.error?.message || copy("dialog.failed");
      msg.dataset.state = "error";
    }
  } catch {
    if (msg) {
      msg.textContent = copy("dialog.offline");
      msg.dataset.state = "error";
    }
  } finally {
    if (submit) submit.disabled = false;
    if (label) label.textContent = old || copy("dialog.button");
  }
}

function initTheme() {
  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;
  const set = (theme) => {
    document.documentElement.dataset.theme = theme;
    button.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    button.setAttribute("aria-label", theme === "light" ? "Use the dark theme" : "Use the light theme");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* private window */
    }
  };
  button.addEventListener("click", () => {
    set(document.documentElement.dataset.theme === "light" ? "dark" : "light");
  });
}

function initCompare() {
  const table = document.querySelector("[data-compare-table]");
  const tabs = [...document.querySelectorAll("[data-compare-tab]")];
  if (!table || !tabs.length) return;
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      const plan = tab.getAttribute("data-compare-tab") || "free";
      table.dataset.activePlan = plan;
      for (const other of tabs) {
        other.setAttribute("aria-selected", other === tab ? "true" : "false");
      }
    });
  }
}

function init() {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === "de" || saved === "en") lang = saved;
  } catch {
    /* private window */
  }
  applyCopy();
  initTheme();
  initAura();
  initCompare();
  for (const button of document.querySelectorAll("[data-open-plan]")) {
    button.addEventListener("click", () => openPlan(button.getAttribute("data-open-plan")));
  }
  for (const button of document.querySelectorAll("[data-lang-switch]")) {
    button.addEventListener("click", () => setLang(button.getAttribute("data-lang-switch")));
  }
  form?.addEventListener("submit", submitPlan);
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog?.addEventListener("close", () => {
    if (form) form.hidden = false;
    if (done) done.hidden = true;
    if (email) email.value = "";
  });
}

init();
