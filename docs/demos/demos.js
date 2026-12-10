// Demo sites: two languages, a language memory and honest demo forms.
// Every demo page carries its copy in one JSON block, so this file is shared.
(() => {
  const KEY = "uplift:lang";
  const SHARED = {
    de: {
      "bar.demo": "Eine Demo von Uplift",
      "bar.cta": "Eigene Seite bauen",
      "form.sent": "Demo-Formular: Es wird nichts gesendet.",
    },
    en: {
      "bar.demo": "A demo by Uplift",
      "bar.cta": "Make your own page",
      "form.sent": "Demo form: nothing is sent.",
    },
  };

  const node = document.getElementById("demo-copy");
  let copy = { de: {}, en: {} };
  try {
    copy = JSON.parse(node?.textContent || "{}");
  } catch {
    copy = { de: {}, en: {} };
  }

  const normalize = (value) => (String(value || "").slice(0, 2).toLowerCase() === "en" ? "en" : "de");
  const param = new URLSearchParams(location.search).get("lang");
  let lang = normalize(param || localStorage.getItem(KEY) || document.documentElement.lang);
  if (!localStorage.getItem(KEY)) lang = "de";

  const text = (key) => copy[lang]?.[key] ?? copy.de?.[key] ?? SHARED[lang]?.[key] ?? SHARED.de[key] ?? "";

  function apply() {
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll("[data-copy]")) {
      const value = text(el.getAttribute("data-copy"));
      if (value) el.textContent = value;
    }
    for (const el of document.querySelectorAll("[data-copy-html]")) {
      const value = text(el.getAttribute("data-copy-html"));
      if (value) el.innerHTML = value;
    }
    for (const el of document.querySelectorAll("[data-copy-attr]")) {
      for (const pair of el.getAttribute("data-copy-attr").split(";")) {
        const [attr, key] = pair.split(":").map((part) => part && part.trim());
        const value = key && text(key);
        if (attr && value) el.setAttribute(attr, value);
      }
    }
    for (const button of document.querySelectorAll("[data-lang]")) {
      const active = button.getAttribute("data-lang") === lang;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.querySelector("span").textContent = button.getAttribute("data-lang").toUpperCase();
    }
    if (text("meta.title")) document.title = text("meta.title");
    const desc = document.querySelector('meta[name="description"]');
    if (desc && text("meta.desc")) desc.setAttribute("content", text("meta.desc"));
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* private mode */
    }
  }

  for (const button of document.querySelectorAll("[data-lang]")) {
    button.addEventListener("click", () => {
      lang = normalize(button.getAttribute("data-lang"));
      apply();
    });
  }

  for (const form of document.querySelectorAll("[data-demo-form]")) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const msg = form.querySelector("[data-form-msg]");
      if (msg) {
        msg.textContent = text("form.sent");
        msg.hidden = false;
      }
      form.reset();
    });
  }

  apply();
})();
