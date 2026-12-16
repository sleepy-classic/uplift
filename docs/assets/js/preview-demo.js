// Uplift — example content for a thin preview page.
// This module only adds labelled sample sections to the preview iframe. The
// real audit, score, findings, download and share use the untouched HTML.
// Pure functions, so the tests can read every branch in Node.

export const THIN_WORDS = 120;

export const DEMO_WORDS = {
  en: {
    tag: "Example content",
    note: "Example content added by Uplift so you can judge the design. It is not from your page and is not in your score.",
    heroEyebrow: "Example content",
    heroTitle: "A clear first screen for your business",
    heroText: "This example hero shows how a headline, a short line and one clear button feel on a phone and on a desk. Your real words stay in the findings and the score.",
    heroAction: "Example button",
    aboutTitle: "About this example",
    aboutText: "This strip shows how a short introduction sits on the page. It is sample text for the preview only.",
    cardsTitle: "Three example cards",
    card1Title: "Example service one",
    card1Text: "A short line about a service, with room for a price or one clear benefit.",
    card1Meta: "from €19 (example)",
    card2Title: "Example service two",
    card2Text: "A second card shows how offers line up on phone and desktop screens.",
    card2Meta: "from €29 (example)",
    card3Title: "Example service three",
    card3Text: "A third card shows the rhythm of the grid and the glass hover state.",
    card3Meta: "from €39 (example)",
    pricesTitle: "Example prices",
    pricesLine1: "Example item one — €12",
    pricesLine2: "Example item two — €24",
    pricesLine3: "Example item three — €36",
    pricesNote: "Sample prices for the preview only.",
    hoursTitle: "Example opening hours",
    hoursLine1: "Monday to Friday — 9:00 to 18:00",
    hoursLine2: "Saturday — 10:00 to 14:00",
    hoursLine3: "Sunday — closed",
    hoursNote: "Sample hours for the preview only.",
    button: "Example button",
    footerTitle: "Example footer",
    footerText: "Example content for the preview. Your original words and links stay on the page above and in your real result.",
  },
  de: {
    tag: "Beispielinhalt",
    note: "Beispielinhalt von Uplift, damit Sie das Design beurteilen können. Er stammt nicht von Ihrer Seite und zählt nicht zum Ergebnis.",
    heroEyebrow: "Beispielinhalt",
    heroTitle: "Ein klarer erster Bildschirm für Ihr Geschäft",
    heroText: "Dieser Beispielbereich zeigt, wie eine Überschrift, ein kurzer Satz und ein klarer Knopf auf dem Telefon und am Rechner wirken. Ihre echten Worte bleiben in den Befunden und im Ergebnis.",
    heroAction: "Beispielknopf",
    aboutTitle: "Über dieses Beispiel",
    aboutText: "Dieser Streifen zeigt, wie eine kurze Einführung auf der Seite sitzt. Es ist nur Beispieltext für die Vorschau.",
    cardsTitle: "Drei Beispielkarten",
    card1Title: "Beispielleistung eins",
    card1Text: "Ein kurzer Satz zu einer Leistung, mit Platz für einen Preis oder einen klaren Vorteil.",
    card1Meta: "ab 19 € (Beispiel)",
    card2Title: "Beispielleistung zwei",
    card2Text: "Eine zweite Karte zeigt, wie Angebote auf dem Telefon und am Rechner stehen.",
    card2Meta: "ab 29 € (Beispiel)",
    card3Title: "Beispielleistung drei",
    card3Text: "Eine dritte Karte zeigt den Rhythmus des Rasters und den Glas-Effekt beim Berühren.",
    card3Meta: "ab 39 € (Beispiel)",
    pricesTitle: "Beispielpreise",
    pricesLine1: "Beispielartikel eins — 12 €",
    pricesLine2: "Beispielartikel zwei — 24 €",
    pricesLine3: "Beispielartikel drei — 36 €",
    pricesNote: "Beispielpreise nur für die Vorschau.",
    hoursTitle: "Beispiel-Öffnungszeiten",
    hoursLine1: "Montag bis Freitag — 9:00 bis 18:00",
    hoursLine2: "Samstag — 10:00 bis 14:00",
    hoursLine3: "Sonntag — geschlossen",
    hoursNote: "Beispielzeiten nur für die Vorschau.",
    button: "Beispielknopf",
    footerTitle: "Beispiel-Fußzeile",
    footerText: "Beispielinhalt für die Vorschau. Ihre ursprünglichen Worte und Links stehen oben auf der Seite und in Ihrem echten Ergebnis.",
  },
  es: {
    tag: "Contenido de ejemplo",
    note: "Contenido de ejemplo añadido por Uplift para que juzgues el diseño. No viene de tu página y no cuenta en tu resultado.",
    heroEyebrow: "Contenido de ejemplo",
    heroTitle: "Una primera pantalla clara para tu negocio",
    heroText: "Esta portada de ejemplo muestra cómo se ven un titular, una línea corta y un botón claro en el móvil y en el ordenador. Tus palabras reales siguen en los hallazgos y en la puntuación.",
    heroAction: "Botón de ejemplo",
    aboutTitle: "Sobre este ejemplo",
    aboutText: "Esta franja muestra cómo queda una presentación breve en la página. Es solo texto de ejemplo para la vista previa.",
    cardsTitle: "Tres tarjetas de ejemplo",
    card1Title: "Servicio de ejemplo uno",
    card1Text: "Una línea corta sobre un servicio, con sitio para un precio o un beneficio claro.",
    card1Meta: "desde 19 € (ejemplo)",
    card2Title: "Servicio de ejemplo dos",
    card2Text: "Una segunda tarjeta muestra cómo se alinean las ofertas en el móvil y en el ordenador.",
    card2Meta: "desde 29 € (ejemplo)",
    card3Title: "Servicio de ejemplo tres",
    card3Text: "Una tercera tarjeta muestra el ritmo de la cuadrícula y el efecto de cristal al pasar el cursor.",
    card3Meta: "desde 39 € (ejemplo)",
    pricesTitle: "Precios de ejemplo",
    pricesLine1: "Artículo de ejemplo uno — 12 €",
    pricesLine2: "Artículo de ejemplo dos — 24 €",
    pricesLine3: "Artículo de ejemplo tres — 36 €",
    pricesNote: "Precios de muestra solo para la vista previa.",
    hoursTitle: "Horario de ejemplo",
    hoursLine1: "Lunes a viernes — 9:00 a 18:00",
    hoursLine2: "Sábado — 10:00 a 14:00",
    hoursLine3: "Domingo — cerrado",
    hoursNote: "Horario de muestra solo para la vista previa.",
    button: "Botón de ejemplo",
    footerTitle: "Pie de ejemplo",
    footerText: "Contenido de ejemplo para la vista previa. Tus palabras y enlaces originales siguen arriba en la página y en tu resultado real.",
  },
  fr: {
    tag: "Contenu d’exemple",
    note: "Contenu d’exemple ajouté par Uplift pour juger le design. Il ne vient pas de votre page et ne compte pas dans votre résultat.",
    heroEyebrow: "Contenu d’exemple",
    heroTitle: "Un premier écran clair pour votre activité",
    heroText: "Cet exemple de haut de page montre un titre, une ligne courte et un bouton clair sur téléphone et sur ordinateur. Vos vrais mots restent dans les constats et dans le score.",
    heroAction: "Bouton d’exemple",
    aboutTitle: "À propos de cet exemple",
    aboutText: "Cette bande montre comment une courte présentation trouve sa place sur la page. C’est seulement un texte d’exemple pour l’aperçu.",
    cardsTitle: "Trois cartes d’exemple",
    card1Title: "Service d’exemple un",
    card1Text: "Une ligne courte sur un service, avec la place pour un prix ou un avantage clair.",
    card1Meta: "dès 19 € (exemple)",
    card2Title: "Service d’exemple deux",
    card2Text: "Une deuxième carte montre comment les offres s’alignent sur téléphone et sur ordinateur.",
    card2Meta: "dès 29 € (exemple)",
    card3Title: "Service d’exemple trois",
    card3Text: "Une troisième carte montre le rythme de la grille et l’effet verre au survol.",
    card3Meta: "dès 39 € (exemple)",
    pricesTitle: "Prix d’exemple",
    pricesLine1: "Article d’exemple un — 12 €",
    pricesLine2: "Article d’exemple deux — 24 €",
    pricesLine3: "Article d’exemple trois — 36 €",
    pricesNote: "Prix d’exemple pour l’aperçu seulement.",
    hoursTitle: "Horaires d’exemple",
    hoursLine1: "Lundi au vendredi — 9:00 à 18:00",
    hoursLine2: "Samedi — 10:00 à 14:00",
    hoursLine3: "Dimanche — fermé",
    hoursNote: "Horaires d’exemple pour l’aperçu seulement.",
    button: "Bouton d’exemple",
    footerTitle: "Pied de page d’exemple",
    footerText: "Contenu d’exemple pour l’aperçu. Vos mots et liens d’origine restent en haut de la page et dans votre vrai résultat.",
  },
  tr: {
    tag: "Örnek içerik",
    note: "Tasarımı değerlendirebilmeniz için Uplift’in eklediği örnek içerik. Sizin sayfanızdan gelmez ve puanınıza girmez.",
    heroEyebrow: "Örnek içerik",
    heroTitle: "İşletmeniz için net bir ilk ekran",
    heroText: "Bu örnek giriş bölümü, bir başlığın, kısa bir satırın ve net bir düğmenin telefonda ve bilgisayarda nasıl göründüğünü gösterir. Gerçek kelimeleriniz bulgularda ve puanda kalır.",
    heroAction: "Örnek düğme",
    aboutTitle: "Bu örnek hakkında",
    aboutText: "Bu şerit, kısa bir tanıtımın sayfada nasıl durduğunu gösterir. Yalnızca önizleme için örnek metindir.",
    cardsTitle: "Üç örnek kart",
    card1Title: "Örnek hizmet bir",
    card1Text: "Bir hizmet hakkında kısa bir satır; fiyat ya da net bir fayda için yer bırakır.",
    card1Meta: "19 €’dan başlayan (örnek)",
    card2Title: "Örnek hizmet iki",
    card2Text: "İkinci bir kart, tekliflerin telefonda ve bilgisayarda nasıl hizalandığını gösterir.",
    card2Meta: "29 €’dan başlayan (örnek)",
    card3Title: "Örnek hizmet üç",
    card3Text: "Üçüncü bir kart, ızgaranın ritmini ve üzerine gelince cam efektini gösterir.",
    card3Meta: "39 €’dan başlayan (örnek)",
    pricesTitle: "Örnek fiyatlar",
    pricesLine1: "Örnek ürün bir — 12 €",
    pricesLine2: "Örnek ürün iki — 24 €",
    pricesLine3: "Örnek ürün üç — 36 €",
    pricesNote: "Yalnızca önizleme için örnek fiyatlar.",
    hoursTitle: "Örnek açılış saatleri",
    hoursLine1: "Pazartesi - Cuma — 9:00 - 18:00",
    hoursLine2: "Cumartesi — 10:00 - 14:00",
    hoursLine3: "Pazar — kapalı",
    hoursNote: "Yalnızca önizleme için örnek saatler.",
    button: "Örnek düğme",
    footerTitle: "Örnek alt bilgi",
    footerText: "Önizleme için örnek içerik. Özgün kelimeleriniz ve bağlantılarınız sayfanın üstünde ve gerçek sonucunuzda kalır.",
  },
};

export function demoWords(lang = "en") {
  const key = String(lang || "en").slice(0, 2).toLowerCase();
  return DEMO_WORDS[key] || DEMO_WORDS.en;
}

/**
 * True when the audited page had very little real text.
 * Accepts an audit result or an upgrade payload.
 */
export function isThinAudit(data) {
  const words = Number(data?.before?.metrics?.words ?? data?.metrics?.words ?? data?.words);
  if (Number.isFinite(words)) return words < THIN_WORDS;
  const findings = Array.isArray(data?.findings) ? data.findings : Array.isArray(data?.before?.findings) ? data.before.findings : [];
  return findings.some((finding) => finding?.id === "thin-content");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const DEMO_CSS = `
.uplift-demo{--ud-bg:var(--bg,#0d1117);--ud-surface:var(--surface,#161b22);--ud-ink:var(--ink,#f6f8fa);--ud-muted:var(--muted,#b8c0c8);--ud-accent:var(--accent,#6aa9ff);--ud-accent-ink:var(--accent-ink,#08101b);--ud-line:var(--line,rgba(255,255,255,.16));--ud-glass:var(--glass,rgba(255,255,255,.07));--ud-panel:var(--panel-tint,rgba(7,8,10,.8));--ud-glass-line:var(--glass-line,rgba(255,255,255,.24));--ud-radius:var(--card-r,22px);color:var(--ud-ink);padding:clamp(40px,7vw,84px) 0;border-top:1px solid var(--ud-line);position:relative}
.uplift-demo__wrap{width:min(1180px,100%);margin-inline:auto;padding-inline:clamp(18px,4vw,40px);display:grid;gap:clamp(22px,4vw,40px)}
.uplift-demo__note{margin:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 14px;border:1px dashed var(--ud-glass-line);border-radius:999px;background:linear-gradient(var(--ud-glass),var(--ud-glass)),var(--ud-panel);color:var(--ud-muted);font:500 .82rem/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.uplift-demo__tag{display:inline-flex;align-items:center;min-height:26px;padding:2px 10px;border-radius:999px;background:var(--ud-accent);color:var(--ud-accent-ink);font:700 .7rem/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;width:max-content}
.uplift-demo__block{display:grid;gap:14px;animation:uplift-demo-in .55s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i,0)*80ms)}
.uplift-demo__block h2,.uplift-demo__hero h2{margin:0;font-family:var(--display,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);font-weight:var(--display-weight,600);line-height:1.05;letter-spacing:-.03em;font-size:clamp(1.6rem,3.6vw,2.5rem)}
.uplift-demo__block h3{margin:0;font:650 1.08rem/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.uplift-demo__block p{margin:0;color:var(--ud-muted)}
.uplift-demo__hero{display:grid;gap:14px;padding:clamp(22px,4vw,38px);border:1px solid var(--ud-glass-line);border-radius:calc(var(--ud-radius) + 6px);background:linear-gradient(135deg,var(--ud-glass),transparent 70%),var(--ud-panel);backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);animation:uplift-demo-in .55s cubic-bezier(.2,.7,.2,1) both}
.uplift-demo__about{display:grid;gap:12px;padding:clamp(18px,3vw,28px);border-left:3px solid var(--ud-accent);border-radius:var(--ud-radius);background:linear-gradient(180deg,var(--ud-glass),transparent),var(--ud-panel)}
.uplift-demo__actions{display:flex;flex-wrap:wrap;gap:10px}
.uplift-demo__btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 20px;border:1px solid var(--ud-accent);border-radius:var(--btn-r,999px);background:var(--ud-accent);color:var(--ud-accent-ink);font:700 .9rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer;box-shadow:0 12px 32px color-mix(in srgb,var(--ud-accent) 28%,transparent);transition:transform .18s ease,filter .18s ease,box-shadow .18s ease}
.uplift-demo__btn:hover{filter:brightness(1.06);transform:translateY(-1px)}
.uplift-demo__btn:active,.uplift-demo__btn.is-uplift-pressed{transform:translateY(1px) scale(.98);filter:brightness(.94)}
.uplift-demo__cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}
.uplift-demo__card{display:grid;gap:10px;align-content:start;padding:20px;border:1px solid var(--ud-glass-line);border-radius:var(--ud-radius);background:linear-gradient(180deg,color-mix(in srgb,var(--ud-surface) 72%,transparent),color-mix(in srgb,var(--ud-surface) 42%,transparent)),var(--ud-panel);backdrop-filter:blur(16px) saturate(1.15);-webkit-backdrop-filter:blur(16px) saturate(1.15);box-shadow:0 18px 44px color-mix(in srgb,var(--ud-bg) 42%,transparent);transition:transform .22s ease,border-color .22s ease,box-shadow .22s ease;outline:none}
.uplift-demo__card:hover,.uplift-demo__card:focus-visible{transform:translateY(-4px);border-color:var(--ud-accent);box-shadow:0 24px 56px color-mix(in srgb,var(--ud-accent) 22%,transparent)}
.uplift-demo__card strong{font:700 .92rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ud-accent)}
.uplift-demo__facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.uplift-demo__fact{display:grid;gap:8px;align-content:start;padding:20px;border:1px solid var(--ud-glass-line);border-radius:var(--ud-radius);background:linear-gradient(var(--ud-glass),var(--ud-glass)),var(--ud-panel);transition:border-color .22s ease,transform .22s ease}
.uplift-demo__fact:hover{transform:translateY(-3px);border-color:var(--ud-accent)}
.uplift-demo__small{font-size:.78rem;color:var(--ud-muted)}
.uplift-demo__footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 18px;padding:22px clamp(18px,4vw,40px);border-top:1px solid var(--ud-line);color:var(--ud-muted);font:500 .82rem/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
@keyframes uplift-demo-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.uplift-demo__block,.uplift-demo__hero{animation:none}.uplift-demo__btn,.uplift-demo__card,.uplift-demo__fact{transition:none}}
`;

// Small CSS block that result.js adds to the preview document. It gives CSS-only
// hover and press feedback and smooth anchor scrolling in every preview.
export const PREVIEW_INTERACTIVE_CSS = `
html{scroll-behavior:smooth}
button,.btn,.offer-link,a{transition:transform .14s ease,filter .14s ease,background-color .2s ease,border-color .2s ease,color .2s ease}
button.is-uplift-pressed,.btn.is-uplift-pressed,a.is-uplift-pressed,.uplift-preview-pressed{transform:scale(.97)!important;filter:brightness(.93)!important}
.offer-card,.blog-card,.review-card,.fact,.shop-card,.gallery figure,[data-tilt]{transition:transform .22s ease,border-color .22s ease,box-shadow .22s ease}
.offer-card:hover,.blog-card:hover,.review-card:hover,.fact:hover,.shop-card:hover,.gallery figure:hover,[data-tilt]:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--accent,currentColor) 60%,transparent);box-shadow:0 20px 46px color-mix(in srgb,var(--accent,currentColor) 22%,transparent)}
.nav[data-open],.nav.is-open{display:flex!important}
.nav[data-open] a{animation:uplift-menu-in .22s ease both}
@keyframes uplift-menu-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}button,.btn,.offer-link,a,.offer-card,.blog-card,.review-card,.fact,.shop-card,.gallery figure,[data-tilt]{transition:none!important}.nav[data-open] a{animation:none}}
`;

function demoBlock(w) {
  return `<section class="uplift-demo" data-uplift-demo="example" aria-label="${escapeHtml(w.tag)}"><div class="uplift-demo__wrap">
<p class="uplift-demo__note"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span> ${escapeHtml(w.note)}</p>
<div class="uplift-demo__block uplift-demo__about" style="--i:1">
<p class="uplift-demo__tag">${escapeHtml(w.tag)}</p>
<h2>${escapeHtml(w.aboutTitle)}</h2>
<p>${escapeHtml(w.aboutText)}</p>
</div>
<div class="uplift-demo__block" style="--i:2">
<p class="uplift-demo__tag">${escapeHtml(w.tag)}</p>
<h2>${escapeHtml(w.cardsTitle)}</h2>
<div class="uplift-demo__cards">
<article class="uplift-demo__card" tabindex="0"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span><h3>${escapeHtml(w.card1Title)}</h3><p>${escapeHtml(w.card1Text)}</p><strong>${escapeHtml(w.card1Meta)}</strong></article>
<article class="uplift-demo__card" tabindex="0"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span><h3>${escapeHtml(w.card2Title)}</h3><p>${escapeHtml(w.card2Text)}</p><strong>${escapeHtml(w.card2Meta)}</strong></article>
<article class="uplift-demo__card" tabindex="0"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span><h3>${escapeHtml(w.card3Title)}</h3><p>${escapeHtml(w.card3Text)}</p><strong>${escapeHtml(w.card3Meta)}</strong></article>
</div>
</div>
<div class="uplift-demo__block" style="--i:3">
<p class="uplift-demo__tag">${escapeHtml(w.tag)}</p>
<div class="uplift-demo__facts">
<div class="uplift-demo__fact"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span><h3>${escapeHtml(w.pricesTitle)}</h3><p>${escapeHtml(w.pricesLine1)}<br>${escapeHtml(w.pricesLine2)}<br>${escapeHtml(w.pricesLine3)}</p><p class="uplift-demo__small">${escapeHtml(w.pricesNote)}</p></div>
<div class="uplift-demo__fact"><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span><h3>${escapeHtml(w.hoursTitle)}</h3><p>${escapeHtml(w.hoursLine1)}<br>${escapeHtml(w.hoursLine2)}<br>${escapeHtml(w.hoursLine3)}</p><p class="uplift-demo__small">${escapeHtml(w.hoursNote)}</p></div>
</div>
</div>
<div class="uplift-demo__block uplift-demo__actions" style="--i:4"><button class="uplift-demo__btn" type="button">${escapeHtml(w.button)}</button></div>
</div></section>`;
}

function demoHero(w) {
  return `<section class="uplift-demo__hero" data-uplift-demo="example-hero" aria-label="${escapeHtml(w.tag)}"><p class="uplift-demo__tag">${escapeHtml(w.tag)}</p><h2>${escapeHtml(w.heroTitle)}</h2><p>${escapeHtml(w.heroText)}</p><div class="uplift-demo__actions"><button class="uplift-demo__btn" type="button">${escapeHtml(w.heroAction)}</button></div></section>`;
}

function demoFooter(w) {
  return `<footer class="uplift-demo__footer" data-uplift-demo="example-footer"><span><span class="uplift-demo__tag">${escapeHtml(w.tag)}</span> ${escapeHtml(w.footerTitle)}</span><span>${escapeHtml(w.footerText)}</span></footer>`;
}

/**
 * Add labelled example sections to a thin preview page.
 * Only the preview iframe gets this HTML. The audit, score, findings and the
 * downloaded or shared page always use the original HTML.
 */
export function enrichPreview(html, { thin = false, lang = "en" } = {}) {
  const source = String(html ?? "");
  if (!thin || !source || /data-uplift-demo="example"/.test(source)) return source;
  const w = demoWords(lang);
  const style = `<style data-uplift-demo-style>${DEMO_CSS}</style>`;
  let out = /<\/head>/i.test(source) ? source.replace(/<\/head>/i, `${style}</head>`) : `${style}${source}`;
  const hasHero = /<h1\b/i.test(out);
  const hasFooter = /<footer\b/i.test(out);
  const hero = hasHero ? "" : demoHero(w);
  const extra = `${hero}${demoBlock(w)}`;
  if (/<\/main>/i.test(out)) out = out.replace(/<\/main>/i, `${extra}</main>`);
  else if (/<footer\b/i.test(out)) out = out.replace(/<footer\b/i, `${extra}<footer`);
  else out = out.replace(/<\/body>/i, `${extra}</body>`);
  if (!hasFooter) out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, `${demoFooter(w)}</body>`) : `${out}${demoFooter(w)}`;
  return out;
}
