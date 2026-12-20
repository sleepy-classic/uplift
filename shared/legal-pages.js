// Uplift — the legal pages of a generated customer site.
// One template per language. Fields come from the customer or from facts the
// brief already contains. Missing required fields become plain gap sentences;
// no name, street, number or email is ever made up.

import { extractFacts } from "./facts.js";

const LEGAL_LIMITS = { name: 120, street: 160, postcode: 24, city: 100, email: 200, vatId: 40 };

function legalOnline(value) {
  if (value === true) return true;
  return /^(?:1|true|yes|ja|si|sí|oui|evet|on)$/i.test(String(value ?? "").trim());
}

function legalText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function legalTrim(value, max) {
  return legalText(value).slice(0, max);
}

function legalEsc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function legalAddressParts(value) {
  const line = legalText(value);
  if (!line) return { street: "", postcode: "", city: "" };
  const german = /^(.+?\s+\d+[a-zA-Z]?)\s*,\s*(\d{4,5}|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\s+([^,]+)$/u.exec(line);
  if (german) return { street: legalTrim(german[1], LEGAL_LIMITS.street), postcode: legalTrim(german[2], LEGAL_LIMITS.postcode), city: legalTrim(german[3], LEGAL_LIMITS.city) };
  const cityFirst = /^(.+?\s+\d+[a-zA-Z]?)\s*,\s*([^,]+)$/u.exec(line);
  if (cityFirst) {
    const postcodeMatch = /\b(\d{4,5}|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/u.exec(cityFirst[2]);
    return {
      street: legalTrim(cityFirst[1], LEGAL_LIMITS.street),
      postcode: postcodeMatch ? legalTrim(postcodeMatch[1], LEGAL_LIMITS.postcode) : "",
      city: legalTrim(cityFirst[2].replace(/\b(?:\d{4,5}|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/gu, " ").replace(/^[\s,]+|[\s,]+$/g, ""), LEGAL_LIMITS.city),
    };
  }
  return { street: legalTrim(line, LEGAL_LIMITS.street), postcode: "", city: "" };
}

function legalOperatorName(brief) {
  const text = legalText(brief);
  if (!text) return "";
  const legalForm = /\b([A-ZÄÖÜ][\p{L}&.'-]+(?:\s+[A-ZÄÖÜ][\p{L}&.'-]+){0,4}\s+(?:GmbH|mbH|UG|AG|KG|OHG|e\.\s*K\.|e\.\s*V\.))\b/u.exec(text);
  if (legalForm) return legalTrim(legalForm[1], LEGAL_LIMITS.name);
  const named = /\b((?:[A-ZÄÖÜ][\p{L}&.'-]+\s+){1,4}[A-ZÄÖÜ][\p{L}&.'-]+)\s*(?:,|\s+(?:in|aus|at|is|ist)\b)/u.exec(text);
  if (named) return legalTrim(named[1], LEGAL_LIMITS.name);
  return "";
}

/** Read what the brief's fact extractor already knows for the legal fields. */
export function prefillLegalDetails(brief) {
  const text = legalText(brief);
  const facts = extractFacts(text);
  const fact = (kind) => facts.find((item) => item.kind === kind)?.text || "";
  const name = legalOperatorName(text);
  const email = fact("email") || (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "").toLowerCase();
  const city = fact("city");
  const streetFact = fact("address");
  let street = streetFact;
  let postcode = "";
  const postcodeNearCity = city
    ? new RegExp(`\\b(\\d{4,5}|[A-Z]{1,2}\\d[A-Z\\d]?\\s?\\d[A-Z]{2})\\s+${city.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}\\b`, "u").exec(text)
    : null;
  if (postcodeNearCity) postcode = postcodeNearCity[1];
  return {
    name: legalTrim(name, LEGAL_LIMITS.name),
    street: legalTrim(street, LEGAL_LIMITS.street),
    postcode: legalTrim(postcode, LEGAL_LIMITS.postcode),
    city: legalTrim(city, LEGAL_LIMITS.city),
    email: legalTrim(email, LEGAL_LIMITS.email),
    vatId: "",
  };
}

/** Merge customer fields with the brief prefill. Never add a fact that is not there. */
export function normaliseLegalDetails(input, brief = "") {
  const prefill = prefillLegalDetails(brief);
  const source = input && typeof input === "object" ? input : {};
  const pick = (...keys) => {
    for (const key of keys) {
      const value = legalText(source[key]);
      if (value) return value;
    }
    return "";
  };
  const fullAddress = pick("address", "fullAddress");
  const parsed = fullAddress ? legalAddressParts(fullAddress) : { street: "", postcode: "", city: "" };
  return {
    name: legalTrim(pick("name", "operator", "operatorName", "businessName") || prefill.name, LEGAL_LIMITS.name),
    street: legalTrim(pick("street", "streetAddress", "addressLine") || parsed.street || prefill.street, LEGAL_LIMITS.street),
    postcode: legalTrim(pick("postcode", "postalCode", "zip", "zipCode") || parsed.postcode || prefill.postcode, LEGAL_LIMITS.postcode),
    city: legalTrim(pick("city", "town", "locality") || parsed.city || prefill.city, LEGAL_LIMITS.city),
    email: legalTrim(pick("email", "emailAddress") || prefill.email, LEGAL_LIMITS.email),
    vatId: legalTrim(pick("vatId", "vatID", "vat", "ustId", "ustIdNr"), LEGAL_LIMITS.vatId),
    ...(legalOnline(source.onlineSales ?? source.online ?? source.onlineBusiness ?? source.sellsOnline ?? source.bfsgOnline) ? { onlineSales: true } : {}),
  };
}

/** True when any legal detail is present (so a record can skip an empty column). */
export function legalHasDetails(details) {
  return Boolean(details && (details.onlineSales === true || ["name", "street", "postcode", "city", "email", "vatId"].some((key) => legalText(details[key]))));
}

function legalGap(lang, key) {
  const text = LEGAL_TEMPLATES[lang].gaps[key] || LEGAL_TEMPLATES.en.gaps[key];
  const label = lang === "de" ? "Fehlt" : "Missing";
  return `<p class="legal-gap" data-legal-gap="${legalEsc(key)}"><strong>${legalEsc(label)}:</strong> ${legalEsc(text)}</p>`;
}

function legalAddressHtml(lang, details) {
  const t = LEGAL_TEMPLATES[lang];
  const street = legalText(details.street);
  const postcode = legalText(details.postcode);
  const city = legalText(details.city);
  const complete = Boolean(street && postcode && city);
  if (complete) {
    return `<p class="legal-address">${legalEsc(street)},<br>${legalEsc(postcode)} ${legalEsc(city)}</p>`;
  }
  const parts = [];
  if (street) parts.push(`${legalEsc(street)},`);
  if (postcode || city) parts.push(`${legalEsc(postcode)} ${legalEsc(city)}`.trim());
  return `${parts.length ? `<p class="legal-address">${parts.join("<br>")}</p>` : ""}${legalGap(lang, "address")}`;
}

function legalEmailHtml(lang, details) {
  const email = legalText(details.email);
  if (!email) return legalGap(lang, "email");
  const label = lang === "de" ? `E-Mail an ${email}` : `Email ${email}`;
  return `<p><a href="mailto:${legalEsc(email)}" aria-label="${legalEsc(label)}">${legalEsc(email)}</a></p>`;
}

function legalNameHtml(lang, details) {
  const name = legalText(details.name);
  if (!name) return legalGap(lang, "name");
  return `<p class="legal-name">${legalEsc(name)}</p>`;
}

function legalImpressumBody(lang, details, generated) {
  const t = LEGAL_TEMPLATES[lang].impressum;
  const vat = legalText(details.vatId);
  return `<section class="page-intro shell"><p class="eyebrow">${legalEsc(t.eyebrow)}</p><h1>${legalEsc(t.title)}</h1><p class="lede">${legalEsc(t.lede)}</p></section>
<section class="section shell prose legal-card">
<h2>${legalEsc(t.legalHeading)}</h2>
<h3>${legalEsc(t.providerHeading)}</h3>
<p class="small muted">${legalEsc(t.nameLabel)}</p>
${legalNameHtml(lang, details)}
<h3>${legalEsc(t.addressHeading)}</h3>
${legalAddressHtml(lang, details)}
<h3>${legalEsc(t.emailHeading)}</h3>
${legalEmailHtml(lang, details)}
${vat ? `<h3>${legalEsc(t.vatHeading)}</h3><p class="legal-vat">${legalEsc(vat)}</p>` : ""}
<h2>${legalEsc(t.responsibleHeading)}</h2>
<p>${legalEsc(t.responsibleText)}</p>
<h2>${legalEsc(t.disputeHeading)}</h2>
<p>${legalEsc(t.disputeText)}</p>
<h2>${legalEsc(t.liabilityHeading)}</h2>
<p>${legalEsc(t.liabilityText)}</p>
<h2>${legalEsc(t.copyrightHeading)}</h2>
<p>${legalEsc(t.copyrightText)}</p>
<p class="legal-note small muted">${legalEsc(t.checkNote)}</p>
</section>`;
}

function legalPrivacyBody(lang, details, generated) {
  const t = LEGAL_TEMPLATES[lang].datenschutz;
  return `<section class="page-intro shell"><p class="eyebrow">${legalEsc(t.eyebrow)}</p><h1>${legalEsc(t.title)}</h1><p class="lede">${legalEsc(t.lede)}</p></section>
<section class="section shell prose legal-card">
<h2>${legalEsc(t.controllerHeading)}</h2>
<p>${legalEsc(t.controllerText)}</p>
${legalNameHtml(lang, details)}
${legalAddressHtml(lang, details)}
${legalEmailHtml(lang, details)}
<h2>${legalEsc(t.dataHeading)}</h2>
<p>${legalEsc(t.dataText)}</p>
<p>${legalEsc(t.modelText)}</p>
<h2>${legalEsc(t.basisHeading)}</h2>
<p>${legalEsc(t.basisText)}</p>
<h2>${legalEsc(t.recipientsHeading)}</h2>
<p>${legalEsc(t.recipientsText)}</p>
<h2>${legalEsc(t.retentionHeading)}</h2>
<p>${legalEsc(t.retentionText)}</p>
<h2>${legalEsc(t.rightsHeading)}</h2>
<p>${legalEsc(t.rightsText)}</p>
<h2>${legalEsc(t.automatedHeading)}</h2>
<p>${legalEsc(t.automatedText)}</p>
<h2>${legalEsc(t.checkHeading)}</h2>
<p>${legalEsc(t.checkText)}</p>
<p class="legal-note small muted">${legalEsc(t.generatedLabel)} <time datetime="${legalEsc(generated?.iso || "")}">${legalEsc(generated?.text || "")}</time>.</p>
</section>`;
}

/** One template per language. Each template holds every required legal section. */
export const LEGAL_TEMPLATES = {
  en: {
    gaps: {
      name: "Add your name or business name in Uplift to complete this page.",
      address: "Add your address in Uplift to complete this page.",
      email: "Add your email address in Uplift to complete this page.",
    },
    impressum: {
      eyebrow: "Legal notice",
      title: "Legal notice",
      lede: "Information about the provider of this website.",
      legalHeading: "Information according to § 5 DDG",
      providerHeading: "Provider",
      nameLabel: "Name and business name",
      addressHeading: "Address",
      emailHeading: "Email",
      vatHeading: "VAT ID",
      responsibleHeading: "Responsible for the content",
      responsibleText: "The provider named above is responsible for the content of this website.",
      disputeHeading: "Consumer dispute resolution",
      disputeText: "We are not obliged and not prepared to take part in dispute resolution proceedings before a consumer arbitration board.",
      liabilityHeading: "Liability for content and links",
      liabilityText: "We check our own content with care. We are not responsible for the content of external links. The provider of a linked page is responsible for it.",
      copyrightHeading: "Copyright",
      copyrightText: "The text and images on this site belong to the site owner unless another source is named. Please ask before you copy them.",
      checkNote: "Check these details for your own business before you publish the site. Uplift does not give legal advice.",
    },
    datenschutz: {
      eyebrow: "Privacy",
      title: "Privacy",
      lede: "How this website handles personal data and what Uplift processes to build and host it.",
      controllerHeading: "Controller",
      controllerText: "The controller for this website is the operator named here. The operator decides why and how personal data on this website is used.",
      dataHeading: "What we store and why",
      dataText: "Uplift builds and hosts this website. To do that, Uplift stores the brief you enter, the page files it generates, the legal details you enter and your email address if you give one. Uplift sends the brief to Google Gemini to write page copy. Uplift uses your email only to send the build link or a note you asked for. This website sets no cookies and uses no analytics or advertising.",
      modelText: "To write the copy, we send your brief to Google's Gemini API. We use the paid API, where Google does not use prompts to improve its products; if that ever changes, we say so on this page first.",
      basisHeading: "Purpose and legal basis",
      basisText: "The purpose is to build, keep and show the website you asked for and to reply when you contact us. The legal basis is Art. 6(1)(b) GDPR (steps before a contract and the service you asked for) and Art. 6(1)(f) GDPR (safe and reliable operation). You can withdraw consent at any time with effect for the future.",
      recipientsHeading: "Recipients and processors",
      recipientsText: "Uplift uses Supabase for storage, Cloudflare to deliver the site and Google Gemini to write copy from the brief. These providers process data on our behalf or as service providers. We do not sell data or use it for advertising. The operator must add any other service the operator uses.",
      retentionHeading: "How long we keep data",
      retentionText: "A signed-out build, its brief, its page files, its legal details and its email are deleted after 24 hours. A build in an account stays until you delete it or delete your account. Technical server logs stay only as long as needed for security and operation. The operator must set its own period for messages sent directly to it.",
      rightsHeading: "Your rights",
      rightsText: "You have the right to ask for access to your personal data (Art. 15 GDPR), rectification (Art. 16 GDPR), erasure (Art. 17 GDPR), restriction of processing (Art. 18 GDPR) and data portability (Art. 20 GDPR). You can object to processing based on legitimate interests (Art. 21 GDPR) and you can complain to a data protection supervisory authority (Art. 77 GDPR). This page gives the information required by Art. 13 GDPR.",
      automatedHeading: "Automated decisions and required data",
      automatedText: "No automated decision-making or profiling takes place (Art. 22 GDPR). You do not have to give personal data to look at this site. To build or keep a site, Uplift needs the brief; your email and the legal details are optional.",
      checkHeading: "Check this page for your own business",
      checkText: "This privacy page is a starting point for the operator. The operator must check it for their own business, add any other processing they use and keep it up to date. Uplift does not give legal advice.",
      generatedLabel: "Page generated on",
    },
  },
  de: {
    gaps: {
      name: "Ergänzen Sie Ihren Namen oder Firmennamen in Uplift, um diese Seite zu vervollständigen.",
      address: "Ergänzen Sie Ihre Anschrift in Uplift, um diese Seite zu vervollständigen.",
      email: "Ergänzen Sie Ihre E-Mail-Adresse in Uplift, um diese Seite zu vervollständigen.",
    },
    impressum: {
      eyebrow: "Impressum",
      title: "Impressum",
      lede: "Angaben zum Anbieter dieser Website.",
      legalHeading: "Angaben gemäß § 5 DDG",
      providerHeading: "Anbieter",
      nameLabel: "Name und Firmenname",
      addressHeading: "Anschrift",
      emailHeading: "E-Mail",
      vatHeading: "Umsatzsteuer-Identifikationsnummer",
      responsibleHeading: "Verantwortlich für den Inhalt",
      responsibleText: "Der oben genannte Anbieter ist für die Inhalte dieser Website verantwortlich.",
      disputeHeading: "Verbraucherstreitbeilegung",
      disputeText: "Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
      liabilityHeading: "Haftung für Inhalte und Links",
      liabilityText: "Wir prüfen unsere eigenen Inhalte sorgfältig. Für Inhalte externer Links sind wir nicht verantwortlich. Der Anbieter der verlinkten Seite ist dafür verantwortlich.",
      copyrightHeading: "Urheberrecht",
      copyrightText: "Texte und Bilder auf dieser Seite gehören dem Seiteninhaber, sofern keine andere Quelle genannt ist. Bitte fragen Sie vor dem Kopieren.",
      checkNote: "Prüfen Sie diese Angaben für Ihren eigenen Betrieb, bevor Sie die Website veröffentlichen. Uplift gibt keine Rechtsberatung.",
    },
    datenschutz: {
      eyebrow: "Datenschutz",
      title: "Datenschutz",
      lede: "Wie diese Website personenbezogene Daten behandelt und was Uplift für Bau und Betrieb verarbeitet.",
      controllerHeading: "Verantwortlicher",
      controllerText: "Verantwortlich für diese Website ist der hier genannte Anbieter. Der Anbieter entscheidet, warum und wie personenbezogene Daten auf dieser Website genutzt werden.",
      dataHeading: "Was wir speichern und warum",
      dataText: "Uplift baut und hostet diese Website. Dafür speichert Uplift das eingegebene Briefing, die erzeugten Seitendateien, die eingegebenen Rechtsangaben und Ihre E-Mail-Adresse, wenn Sie sie angeben. Uplift sendet das Briefing an Google Gemini, um Texte zu schreiben. Uplift nutzt Ihre E-Mail nur, um den Bau-Link oder eine gewünschte Nachricht zu senden. Diese Website setzt keine Cookies und nutzt keine Analyse- oder Werbedienste.",
      modelText: "Um die Texte zu schreiben, senden wir Ihr Briefing an Googles Gemini API. Wir nutzen die bezahlte API, bei der Google Eingaben nicht zur Verbesserung seiner Produkte verwendet; wenn sich das ändert, teilen wir es zuerst auf dieser Seite mit.",
      basisHeading: "Zweck und Rechtsgrundlage",
      basisText: "Der Zweck ist, die gewünschte Website zu bauen, zu speichern und zu zeigen und auf Ihre Nachricht zu antworten. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Schritte vor einem Vertrag und die gewünschte Leistung) und Art. 6 Abs. 1 lit. f DSGVO (sicherer und zuverlässiger Betrieb). Eine Einwilligung können Sie jederzeit mit Wirkung für die Zukunft widerrufen.",
      recipientsHeading: "Empfänger und Auftragsverarbeiter",
      recipientsText: "Uplift nutzt Supabase für die Speicherung, Cloudflare für die Auslieferung der Website und Google Gemini für Texte aus dem Briefing. Diese Anbieter verarbeiten Daten in unserem Auftrag oder als Dienstleister. Wir verkaufen keine Daten und nutzen sie nicht für Werbung. Der Anbieter muss weitere von ihm genutzte Dienste ergänzen.",
      retentionHeading: "Wie lange wir Daten speichern",
      retentionText: "Ein Bau ohne Anmeldung, sein Briefing, seine Seitendateien, seine Rechtsangaben und seine E-Mail werden nach 24 Stunden gelöscht. Ein Bau im Konto bleibt, bis Sie ihn oder Ihr Konto löschen. Technische Server-Logs bleiben nur so lange, wie es für Sicherheit und Betrieb nötig ist. Der Anbieter muss für direkte Nachrichten eine eigene Frist festlegen.",
      rightsHeading: "Ihre Rechte",
      rightsText: "Sie haben das Recht auf Auskunft über Ihre personenbezogenen Daten (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO) und Datenübertragbarkeit (Art. 20 DSGVO). Sie können der Verarbeitung auf Grundlage berechtigter Interessen widersprechen (Art. 21 DSGVO) und sich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO). Diese Seite enthält die Informationen nach Art. 13 DSGVO.",
      automatedHeading: "Automatisierte Entscheidungen und Pflichtangaben",
      automatedText: "Es findet keine automatisierte Entscheidungsfindung und kein Profiling statt (Art. 22 DSGVO). Sie müssen keine personenbezogenen Daten angeben, um diese Website anzusehen. Für Bau oder Speicherung einer Website braucht Uplift das Briefing; E-Mail und Rechtsangaben sind freiwillig.",
      checkHeading: "Diese Seite für Ihren eigenen Betrieb prüfen",
      checkText: "Diese Datenschutzseite ist ein Startpunkt für den Anbieter. Der Anbieter muss sie für seinen eigenen Betrieb prüfen, weitere genutzte Verarbeitungen ergänzen und aktuell halten. Uplift gibt keine Rechtsberatung.",
      generatedLabel: "Seite erstellt am",
    },
  },
};

export function renderLegalImpressumBody(lang, details, generated) {
  const key = lang === "de" ? "de" : "en";
  return legalImpressumBody(key, details || {}, generated);
}

export function renderLegalDatenschutzBody(lang, details, generated) {
  const key = lang === "de" ? "de" : "en";
  return legalPrivacyBody(key, details || {}, generated);
}
