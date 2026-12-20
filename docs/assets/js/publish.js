// Uplift — one dialog for a name and a public address. The address is checked
// as it is typed, then the site, QR code, share card and three lines arrive.
import { getSession } from "./auth.js?v=1.50.0";
import { getLang } from "./i18n.js?v=1.50.0";

const API = "/publish/api";
const CLAIM_KEY = "uplift:publish-claim";
let dialog = null;
let dialogLang = "";
let els = null;
let checkTimer = 0;
let checkRun = 0;
let current = null;
let ready = false;

const PUBLISH_WORDS = {
  en: {
    close: "Close", eyebrow: "Put it online", title: "Give it a name.",
    lede: "That is the only question. Your site goes live at a short address under Uplift.",
    addressLabel: "Address", typeName: "Type a name to check it.", checking: "Checking…",
    freeOk: "Free. This address is yours.", yoursOk: "Your address. Publishing again replaces the files here.",
    taken: "That address is taken. Try another name.", reserved: "That address is kept for Uplift. Try another name.",
    rude: "That name is not allowed. Choose a plain, friendly name.", shortName: "Use at least 3 letters or numbers.",
    longName: "Keep the address under 40 characters.", invalidName: "Use letters, numbers and dashes only.",
    notFree: "That address is not free.", noNetwork: "No network. Check the name again when you are back online.",
    anonBefore: "No account? The site stays live for 24 hours. With an account it stays until you take it offline. ",
    accountLink: "Make an account", anonAfter: ".",
    freeFirst: "Your first published site is free.", freeUsed: "Your free site is used. Another published site costs {price}.",
    submit: "Put it online", publishing: "Publishing…", liveEyebrow: "It is live", liveTitle: "Your site is online.",
    version: "Version {version} is live at this address.",
    qrAlt: "QR code for your published site", shareAlt: "Share card for your published site",
    qrDownload: "Download the QR code", shareDownload: "Download the share card",
    offerBefore: "This free site ends in 24 hours. ", offerAfter: " to keep it and see its views.",
    openSite: "Open the site", done: "Done", copy: "Copy", copied: "Copied", short: "Short",
    errorShort: "Use at least 3 letters or numbers.", errorWait: "Wait for the address check, then try again.",
    errorPublish: "The site could not be published. Try again.", errorTaken: "That address is taken. Try another name.",
    errorSave: "The site could not be published. Try again.", errorBuild: "That build is not here any more. Make it again or sign in.",
    errorSession: "Your session has ended. Sign in again.",
  },
  de: {
    close: "Schließen", eyebrow: "Online stellen", title: "Geben Sie ihr einen Namen.",
    lede: "Das ist die einzige Frage. Ihre Website geht unter einer kurzen Adresse bei Uplift online.",
    addressLabel: "Adresse", typeName: "Geben Sie einen Namen ein, um ihn zu prüfen.", checking: "Wird geprüft…",
    freeOk: "Frei. Diese Adresse gehört Ihnen.", yoursOk: "Ihre Adresse. Ein erneutes Veröffentlichen ersetzt die Dateien hier.",
    taken: "Diese Adresse ist belegt. Versuchen Sie einen anderen Namen.", reserved: "Diese Adresse ist für Uplift reserviert. Versuchen Sie einen anderen Namen.",
    rude: "Dieser Name ist nicht erlaubt. Wählen Sie einen schlichten, freundlichen Namen.", shortName: "Nutzen Sie mindestens 3 Buchstaben oder Zahlen.",
    longName: "Die Adresse muss unter 40 Zeichen lang sein.", invalidName: "Nutzen Sie nur Buchstaben, Zahlen und Bindestriche.",
    notFree: "Diese Adresse ist nicht frei.", noNetwork: "Keine Verbindung. Prüfen Sie den Namen erneut, wenn Sie wieder online sind.",
    anonBefore: "Kein Konto? Die Seite bleibt 24 Stunden live. Mit einem Konto bleibt sie live, bis Sie sie offline nehmen. ",
    accountLink: "Konto erstellen", anonAfter: ".",
    freeFirst: "Ihre erste veröffentlichte Website ist kostenlos.", freeUsed: "Ihre kostenlose Website ist verbraucht. Eine weitere veröffentlichte Website kostet {price}.",
    submit: "Online stellen", publishing: "Wird veröffentlicht…", liveEyebrow: "Sie ist live", liveTitle: "Ihre Website ist online.",
    version: "Version {version} ist unter dieser Adresse live.",
    qrAlt: "QR-Code für Ihre veröffentlichte Website", shareAlt: "Teilen-Karte für Ihre veröffentlichte Website",
    qrDownload: "QR-Code herunterladen", shareDownload: "Teilen-Karte herunterladen",
    offerBefore: "Diese kostenlose Website endet in 24 Stunden. ", offerAfter: " um sie zu behalten und ihre Aufrufe zu sehen.",
    openSite: "Website öffnen", done: "Fertig", copy: "Kopieren", copied: "Kopiert", short: "Kurz",
    errorShort: "Nutzen Sie mindestens 3 Buchstaben oder Zahlen.", errorWait: "Warten Sie auf die Adressprüfung und versuchen Sie es erneut.",
    errorPublish: "Die Website konnte nicht veröffentlicht werden. Versuchen Sie es erneut.", errorTaken: "Diese Adresse ist belegt. Versuchen Sie einen anderen Namen.",
    errorSave: "Die Website konnte nicht veröffentlicht werden. Versuchen Sie es erneut.", errorBuild: "Dieser Bau ist nicht mehr hier. Erstellen Sie ihn erneut oder melden Sie sich an.",
    errorSession: "Ihre Sitzung ist abgelaufen. Melden Sie sich erneut an.",
  },
  es: {
    close: "Cerrar", eyebrow: "Publicar", title: "Dale un nombre.",
    lede: "Esa es la única pregunta. Tu sitio sale en una dirección corta dentro de Uplift.",
    addressLabel: "Dirección", typeName: "Escribe un nombre para comprobarlo.", checking: "Comprobando…",
    freeOk: "Libre. Esta dirección es tuya.", yoursOk: "Tu dirección. Publicar de nuevo reemplaza los archivos aquí.",
    taken: "Esa dirección está ocupada. Prueba con otro nombre.", reserved: "Esa dirección está reservada para Uplift. Prueba con otro nombre.",
    rude: "Ese nombre no está permitido. Elige un nombre sencillo y amable.", shortName: "Usa al menos 3 letras o números.",
    longName: "Mantén la dirección por debajo de 40 caracteres.", invalidName: "Usa solo letras, números y guiones.",
    notFree: "Esa dirección no está libre.", noNetwork: "Sin conexión. Comprueba el nombre cuando vuelvas a estar en línea.",
    anonBefore: "¿Sin cuenta? El sitio queda publicado 24 horas. Con una cuenta queda hasta que lo retires. ",
    accountLink: "Crear una cuenta", anonAfter: ".",
    freeFirst: "Tu primer sitio publicado es gratis.", freeUsed: "Tu sitio gratis ya se usó. Otro sitio publicado cuesta {price}.",
    submit: "Publicar", publishing: "Publicando…", liveEyebrow: "Ya está en línea", liveTitle: "Tu sitio está en línea.",
    version: "La versión {version} está en línea en esta dirección.",
    qrAlt: "Código QR de tu sitio publicado", shareAlt: "Tarjeta para compartir tu sitio publicado",
    qrDownload: "Descargar el código QR", shareDownload: "Descargar la tarjeta",
    offerBefore: "Este sitio gratis termina en 24 horas. ", offerAfter: " para conservarlo y ver sus visitas.",
    openSite: "Abrir el sitio", done: "Listo", copy: "Copiar", copied: "Copiado", short: "Corto",
    errorShort: "Usa al menos 3 letras o números.", errorWait: "Espera la comprobación de la dirección y vuelve a intentarlo.",
    errorPublish: "No se pudo publicar el sitio. Inténtalo de nuevo.", errorTaken: "Esa dirección está ocupada. Prueba con otro nombre.",
    errorSave: "No se pudo publicar el sitio. Inténtalo de nuevo.", errorBuild: "Esta creación ya no está aquí. Créala de nuevo o inicia sesión.",
    errorSession: "Tu sesión ha terminado. Inicia sesión de nuevo.",
  },
  fr: {
    close: "Fermer", eyebrow: "Mettre en ligne", title: "Donnez-lui un nom.",
    lede: "C'est la seule question. Votre site sera en ligne à une adresse courte sous Uplift.",
    addressLabel: "Adresse", typeName: "Saisissez un nom pour le vérifier.", checking: "Vérification…",
    freeOk: "Libre. Cette adresse est à vous.", yoursOk: "Votre adresse. Publier à nouveau remplace les fichiers ici.",
    taken: "Cette adresse est prise. Essayez un autre nom.", reserved: "Cette adresse est réservée à Uplift. Essayez un autre nom.",
    rude: "Ce nom n'est pas autorisé. Choisissez un nom simple et aimable.", shortName: "Utilisez au moins 3 lettres ou chiffres.",
    longName: "Gardez l'adresse sous 40 caractères.", invalidName: "Utilisez seulement des lettres, des chiffres et des tirets.",
    notFree: "Cette adresse n'est pas libre.", noNetwork: "Pas de réseau. Vérifiez le nom quand vous serez de nouveau en ligne.",
    anonBefore: "Pas de compte ? Le site reste en ligne 24 heures. Avec un compte, il reste jusqu'à ce que vous le retiriez. ",
    accountLink: "Créer un compte", anonAfter: ".",
    freeFirst: "Votre premier site publié est gratuit.", freeUsed: "Votre site gratuit est utilisé. Un autre site publié coûte {price}.",
    submit: "Mettre en ligne", publishing: "Publication…", liveEyebrow: "C'est en ligne", liveTitle: "Votre site est en ligne.",
    version: "La version {version} est en ligne à cette adresse.",
    qrAlt: "Code QR de votre site publié", shareAlt: "Carte de partage de votre site publié",
    qrDownload: "Télécharger le code QR", shareDownload: "Télécharger la carte de partage",
    offerBefore: "Ce site gratuit se termine dans 24 heures. ", offerAfter: " pour le garder et voir ses visites.",
    openSite: "Ouvrir le site", done: "Terminé", copy: "Copier", copied: "Copié", short: "Court",
    errorShort: "Utilisez au moins 3 lettres ou chiffres.", errorWait: "Attendez la vérification de l'adresse, puis réessayez.",
    errorPublish: "Le site n'a pas pu être publié. Réessayez.", errorTaken: "Cette adresse est prise. Essayez un autre nom.",
    errorSave: "Le site n'a pas pu être publié. Réessayez.", errorBuild: "Cette création n'est plus là. Refaites-la ou connectez-vous.",
    errorSession: "Votre session est terminée. Connectez-vous de nouveau.",
  },
  tr: {
    close: "Kapat", eyebrow: "Yayınla", title: "Ona bir ad verin.",
    lede: "Tek soru bu. Siteniz Uplift altında kısa bir adreste yayına girer.",
    addressLabel: "Adres", typeName: "Kontrol etmek için bir ad yazın.", checking: "Kontrol ediliyor…",
    freeOk: "Boş. Bu adres sizin.", yoursOk: "Sizin adresiniz. Yeniden yayınlamak buradaki dosyaları değiştirir.",
    taken: "Bu adres alınmış. Başka bir ad deneyin.", reserved: "Bu adres Uplift için ayrılmış. Başka bir ad deneyin.",
    rude: "Bu ada izin verilmiyor. Sade, dostça bir ad seçin.", shortName: "En az 3 harf veya rakam kullanın.",
    longName: "Adresi 40 karakterin altında tutun.", invalidName: "Yalnızca harf, rakam ve tire kullanın.",
    notFree: "Bu adres boş değil.", noNetwork: "Bağlantı yok. Tekrar çevrimiçi olduğunuzda adı yeniden kontrol edin.",
    anonBefore: "Hesabınız yok mu? Site 24 saat yayında kalır. Hesapla, siz kaldırana kadar yayında kalır. ",
    accountLink: "Hesap oluştur", anonAfter: ".",
    freeFirst: "İlk yayınlanan siteniz ücretsizdir.", freeUsed: "Ücretsiz siteniz kullanıldı. Başka bir yayınlanan site {price} tutarında.",
    submit: "Yayınla", publishing: "Yayınlanıyor…", liveEyebrow: "Yayında", liveTitle: "Siteniz çevrimiçi.",
    version: "Sürüm {version} bu adreste yayında.",
    qrAlt: "Yayınlanan siteniz için QR kod", shareAlt: "Yayınlanan siteniz için paylaşım kartı",
    qrDownload: "QR kodu indir", shareDownload: "Paylaşım kartını indir",
    offerBefore: "Bu ücretsiz site 24 saat içinde sona erer. ", offerAfter: " sitenizi korumak ve ziyaretlerini görmek için.",
    openSite: "Siteyi aç", done: "Tamam", copy: "Kopyala", copied: "Kopyalandı", short: "Kısa",
    errorShort: "En az 3 harf veya rakam kullanın.", errorWait: "Adres kontrolünü bekleyip yeniden deneyin.",
    errorPublish: "Site yayınlanamadı. Yeniden deneyin.", errorTaken: "Bu adres alınmış. Başka bir ad deneyin.",
    errorSave: "Site yayınlanamadı. Yeniden deneyin.", errorBuild: "Bu kurulum artık burada değil. Yeniden oluşturun veya giriş yapın.",
    errorSession: "Oturumunuz bitti. Yeniden giriş yapın.",
  },
};

function words() {
  return PUBLISH_WORDS[getLang()] || PUBLISH_WORDS.en;
}

function fill(template, values = {}) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));
}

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
  dialogLang = getLang();
  const w = words();
  dialog = document.createElement("dialog");
  dialog.className = "publish-dialog";
  dialog.setAttribute("aria-labelledby", "publish-title");
  dialog.innerHTML = `
    <div class="publish-card">
      <button class="publish-close" type="button" data-publish-close aria-label="${esc(w.close)}">×</button>
      <div data-publish-start>
        <p class="small muted">${esc(w.eyebrow)}</p>
        <h2 class="publish-title" id="publish-title">${esc(w.title)}</h2>
        <p class="publish-lede">${esc(w.lede)}</p>
        <form data-publish-form novalidate>
          <label class="field-label" for="publish-slug">${esc(w.addressLabel)}</label>
          <div class="publish-slug">
            <span aria-hidden="true">/s/</span>
            <input id="publish-slug" name="slug" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" required aria-describedby="publish-check publish-anon publish-error">
          </div>
          <p class="publish-check" id="publish-check" data-publish-check role="status" aria-live="polite">${esc(w.typeName)}</p>
          <p class="publish-anon" id="publish-anon" data-publish-anon>${esc(w.anonBefore)}<a href="/account">${esc(w.accountLink)}</a>${esc(w.anonAfter)}</p>
          <p class="publish-free" data-publish-free hidden></p>
          <button class="btn publish-submit" type="submit" data-publish-submit disabled>${esc(w.submit)}</button>
          <p class="publish-error" id="publish-error" data-publish-error role="alert" hidden></p>
        </form>
      </div>
      <div class="publish-success" data-publish-success hidden>
        <p class="small muted">${esc(w.liveEyebrow)}</p>
        <h2 class="publish-title">${esc(w.liveTitle)}</h2>
        <p class="publish-version small muted" data-publish-version></p>
        <a class="publish-address" data-publish-address target="_blank" rel="noopener"></a>
        <div class="publish-share-grid">
          <figure class="publish-qr">
            <img data-publish-qr alt="${esc(w.qrAlt)}" width="220" height="220">
            <figcaption><a data-publish-qr-download download="uplift-qr.png">${esc(w.qrDownload)}</a></figcaption>
          </figure>
          <figure class="publish-card-image">
            <img data-publish-share alt="${esc(w.shareAlt)}" width="600" height="315">
            <figcaption><a data-publish-share-download download="uplift-share.png">${esc(w.shareDownload)}</a></figcaption>
          </figure>
        </div>
        <div class="publish-lines" data-publish-lines></div>
        <p class="publish-anon-offer" data-publish-offer hidden>${esc(w.offerBefore)}<a href="/account">${esc(w.accountLink)}</a>${esc(w.offerAfter)}</p>
        <div class="publish-success-actions">
          <a class="btn" data-publish-open target="_blank" rel="noopener">${esc(w.openSite)}</a>
          <button class="btn btn--quiet" type="button" data-publish-done>${esc(w.done)}</button>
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
    setError("");
    scheduleCheck();
  });
  els.form.addEventListener("submit", publish);
  els.close.addEventListener("click", close);
  els.done.addEventListener("click", close);
  trapDialogFocus(dialog);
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
  if (els.input) {
    if (message) els.input.setAttribute("aria-invalid", "true");
    else els.input.removeAttribute("aria-invalid");
  }
}

function trapDialogFocus(box) {
  if (!box) return;
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !box.contains(active) || active === box) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !box.contains(active) || active === box) {
      event.preventDefault();
      first.focus();
    }
  });
}

function checkFailure(payload) {
  const w = words();
  const byReason = {
    taken: w.taken,
    reserved: w.reserved,
    rude: w.rude,
    short: w.shortName,
    long: w.longName,
    invalid: w.invalidName,
  };
  return byReason[payload?.reason] || payload?.message || w.notFree;
}

async function checkSlug() {
  const w = words();
  const slug = slugify(els.input.value);
  if (!slug) {
    setCheck(w.typeName, "", true);
    return;
  }
  const run = ++checkRun;
  setCheck(w.checking, "checking", true);
  try {
    const response = await fetch(`${API}?action=check&slug=${encodeURIComponent(slug)}`, {
      headers: { accept: "application/json", "x-uplift-claim": claimKey() },
      credentials: "same-origin",
    });
    const payload = await response.json();
    if (run !== checkRun) return;
    if (payload?.ok) {
      ready = true;
      setCheck(payload.reason === "yours" ? w.yoursOk : w.freeOk, "ok", false);
    } else {
      ready = false;
      setCheck(checkFailure(payload), "error", true);
    }
  } catch {
    if (run !== checkRun) return;
    ready = false;
    setCheck(w.noNetwork, "error", true);
  }
}

function scheduleCheck() {
  clearTimeout(checkTimer);
  checkRun += 1;
  ready = false;
  setCheck(words().checking, "checking", true);
  checkTimer = setTimeout(() => void checkSlug(), 260);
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
  button.textContent = words().copy;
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
    button.textContent = words().copied;
    setTimeout(() => {
      button.textContent = words().copy;
    }, 1600);
  });
  row.append(title, value, button);
  return row;
}

function showSuccess(payload) {
  if (!payload?.site) return;
  const w = words();
  const site = payload.site;
  els.start.hidden = true;
  els.success.hidden = false;
  els.version.textContent = fill(w.version, { version: site.version });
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
    lineNode(w.short, payload.lines?.short || ""),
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
  document.dispatchEvent(new CustomEvent("uplift:published", { detail: payload }));
}

function publishError(error) {
  const w = words();
  const byCode = {
    TAKEN: w.errorTaken,
    SAVE: w.errorSave,
    BUILD: w.errorBuild,
    SESSION: w.errorSession,
  };
  return byCode[String(error?.code || "")] || error?.message || w.errorPublish;
}

async function publish(event) {
  event.preventDefault();
  const w = words();
  if (els.submit) els.submit.disabled = true;
  setError("");
  const slug = slugify(els.input.value);
  if (!slug || slug.length < 3) {
    setError(w.errorShort);
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (!ready) {
    setError(w.errorWait);
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (els.submit) els.submit.textContent = w.publishing;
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
      const failure = new Error(payload?.error?.message || words().errorPublish);
      failure.code = payload?.error?.code || "";
      throw failure;
    }
    if (payload.claimKey) store(CLAIM_KEY, payload.claimKey);
    if (els.free && payload.freeSite) {
      els.free.hidden = false;
      els.free.textContent = fill(words().freeUsed, { price: payload.freeSite.price });
    }
    showSuccess(payload);
  } catch (error) {
    setError(publishError(error));
    if (els.submit) els.submit.disabled = false;
  } finally {
    if (els.submit) els.submit.textContent = words().submit;
  }
}

function close() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

export function openPublish(options = {}) {
  if (dialog && dialogLang !== getLang()) {
    dialog.remove();
    dialog = null;
    els = null;
  }
  if (!dialog) buildDialog();
  const w = words();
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
  setCheck(suggestion ? w.checking : w.typeName, "", true);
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
        ? words().freeFirst
        : fill(words().freeUsed, { price: free.price });
    } catch {
      /* the publish call still answers */
    }
  }).catch(() => {});
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  setTimeout(() => {
    els.input.focus();
    els.input.select();
    if (suggestion) void checkSlug();
  }, 40);
}
