// Uplift — one phone menu for every page. It copies the links the page already
// has, so the menu never drifts from the header. Pages with their own
// #site-nav (home, pricing, account) keep it.

const panelId = "site-nav";

function build() {
  const header = document.querySelector(".site-header__inner");
  if (!header || document.getElementById(panelId)) return;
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
  document.body.append(panel);

  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    panel.inert = !open;
    if (open) close.focus({ preventScroll: true });
    else toggle.focus({ preventScroll: true });
  };
  panel.inert = true;
  toggle.addEventListener("click", () => setOpen(true));
  close.addEventListener("click", () => setOpen(false));
  links.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (!document.body.classList.contains("nav-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [close, ...links.querySelectorAll("a")];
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

build();
