// Uplift — one dialog for a name and a public address. The address is checked
// as it is typed, then the site, QR code, share card and three lines arrive.
import { getSession } from "./auth.js?v=1.49.0";

const API = "/publish/api";
const CLAIM_KEY = "uplift:publish-claim";
let dialog = null;
let els = null;
let checkTimer = 0;
let checkRun = 0;
let current = null;
let ready = false;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function slugify(value) {
  return String(value ?? "")
    .replace(/ä/gi, "ae")
    .replace(/ö/gi, "oe")
    .replace(/ü/gi, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function store(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Private windows can refuse storage. The dialog still works.
  }
}

function load(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function claimKey() {
  let key = load(CLAIM_KEY);
  if (!key) {
    key = [...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    store(CLAIM_KEY, key);
  }
  return key;
}

function buildDialog() {
  if (dialog) return;
  dialog = document.createElement("dialog");
  dialog.className = "publish-dialog";
  dialog.setAttribute("aria-labelledby", "publish-title");
  dialog.innerHTML = `
    <div class="publish-card">
      <button class="publish-close" type="button" data-publish-close aria-label="Close">×</button>
      <div data-publish-start>
        <p class="small muted">Put it online</p>
        <h2 class="publish-title" id="publish-title">Give it a name.</h2>
        <p class="publish-lede">That is the only question. Your site goes live at a short address under Uplift.</p>
        <form data-publish-form novalidate>
          <label class="field-label" for="publish-slug">Address</label>
          <div class="publish-slug">
            <span aria-hidden="true">/s/</span>
            <input id="publish-slug" name="slug" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" required aria-describedby="publish-check publish-anon">
          </div>
          <p class="publish-check" id="publish-check" data-publish-check role="status" aria-live="polite">Type a name to check it.</p>
          <p class="publish-anon" id="publish-anon" data-publish-anon>No account? The site stays live for 24 hours. With an account it stays until you take it offline. <a href="/account">Make an account</a>.</p>
          <p class="publish-free" data-publish-free hidden></p>
          <button class="btn publish-submit" type="submit" data-publish-submit disabled>Put it online</button>
          <p class="publish-error" data-publish-error role="alert" hidden></p>
        </form>
      </div>
      <div class="publish-success" data-publish-success hidden>
        <p class="small muted">It is live</p>
        <h2 class="publish-title">Your site is online.</h2>
        <p class="publish-version small muted" data-publish-version></p>
        <a class="publish-address" data-publish-address target="_blank" rel="noopener"></a>
        <div class="publish-share-grid">
          <figure class="publish-qr">
            <img data-publish-qr alt="QR code for your published site" width="220" height="220">
            <figcaption><a data-publish-qr-download download="uplift-qr.png">Download the QR code</a></figcaption>
          </figure>
          <figure class="publish-card-image">
            <img data-publish-share alt="Share card for your published site" width="600" height="315">
            <figcaption><a data-publish-share-download download="uplift-share.png">Download the share card</a></figcaption>
          </figure>
        </div>
        <div class="publish-lines" data-publish-lines></div>
        <p class="publish-anon-offer" data-publish-offer hidden>This free site ends in 24 hours. <a href="/account">Make an account</a> to keep it and see its views.</p>
        <div class="publish-success-actions">
          <a class="btn" data-publish-open target="_blank" rel="noopener">Open the site</a>
          <button class="btn btn--quiet" type="button" data-publish-done>Done</button>
        </div>
      </div>
    </div>`;
  document.body.append(dialog);
  els = {
    start: dialog.querySelector("[data-publish-start]"),
    success: dialog.querySelector("[data-publish-success]"),
    form: dialog.querySelector("[data-publish-form]"),
    input: dialog.querySelector("#publish-slug"),
    check: dialog.querySelector("[data-publish-check]"),
    anon: dialog.querySelector("[data-publish-anon]"),
    free: dialog.querySelector("[data-publish-free]"),
    submit: dialog.querySelector("[data-publish-submit]"),
    error: dialog.querySelector("[data-publish-error]"),
    close: dialog.querySelector("[data-publish-close]"),
    done: dialog.querySelector("[data-publish-done]"),
    version: dialog.querySelector("[data-publish-version]"),
    address: dialog.querySelector("[data-publish-address]"),
    qr: dialog.querySelector("[data-publish-qr]"),
    qrDownload: dialog.querySelector("[data-publish-qr-download]"),
    share: dialog.querySelector("[data-publish-share]"),
    shareDownload: dialog.querySelector("[data-publish-share-download]"),
    lines: dialog.querySelector("[data-publish-lines]"),
    offer: dialog.querySelector("[data-publish-offer]"),
    open: dialog.querySelector("[data-publish-open]"),
  };
  els.input.addEventListener("input", () => {
    els.input.value = slugify(els.input.value);
    scheduleCheck();
  });
  els.form.addEventListener("submit", publish);
  els.close.addEventListener("click", close);
  els.done.addEventListener("click", close);
  dialog.addEventListener("close", () => {
    current = null;
    ready = false;
  });
}

function setCheck(message, state = "", disabled = true) {
  if (!els.check) return;
  els.check.textContent = message;
  els.check.dataset.state = state;
  if (els.submit) els.submit.disabled = disabled;
}

function setError(message = "") {
  if (!els.error) return;
  els.error.textContent = message;
  els.error.hidden = !message;
}

async function checkSlug() {
  const slug = slugify(els.input.value);
  if (!slug) {
    setCheck("Type a name to check it.", "", true);
    return;
  }
  const run = ++checkRun;
  setCheck("Checking…", "checking", true);
  try {
    const response = await fetch(`${API}?action=check&slug=${encodeURIComponent(slug)}`, {
      headers: { accept: "application/json", "x-uplift-claim": claimKey() },
      credentials: "same-origin",
    });
    const payload = await response.json();
    if (run !== checkRun) return;
    if (payload?.ok) {
      ready = true;
      setCheck(payload.reason === "yours" ? "Your address. Publishing again replaces the files here." : "Free. This address is yours.", "ok", false);
    } else {
      ready = false;
      setCheck(payload?.message || "That address is not free.", "error", true);
    }
  } catch {
    if (run !== checkRun) return;
    ready = false;
    setCheck("No network. Check the name again when you are back online.", "error", true);
  }
}

function scheduleCheck() {
  window.clearTimeout(checkTimer);
  checkRun += 1;
  ready = false;
  checkTimer = window.setTimeout(() => void checkSlug(), 260);
}

function lineNode(label, text) {
  const row = document.createElement("div");
  row.className = "publish-line";
  const title = document.createElement("span");
  title.className = "publish-line__label";
  title.textContent = label;
  const value = document.createElement("p");
  value.className = "publish-line__text";
  value.textContent = text;
  const button = document.createElement("button");
  button.className = "publish-copy";
  button.type = "button";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.append(box);
      box.select();
      copied = document.execCommand("copy");
      box.remove();
    }
    if (!copied) return;
    button.textContent = "Copied";
    window.setTimeout(() => {
      button.textContent = "Copy";
    }, 1600);
  });
  row.append(title, value, button);
  return row;
}

function showSuccess(payload) {
  if (!payload?.site) return;
  const site = payload.site;
  els.start.hidden = true;
  els.success.hidden = false;
  els.version.textContent = `Version ${site.version} is live at this address.`;
  els.address.href = site.address;
  els.address.textContent = site.address;
  els.open.href = site.address;
  const stamp = `?v=${Date.now()}`;
  els.qr.src = `${site.address}/qr.png${stamp}`;
  els.qrDownload.href = `${site.address}/qr.png${stamp}`;
  els.share.src = `${site.address}/share.png${stamp}`;
  els.shareDownload.href = `${site.address}/share.png${stamp}`;
  els.lines.replaceChildren(
    lineNode("WhatsApp", payload.lines?.whatsapp || ""),
    lineNode("Instagram", payload.lines?.instagram || ""),
    lineNode("Short", payload.lines?.short || ""),
  );
  if (payload.anon) {
    els.offer.hidden = false;
    els.anon.hidden = true;
    store(`uplift:publish:${current?.buildId || "last"}`, site.slug);
    store("uplift:publish:last", site.slug);
  } else {
    els.offer.hidden = true;
    store(`uplift:publish:${current?.buildId || "last"}`, site.slug);
  }
  els.done.focus({ preventScroll: true });
}

async function publish(event) {
  event.preventDefault();
  if (els.submit) els.submit.disabled = true;
  setError("");
  const slug = slugify(els.input.value);
  if (!slug || slug.length < 3) {
    setError("Use at least 3 letters or numbers.");
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (!ready) {
    setError("Wait for the address check, then try again.");
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (els.submit) els.submit.textContent = "Publishing…";
  try {
    const session = await getSession();
    const headers = {
      accept: "application/json",
      "content-type": "application/json",
      "x-uplift-claim": claimKey(),
    };
    if (session?.access_token) headers.authorization = `Bearer ${session.access_token}`;
    const body = { slug, ...(current?.buildId ? { buildId: current.buildId, version: current.version } : {}) };
    if (current?.html) body.html = current.html;
    if (current?.brief) body.brief = current.brief;
    if (current?.host) body.host = current.host;
    const response = await fetch(`${API}?action=publish`, {
      method: "POST",
      headers,
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok || !payload?.ok) {
      throw new Error(payload?.error?.message || "The site could not be published. Try again.");
    }
    if (payload.claimKey) store(CLAIM_KEY, payload.claimKey);
    if (els.free && payload.freeSite) {
      els.free.hidden = false;
      els.free.textContent = `Your free site is used. Another published site costs ${payload.freeSite.price}.`;
    }
    showSuccess(payload);
  } catch (error) {
    setError(error?.message || "The site could not be published. Try again.");
    if (els.submit) els.submit.disabled = false;
  } finally {
    if (els.submit) els.submit.textContent = "Put it online";
  }
}

function close() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

export function openPublish(options = {}) {
  buildDialog();
  current = options;
  const saved = load(`uplift:publish:${options.buildId || "last"}`);
  const suggestion = saved || slugify(options.suggested || options.title || "my-site");
  els.start.hidden = false;
  els.success.hidden = true;
  els.input.value = suggestion;
  els.input.disabled = false;
  els.anon.hidden = false;
  els.offer.hidden = true;
  ready = false;
  setError("");
  setCheck(suggestion ? "Checking…" : "Type a name to check it.", "", true);
  if (els.free) els.free.hidden = true;
  void getSession().then(async (session) => {
    if (!session?.access_token) return;
    if (els.anon) els.anon.hidden = true;
    try {
      const response = await fetch(`${API}?action=free-site`, {
        headers: { authorization: `Bearer ${session.access_token}`, accept: "application/json" },
        credentials: "same-origin",
      });
      const payload = await response.json().catch(() => null);
      const free = payload?.freeSite;
      if (!free || free.supported === false || !els.free) return;
      els.free.hidden = false;
      els.free.textContent = free.available
        ? "Your first published site is free."
        : `Your free site is used. Another published site costs ${free.price}.`;
    } catch {
      /* the publish call still answers */
    }
  }).catch(() => {});
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  window.setTimeout(() => {
    els.input.focus();
    els.input.select();
    if (suggestion) void checkSlug();
  }, 40);
}
