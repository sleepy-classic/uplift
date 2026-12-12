// Uplift — the invite page. Three ways to pass it on, one picture, no account.
import { getLang, initLanguage, t } from "./i18n.js?v=1.42.0";
import { initAura, initTheme, registerServiceWorker } from "./ui.js?v=1.42.0";
import { copyText, flashCopied, inviteUrl, mailtoUrl, whatsappUrl } from "./share.js?v=1.42.0";

const els = {
  picture: document.querySelector("[data-invite-picture]"),
  square: document.querySelector("[data-invite-square]"),
  whatsapp: document.querySelector("[data-invite-whatsapp]"),
  email: document.querySelector("[data-invite-email]"),
  copy: document.querySelector("[data-invite-copy]"),
  copyLabel: document.querySelector("[data-invite-copy-label]"),
  status: document.querySelector("[data-invite-status]"),
};

function hostFrom(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(withScheme).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

function savedHost() {
  try {
    const saved = JSON.parse(localStorage.getItem("uplift:last-check") || "null");
    return hostFrom(saved?.host || saved?.url);
  } catch {
    return "";
  }
}

const params = new URLSearchParams(location.search);
const host = hostFrom(params.get("host") || params.get("u")) || savedHost();

function pictureUrl(shape) {
  const url = new URL("/share-card", location.origin);
  url.searchParams.set("shape", shape);
  url.searchParams.set("v", "1");
  url.searchParams.set("lang", getLang());
  if (host) url.searchParams.set("host", host);
  return url.toString();
}

function link() {
  return inviteUrl({ origin: location.origin, host, lang: getLang() });
}

function shareText() {
  return `${t("invite.shareText")} ${link()}`;
}

function relocalize() {
  if (els.picture) {
    els.picture.src = pictureUrl("link");
    els.picture.alt = host ? `${t("invite.pictureAlt")} — ${host}` : t("invite.pictureAlt");
  }
  if (els.square) {
    els.square.href = pictureUrl("square");
    els.square.setAttribute("download", `uplift-square-${(host || "uplift").replace(/[^a-z0-9.-]/gi, "-")}.png`);
  }
  if (els.whatsapp) els.whatsapp.href = whatsappUrl(shareText());
  if (els.email) els.email.href = mailtoUrl({ subject: t("invite.subject"), body: shareText() });
}

async function copyInvite() {
  const copied = await copyText(link());
  const message = t(copied ? "invite.copied" : "invite.copyError");
  flashCopied(els.copyLabel, message, t("invite.copyLink"));
  if (els.status) els.status.textContent = message;
}

initLanguage();
initTheme();
initAura();
registerServiceWorker();
relocalize();
document.addEventListener("uplift:lang", relocalize);
els.copy?.addEventListener("click", () => void copyInvite());
