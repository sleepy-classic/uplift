// Uplift — one phone menu for every page. It copies the links the page already
// has, so the menu never drifts from the header. Pages with their own
// #site-nav (home) keep it and get the same language and theme controls.
import { paintFirst } from "./paint.js?v=1.50.0";
import { translationsReady } from "./i18n.js?v=1.50.0";

const panelId = "site-nav";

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
  toggle.innerHTML = '<span class="nav-toggle__bars" aria-hidden="true"><i></i><i></i></span><span>Menu</span>';
  header.append(toggle);

  const panel = document.createElement("nav");
  panel.className = "site-nav";
  panel.id = panelId;
  panel.setAttribute("aria-label", "Site");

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
  close.setAttribute("aria-label", "Close menu");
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
    const link = source.cloneNode(true);
    link.hidden = false;
    link.removeAttribute("data-my-sites");
    link.removeAttribute("data-signin");
    link.removeAttribute("data-community");
    link.className = "";
    const mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = String(index + 1).padStart(2, "0");
    link.append(mark);
    links.append(link);
    index += 1;
  };
  actions.querySelectorAll("a.header-ai").forEach(add);
  for (const [href, label] of [
    ["/account", "Account"],
    ["/pricing", "Plans"],
  ]) {
    if (seen.has(href)) continue;
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    add(link);
  }

  const note = document.createElement("p");
  note.className = "site-nav__note";
  note.innerHTML =
    'Leipzig, Germany · <a href="mailto:signtouplift@gmail.com">signtouplift@gmail.com</a><br>Invite a shop with the code <b>UP-1ED82</b>.';

  panel.append(top, links, note);
  addMenuControls(panel, header);
  document.body.append(panel);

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
  window.matchMedia("(min-width: 901px)").addEventListener?.("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

void translationsReady().then(build);
