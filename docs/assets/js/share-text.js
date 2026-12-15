// Uplift — the short post one person can paste to the next.
// It names the host, the real score and the public result link. No tags, no
// praise and no promise about the score of the person who receives it.

export const SHARE_LANGS = ["en", "de", "es", "fr", "tr"];

const LINES = {
  en: {
    post: "{host} scored {score} out of 100 on Uplift. Uplift checks a public page against 12 rules and shows what to fix. {link}",
    subject: "{host} scored {score}/100 on Uplift",
    line: "My site scored {score} of 100 on Uplift. The biggest problem: {finding}. Uplift fixes it for free: {link}",
    lineNoFinding: "My site scored {score} of 100 on Uplift. Uplift fixes it for free: {link}",
  },
  de: {
    post: "{host} hat {score} von 100 bei Uplift erreicht. Uplift prüft eine öffentliche Seite mit 12 Regeln und zeigt, was zu tun ist. {link}",
    subject: "{host} hat {score}/100 bei Uplift erreicht",
    line: "Meine Seite hat bei Uplift {score} von 100 erreicht. Das größte Problem: {finding}. Uplift behebt es kostenlos: {link}",
    lineNoFinding: "Meine Seite hat bei Uplift {score} von 100 erreicht. Uplift behebt es kostenlos: {link}",
  },
  es: {
    post: "{host} obtuvo {score} de 100 en Uplift. Uplift revisa una página pública con 12 reglas y muestra qué corregir. {link}",
    subject: "{host} obtuvo {score}/100 en Uplift",
    line: "Mi sitio obtuvo {score} de 100 en Uplift. El mayor problema: {finding}. Uplift lo arregla gratis: {link}",
    lineNoFinding: "Mi sitio obtuvo {score} de 100 en Uplift. Uplift lo arregla gratis: {link}",
  },
  fr: {
    post: "{host} a obtenu {score} sur 100 sur Uplift. Uplift vérifie une page publique avec 12 règles et montre quoi corriger. {link}",
    subject: "{host} a obtenu {score}/100 sur Uplift",
    line: "Mon site a obtenu {score} sur 100 sur Uplift. Le plus gros problème : {finding}. Uplift le corrige gratuitement : {link}",
    lineNoFinding: "Mon site a obtenu {score} sur 100 sur Uplift. Uplift le corrige gratuitement : {link}",
  },
  tr: {
    post: "{host}, Uplift'te 100 üzerinden {score} aldı. Uplift herkese açık bir sayfayı 12 kuralla denetler ve neyin düzeltileceğini gösterir. {link}",
    subject: "{host} Uplift'te 100 üzerinden {score} aldı",
    line: "Sitem Uplift'te 100 üzerinden {score} aldı. En büyük sorun: {finding}. Uplift bunu ücretsiz düzeltiyor: {link}",
    lineNoFinding: "Sitem Uplift'te 100 üzerinden {score} aldı. Uplift bunu ücretsiz düzeltiyor: {link}",
  },
};

function langOf(value) {
  const two = String(value || "").toLowerCase().slice(0, 2);
  return SHARE_LANGS.includes(two) ? two : "en";
}

function hostOf(value) {
  return String(value ?? "").trim().replace(/^www\./i, "").slice(0, 80);
}

function scoreOf(value) {
  if (value === null || value === undefined || value === "") return null;
  const score = Number(value);
  if (!Number.isFinite(score)) return null;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function fill(template, { host, score, link }) {
  return template
    .replaceAll("{host}", host)
    .replaceAll("{score}", String(score))
    .replaceAll("{link}", link);
}

/** The exact post text. Empty when a host, a score or a link is missing. */
export function sharePost({ host, score, link, lang = "en" } = {}) {
  const cleanHost = hostOf(host);
  const value = scoreOf(score);
  const cleanLink = String(link ?? "").trim();
  if (!cleanHost || value === null || !cleanLink) return "";
  return fill(LINES[langOf(lang)].post, { host: cleanHost, score: value, link: cleanLink });
}

/**
 * One plain sentence in the owner's voice, built from the real result.
 * It carries the real score, the first real finding and the public link.
 * No score, no finding and no link means no sentence.
 */
export function shareLine({ score, finding = "", link, lang = "en" } = {}) {
  const value = scoreOf(score);
  const cleanLink = String(link ?? "").trim();
  if (value === null || !cleanLink) return "";
  const words = LINES[langOf(lang)];
  const problem = String(finding ?? "").trim().replace(/\s+/g, " ").slice(0, 90);
  const template = problem ? words.line : words.lineNoFinding;
  return template
    .replaceAll("{score}", String(value))
    .replaceAll("{finding}", problem)
    .replaceAll("{link}", cleanLink);
}

/** The mail subject. It carries the same facts as the post. */
export function shareSubject({ host, score, lang = "en" } = {}) {
  const cleanHost = hostOf(host);
  const value = scoreOf(score);
  if (!cleanHost || value === null) return "";
  return fill(LINES[langOf(lang)].subject, { host: cleanHost, score: value, link: "" });
}
