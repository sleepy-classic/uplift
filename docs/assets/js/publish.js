// Uplift — one dialog for a name and a public address. The address is checked
// as it is typed, then the site, QR code, share card and three lines arrive.
import { getSession } from "./auth.js?v=1.51.0";
import { getLang } from "./i18n.js?v=1.51.0";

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
    errorShort: "Use at least 3 letters or numbers.", errorWait: "Wait for the address check, then try again.", retryCheck: "Check this name again",
    errorPublish: "The site could not be published just now. Your address is still in the field. Press Put it online to try again.", errorTaken: "That address was taken while you were publishing. Your address is still in the field. Try another name.",
    errorSave: "The site could not be saved just now. Your address is still in the field. Press Put it online to try again.", errorBuild: "That build is no longer here. Your address is still in the field. Build it again or sign in, then publish.",
    errorSession: "Your session has ended. Your address is still in the field. Sign in again, then press Put it online.",
    errorFreeUsed: "Your free published site is already used. Your address is still in the field. Sign in to use your account or pick a paid plan.",
    errorRate: "Too many tries just now. Your address is still in the field. Wait a minute, then press Put it online to try again.",
    errorServer: "Publishing stopped on our side. Your address is still in the field. Press Put it online to try again.",
    errorTimeout: "Publishing took too long to answer. Your address is still in the field. Press Put it online to try again.",
    errorNetwork: "This device cannot reach the publisher. Your address is still in the field. Check the connection, then press Put it online to try again.",
    checkRate: "Too many address checks just now. Your address is still in the field. Wait a minute, then press Check this name again.",
    checkServer: "The address check stopped on our side. Your address is still in the field. Press Check this name again to try again.",
    checkTimeout: "The address check took too long to answer. Your address is still in the field. Press Check this name again to try again.",
    checkNetwork: "This device cannot reach the address check. Your address is still in the field. Check the connection, then press Check this name again.",
    checkSession: "Your session has ended. Your address is still in the field. Sign in again or check this name without an account.",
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
    errorShort: "Nutzen Sie mindestens 3 Buchstaben oder Zahlen.", errorWait: "Warten Sie auf die Adressprüfung und versuchen Sie es erneut.", retryCheck: "Diesen Namen erneut prüfen",
    errorPublish: "Die Website konnte gerade nicht veröffentlicht werden. Ihre Adresse steht noch im Feld. Drücken Sie Online stellen, um es erneut zu versuchen.", errorTaken: "Diese Adresse wurde beim Veröffentlichen belegt. Ihre Adresse steht noch im Feld. Versuchen Sie einen anderen Namen.",
    errorSave: "Die Website konnte gerade nicht gespeichert werden. Ihre Adresse steht noch im Feld. Drücken Sie Online stellen, um es erneut zu versuchen.", errorBuild: "Dieser Bau ist nicht mehr hier. Ihre Adresse steht noch im Feld. Erstellen Sie ihn erneut oder melden Sie sich an und veröffentlichen Sie dann.",
    errorSession: "Ihre Sitzung ist abgelaufen. Ihre Adresse steht noch im Feld. Melden Sie sich erneut an und drücken Sie dann Online stellen.",
    errorFreeUsed: "Ihre kostenlose veröffentlichte Website ist schon verbraucht. Ihre Adresse steht noch im Feld. Melden Sie sich an, um Ihr Konto zu nutzen, oder wählen Sie einen bezahlten Plan.",
    errorRate: "Zu viele Versuche von hier gerade. Ihre Adresse steht noch im Feld. Warten Sie eine Minute und drücken Sie dann Online stellen, um es erneut zu versuchen.",
    errorServer: "Das Veröffentlichen wurde auf unserer Seite gestoppt. Ihre Adresse steht noch im Feld. Drücken Sie Online stellen, um es erneut zu versuchen.",
    errorTimeout: "Das Veröffentlichen hat zu lange nicht geantwortet. Ihre Adresse steht noch im Feld. Drücken Sie Online stellen, um es erneut zu versuchen.",
    errorNetwork: "Dieses Gerät erreicht den Veröffentlichungsdienst nicht. Ihre Adresse steht noch im Feld. Prüfen Sie die Verbindung und drücken Sie dann Online stellen, um es erneut zu versuchen.",
    checkRate: "Zu viele Adressprüfungen von hier gerade. Ihre Adresse steht noch im Feld. Warten Sie eine Minute und drücken Sie dann Diesen Namen erneut prüfen.",
    checkServer: "Die Adressprüfung wurde auf unserer Seite gestoppt. Ihre Adresse steht noch im Feld. Drücken Sie Diesen Namen erneut prüfen, um es erneut zu versuchen.",
    checkTimeout: "Die Adressprüfung hat zu lange nicht geantwortet. Ihre Adresse steht noch im Feld. Drücken Sie Diesen Namen erneut prüfen, um es erneut zu versuchen.",
    checkNetwork: "Dieses Gerät erreicht die Adressprüfung nicht. Ihre Adresse steht noch im Feld. Prüfen Sie die Verbindung und drücken Sie dann Diesen Namen erneut prüfen.",
    checkSession: "Ihre Sitzung ist abgelaufen. Ihre Adresse steht noch im Feld. Melden Sie sich erneut an oder prüfen Sie den Namen ohne Konto.",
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
    errorShort: "Usa al menos 3 letras o números.", errorWait: "Espera la comprobación de la dirección y vuelve a intentarlo.", retryCheck: "Comprobar este nombre otra vez",
    errorPublish: "El sitio no se pudo publicar ahora. Tu dirección sigue en el campo. Pulsa Publicar para intentarlo otra vez.", errorTaken: "Esa dirección se ocupó mientras publicabas. Tu dirección sigue en el campo. Prueba con otro nombre.",
    errorSave: "El sitio no se pudo guardar ahora. Tu dirección sigue en el campo. Pulsa Publicar para intentarlo otra vez.", errorBuild: "Esta creación ya no está aquí. Tu dirección sigue en el campo. Créala de nuevo o inicia sesión y publícala.",
    errorSession: "Tu sesión ha terminado. Tu dirección sigue en el campo. Inicia sesión de nuevo y pulsa Publicar.",
    errorFreeUsed: "Tu sitio publicado gratuito ya se usó. Tu dirección sigue en el campo. Inicia sesión para usar tu cuenta o elige un plan de pago.",
    errorRate: "Demasiados intentos desde aquí ahora mismo. Tu dirección sigue en el campo. Espera un minuto y pulsa Publicar para intentarlo otra vez.",
    errorServer: "La publicación se detuvo por nuestra parte. Tu dirección sigue en el campo. Pulsa Publicar para intentarlo otra vez.",
    errorTimeout: "La publicación tardó demasiado en responder. Tu dirección sigue en el campo. Pulsa Publicar para intentarlo otra vez.",
    errorNetwork: "Este dispositivo no puede conectar con el servicio de publicación. Tu dirección sigue en el campo. Comprueba la conexión y pulsa Publicar para intentarlo otra vez.",
    checkRate: "Demasiadas comprobaciones de dirección desde aquí ahora mismo. Tu dirección sigue en el campo. Espera un minuto y pulsa Comprobar este nombre otra vez.",
    checkServer: "La comprobación de dirección se detuvo por nuestra parte. Tu dirección sigue en el campo. Pulsa Comprobar este nombre otra vez para intentarlo de nuevo.",
    checkTimeout: "La comprobación de dirección tardó demasiado en responder. Tu dirección sigue en el campo. Pulsa Comprobar este nombre otra vez para intentarlo de nuevo.",
    checkNetwork: "Este dispositivo no puede conectar con la comprobación de dirección. Tu dirección sigue en el campo. Comprueba la conexión y pulsa Comprobar este nombre otra vez.",
    checkSession: "Tu sesión ha terminado. Tu dirección sigue en el campo. Inicia sesión de nuevo o comprueba el nombre sin cuenta.",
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
    errorShort: "Utilisez au moins 3 lettres ou chiffres.", errorWait: "Attendez la vérification de l'adresse, puis réessayez.", retryCheck: "Vérifier ce nom à nouveau",
    errorPublish: "Le site n’a pas pu être publié maintenant. Votre adresse est toujours dans le champ. Cliquez sur Mettre en ligne pour réessayer.", errorTaken: "Cette adresse a été prise pendant la publication. Votre adresse est toujours dans le champ. Essayez un autre nom.",
    errorSave: "Le site n’a pas pu être enregistré maintenant. Votre adresse est toujours dans le champ. Cliquez sur Mettre en ligne pour réessayer.", errorBuild: "Cette construction n’est plus là. Votre adresse est toujours dans le champ. Refaites-la ou connectez-vous, puis publiez.",
    errorSession: "Votre session est terminée. Votre adresse est toujours dans le champ. Connectez-vous de nouveau, puis cliquez sur Mettre en ligne.",
    errorFreeUsed: "Votre site publié gratuit est déjà utilisé. Votre adresse est toujours dans le champ. Connectez-vous pour utiliser votre compte ou choisissez un forfait payant.",
    errorRate: "Trop d’essais depuis ici en ce moment. Votre adresse est toujours dans le champ. Attendez une minute, puis cliquez sur Mettre en ligne pour réessayer.",
    errorServer: "La publication s’est arrêtée de notre côté. Votre adresse est toujours dans le champ. Cliquez sur Mettre en ligne pour réessayer.",
    errorTimeout: "La publication a mis trop de temps à répondre. Votre adresse est toujours dans le champ. Cliquez sur Mettre en ligne pour réessayer.",
    errorNetwork: "Cet appareil ne peut pas joindre le service de publication. Votre adresse est toujours dans le champ. Vérifiez la connexion, puis cliquez sur Mettre en ligne pour réessayer.",
    checkRate: "Trop de vérifications d’adresse depuis ici en ce moment. Votre adresse est toujours dans le champ. Attendez une minute, puis cliquez sur Vérifier ce nom à nouveau.",
    checkServer: "La vérification d’adresse s’est arrêtée de notre côté. Votre adresse est toujours dans le champ. Cliquez sur Vérifier ce nom à nouveau pour réessayer.",
    checkTimeout: "La vérification d’adresse a mis trop de temps à répondre. Votre adresse est toujours dans le champ. Cliquez sur Vérifier ce nom à nouveau pour réessayer.",
    checkNetwork: "Cet appareil ne peut pas joindre la vérification d’adresse. Votre adresse est toujours dans le champ. Vérifiez la connexion, puis cliquez sur Vérifier ce nom à nouveau.",
    checkSession: "Votre session est terminée. Votre adresse est toujours dans le champ. Connectez-vous de nouveau ou vérifiez le nom sans compte.",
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
    errorShort: "En az 3 harf veya rakam kullanın.", errorWait: "Adres kontrolünü bekleyip yeniden deneyin.", retryCheck: "Bu adı yeniden kontrol et",
    errorPublish: "Site şu anda yayımlanamadı. Adresiniz hâlâ alanda. Tekrar denemek için Yayınla düğmesine basın.", errorTaken: "Yayınlarken bu adres alındı. Adresiniz hâlâ alanda. Başka bir ad deneyin.",
    errorSave: "Site şu anda kaydedilemedi. Adresiniz hâlâ alanda. Tekrar denemek için Yayınla düğmesine basın.", errorBuild: "Bu kurulum artık burada değil. Adresiniz hâlâ alanda. Yeniden oluşturun veya giriş yapıp yayınlayın.",
    errorSession: "Oturumunuz bitti. Adresiniz hâlâ alanda. Yeniden giriş yapıp Yayınla düğmesine basın.",
    errorFreeUsed: "Ücretsiz yayımlanmış siteniz kullanıldı. Adresiniz hâlâ alanda. Hesabınızı kullanmak için giriş yapın veya ücretli bir plan seçin.",
    errorRate: "Buradan şu anda çok fazla deneme yapıldı. Adresiniz hâlâ alanda. Bir dakika bekleyip tekrar denemek için Yayınla düğmesine basın.",
    errorServer: "Yayınlama bizim tarafımızda durdu. Adresiniz hâlâ alanda. Tekrar denemek için Yayınla düğmesine basın.",
    errorTimeout: "Yayınlama yanıt vermekte çok yavaş kaldı. Adresiniz hâlâ alanda. Tekrar denemek için Yayınla düğmesine basın.",
    errorNetwork: "Bu cihaz yayınlama hizmetine ulaşamıyor. Adresiniz hâlâ alanda. Bağlantınızı kontrol edip tekrar denemek için Yayınla düğmesine basın.",
    checkRate: "Buradan şu anda çok fazla adres kontrolü yapıldı. Adresiniz hâlâ alanda. Bir dakika bekleyip Bu adı yeniden kontrol et düğmesine basın.",
    checkServer: "Adres kontrolü bizim tarafımızda durdu. Adresiniz hâlâ alanda. Tekrar denemek için Bu adı yeniden kontrol et düğmesine basın.",
    checkTimeout: "Adres kontrolü yanıt vermekte çok yavaş kaldı. Adresiniz hâlâ alanda. Tekrar denemek için Bu adı yeniden kontrol et düğmesine basın.",
    checkNetwork: "Bu cihaz adres kontrolüne ulaşamıyor. Adresiniz hâlâ alanda. Bağlantınızı kontrol edip Bu adı yeniden kontrol et düğmesine basın.",
    checkSession: "Oturumunuz bitti. Adresiniz hâlâ alanda. Yeniden giriş yapın veya adı hesapsız kontrol edin.",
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
          <button class="text-button publish-retry" type="button" data-publish-retry hidden>${esc(w.retryCheck)}</button>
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
    retry: dialog.querySelector("[data-publish-retry]"),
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
    els.input.removeAttribute("aria-invalid");
    setError("");
    scheduleCheck();
  });
  els.retry?.addEventListener("click", () => {
    setError("");
    void checkSlug();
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

function setCheck(message, state = "", disabled = true, fieldError = false) {
  if (!els.check) return;
  els.check.textContent = message;
  els.check.dataset.state = state;
  if (els.submit) els.submit.disabled = disabled;
  if (els.input) {
    if (state === "error" && fieldError) els.input.setAttribute("aria-invalid", "true");
    else if (state !== "error") els.input.removeAttribute("aria-invalid");
  }
  if (els.retry) els.retry.hidden = !(state === "error" && !fieldError);
}

function setError(message = "", fieldError = false) {
  if (!els.error) return;
  els.error.textContent = message;
  els.error.hidden = !message;
  if (els.input) {
    if (message && fieldError) els.input.setAttribute("aria-invalid", "true");
    else if (!message || fieldError) els.input.removeAttribute("aria-invalid");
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
  return byReason[payload?.reason] || w.notFree;
}

function checkFieldIssue(payload) {
  return Boolean(payload?.reason);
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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), 15000);
  try {
    const response = await fetch(`${API}?action=check&slug=${encodeURIComponent(slug)}`, {
      headers: { accept: "application/json", "x-uplift-claim": claimKey() },
      credentials: "same-origin",
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (run !== checkRun) return;
    if (response.ok && payload?.ok) {
      ready = true;
      setCheck(payload.reason === "yours" ? w.yoursOk : w.freeOk, "ok", false);
      return;
    }
    if (response.ok && payload && payload.ok === false) {
      ready = false;
      setCheck(checkFailure(payload), "error", true, checkFieldIssue(payload));
      return;
    }
    ready = false;
    const message = response.status === 429 ? w.checkRate
      : response.status === 401 ? w.checkSession
        : w.checkServer;
    setCheck(message, "error", true);
  } catch (error) {
    if (run !== checkRun) return;
    ready = false;
    const timedOut = error?.name === "AbortError" && controller.signal.reason === "timeout";
    setCheck(timedOut ? w.checkTimeout : w.checkNetwork, "error", true);
  } finally {
    clearTimeout(timer);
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
    FREE_USED: w.errorFreeUsed,
    RATE_LIMIT: w.errorRate,
    SERVER: w.errorServer,
    TIMEOUT: w.errorTimeout,
    NETWORK: w.errorNetwork,
  };
  return byCode[String(error?.code || "")] || w.errorPublish;
}

async function publish(event) {
  event.preventDefault();
  const w = words();
  if (els.submit) els.submit.disabled = true;
  setError("");
  const slug = slugify(els.input.value);
  if (!slug || slug.length < 3) {
    setError(w.errorShort, true);
    els.input.setAttribute("aria-invalid", "true");
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (!ready) {
    setError(w.errorWait);
    if (els.submit) els.submit.disabled = false;
    return;
  }
  if (els.submit) els.submit.textContent = w.publishing;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), 45000);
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
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      const fallback = response.status === 429 ? "RATE_LIMIT" : response.status === 401 ? "SESSION" : response.status >= 500 ? "SERVER" : "";
      const failure = new Error(w.errorPublish);
      failure.code = payload?.error?.code || fallback;
      throw failure;
    }
    if (payload.claimKey) store(CLAIM_KEY, payload.claimKey);
    if (els.free && payload.freeSite) {
      els.free.hidden = false;
      els.free.textContent = fill(words().freeUsed, { price: payload.freeSite.price });
    }
    showSuccess(payload);
  } catch (error) {
    let message;
    if (error?.name === "AbortError") message = w.errorTimeout;
    else if (error?.code) message = publishError(error);
    else if (error instanceof TypeError) message = w.errorNetwork;
    else message = w.errorServer;
    setError(message, error?.code === "TAKEN");
    if (els.submit) els.submit.disabled = false;
  } finally {
    clearTimeout(timer);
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
  els.input.removeAttribute("aria-invalid");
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
