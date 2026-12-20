// Uplift — one phone menu for every page. It copies the links the page already
// has, so the menu never drifts from the header. Pages with their own
// #site-nav (home) keep it and get the same language and theme controls.
import { paintFirst } from "./paint.js?v=1.51.0";

const panelId = "site-nav";

function getLang() {
  const code = String(globalThis.__upliftLang || "en").slice(0, 2);
  return ["en", "de", "es", "fr", "tr"].includes(code) ? code : "en";
}

const NAV_WORDS = {
  en: {
    menu: "Menu", close: "Close menu", site: "Site", account: "Account", plans: "Plans", mySites: "My sites",
    note: 'Leipzig, Germany · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br>Invite a shop with the code <b>UP-1ED82</b>.',
  },
  de: {
    menu: "Menü", close: "Menü schließen", site: "Website", account: "Konto", plans: "Preise", mySites: "Meine Seiten",
    note: 'Leipzig, Deutschland · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br>Laden Sie einen Shop mit dem Code <b>UP-1ED82</b> ein.',
  },
  es: {
    menu: "Menú", close: "Cerrar menú", site: "Sitio", account: "Cuenta", plans: "Planes", mySites: "Mis sitios",
    note: 'Leipzig, Alemania · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br>Invita una tienda con el código <b>UP-1ED82</b>.',
  },
  fr: {
    menu: "Menu", close: "Fermer le menu", site: "Site", account: "Compte", plans: "Offres", mySites: "Mes sites",
    note: 'Leipzig, Allemagne · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br>Invitez une boutique avec le code <b>UP-1ED82</b>.',
  },
  tr: {
    menu: "Menü", close: "Menüyü kapat", site: "Site", account: "Hesap", plans: "Planlar", mySites: "Sitelerim",
    note: 'Leipzig, Almanya · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br><b>UP-1ED82</b> koduyla bir mağazayı davet edin.',
  },
};

function navWords() {
  const lang = getLang();
  return NAV_WORDS[lang] || NAV_WORDS.en;
}

function applyNavWords() {
  const words = navWords();
  for (const node of document.querySelectorAll("[data-nav-word]")) {
    const value = words[node.dataset.navWord];
    if (value) node.textContent = value;
  }
  for (const node of document.querySelectorAll("[data-my-sites]:not([data-nav-word])")) {
    node.textContent = words.mySites;
  }
  const panel = document.getElementById(panelId);
  if (panel) panel.setAttribute("aria-label", words.site);
  for (const close of document.querySelectorAll("[data-nav-close]")) close.setAttribute("aria-label", words.close);
  for (const note of document.querySelectorAll("[data-nav-note]")) note.innerHTML = words.note;
}

function addMenuControls(panel, header) {
  if (!panel || !header || panel.querySelector(".site-nav__controls")) return;
  const sourceLang = header.querySelector(".lang-switch");
  const sourceTheme = header.querySelector("[data-theme-toggle]");
  if (!sourceLang && !sourceTheme) return;
  const controls = document.createElement("div");
  controls.className = "site-nav__controls";
  if (sourceLang) {
    const lang = sourceLang.cloneNode(true);
    lang.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    lang.querySelectorAll("[data-lang-switch]").forEach((button) => {
      button.onclick = () => {
        header.querySelector(`[data-lang-switch="${button.dataset.langSwitch}"]`)?.click();
      };
    });
    controls.append(lang);
  }
  if (sourceTheme) {
    const theme = sourceTheme.cloneNode(true);
    theme.removeAttribute("id");
    const syncTheme = () => {
      theme.setAttribute("aria-pressed", sourceTheme.getAttribute("aria-pressed") || "false");
      theme.setAttribute("aria-label", sourceTheme.getAttribute("aria-label") || "");
      theme.title = sourceTheme.title;
    };
    theme.onclick = () => {
      sourceTheme.click();
      syncTheme();
    };
    document.addEventListener("uplift:lang", syncTheme);
    syncTheme();
    controls.append(theme);
  }
  const note = panel.querySelector(".site-nav__note");
  if (note) panel.insertBefore(controls, note);
  else panel.append(controls);
}

function build() {
  const header = document.querySelector(".site-header__inner");
  const existing = document.getElementById(panelId);
  if (existing) {
    addMenuControls(existing, header);
    applyNavWords();
    document.addEventListener("uplift:lang", applyNavWords);
    return;
  }
  if (!header) return;
  const actions = header.querySelector(".header-actions");
  if (!actions) return;

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "nav-toggle";
  toggle.setAttribute("data-nav-toggle", "");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", panelId);
  toggle.innerHTML = '<span class="nav-toggle__bars" aria-hidden="true"><i></i><i></i></span><span data-nav-word="menu"></span>';
  header.append(toggle);

  const panel = document.createElement("nav");
  panel.className = "site-nav";
  panel.id = panelId;
  panel.setAttribute("aria-label", navWords().site);

  const top = document.createElement("div");
  top.className = "site-nav__top";
  const brand = document.createElement("a");
  brand.className = "wordmark";
  brand.href = "/";
  brand.innerHTML = '<span class="wordmark__mark" aria-hidden="true"></span>Uplift';
  const close = document.createElement("button");
  close.type = "button";
  close.className = "site-nav__close";
  close.setAttribute("data-nav-close", "");
  close.setAttribute("aria-label", navWords().close);
  close.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>';
  top.append(brand, close);

  const links = document.createElement("div");
  links.className = "site-nav__links";
  const seen = new Set();
  let index = 0;
  const add = (source) => {
    const href = source.getAttribute("href");
    if (!href || seen.has(href) || href.startsWith("#")) return;
    seen.add(href);
    const navWord = source.hasAttribute("data-my-sites") ? "mySites" : source.dataset.navWord || "";
    const link = source.cloneNode(true);
    link.hidden = false;
    link.removeAttribute("data-my-sites");
    link.removeAttribute("data-signin");
    link.removeAttribute("data-community");
    link.className = "";
    if (navWord) {
      link.textContent = "";
      const label = document.createElement("span");
      label.dataset.navWord = navWord;
      label.textContent = navWords()[navWord] || "";
      link.append(label);
    }
    const mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = String(index + 1).padStart(2, "0");
    link.append(mark);
    links.append(link);
    index += 1;
  };
  actions.querySelectorAll("a.header-ai").forEach(add);
  for (const [href, word] of [
    ["/account", "account"],
    ["/pricing", "plans"],
  ]) {
    if (seen.has(href)) continue;
    const link = document.createElement("a");
    link.href = href;
    link.dataset.navWord = word;
    add(link);
  }

  const note = document.createElement("p");
  note.className = "site-nav__note";
  note.dataset.navNote = "true";
  note.innerHTML = navWords().note;

  panel.append(top, links, note);
  addMenuControls(panel, header);
  document.body.append(panel);
  applyNavWords();
  document.addEventListener("uplift:lang", applyNavWords);

  const setOpen = (open) => {
    if (open === panel.classList.contains("is-open")) return;
    void paintFirst(() => {
      panel.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      panel.inert = !open;
    }).then(() => {
      if (open && panel.classList.contains("is-open")) close.focus({ preventScroll: true });
      else if (!open && !panel.classList.contains("is-open")) toggle.focus({ preventScroll: true });
    });
  };
  panel.dataset.navBound = "true";
  panel.inert = true;
  toggle.addEventListener("click", () => setOpen(true));
  close.addEventListener("click", () => setOpen(false));
  panel.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (!panel.classList.contains("is-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...panel.querySelectorAll("a[href], button:not([disabled])")].filter(
      (node) => node.getClientRects().length,
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  matchMedia("(min-width: 901px)").addEventListener?.("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

void Promise.resolve(globalThis.__upliftTranslations).then(build);
