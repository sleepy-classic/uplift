// Uplift — public picture links for one upgrade.
// Link builders only: no picture is fetched, cached or proxied here. Snap is
// the default; Thum.io and screenshotapi.to stay available through the service
// option as fallbacks.
// Pure JS: runs in Deno (edge function) and in Node (tests).

import { isBlockedHost, validateTargetUrl } from "./urlguard.js";

export const PICTURE_WIDTH = 600;
export const UPLIFT_SITE_ORIGIN = "https://uplift-nro00c.freebuff.site";
export const PICTURE_SERVICES = ["thum", "snap", "screenshotapi"];

const PREVIEW_HOST_RE = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/;

/**
 * One picture link for a public page address, or "" when the address is not
 * safe or the service is unknown. Only http(s) public addresses pass.
 */
export function pictureServiceLink(target, service = "snap") {
  const checked = validateTargetUrl(target);
  if (!checked.ok) return "";
  if (!PICTURE_SERVICES.includes(service)) return "";
  const url = checked.url;
  if (service === "snap") return `https://snap.i2dev.com/v1/screenshot?url=${encodeURIComponent(url)}`;
  if (service === "screenshotapi") return `https://screenshotapi.to/api/v1/public/screenshot?url=${encodeURIComponent(url)}`;
  return `https://image.thum.io/get/width/${PICTURE_WIDTH}/${url}`;
}

/** Public Uplift preview address of the upgrade kept for one public host. */
export function upgradePreviewAddress(customerUrl) {
  const checked = validateTargetUrl(customerUrl);
  if (!checked.ok) return "";
  let host = "";
  try {
    host = new URL(checked.url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
  if (!host || !PREVIEW_HOST_RE.test(host) || isBlockedHost(host)) return "";
  const preview = `${UPLIFT_SITE_ORIGIN}/upgrade/${encodeURIComponent(host)}`;
  const previewCheck = validateTargetUrl(preview);
  return previewCheck.ok ? previewCheck.url : "";
}

/**
 * Optional beforeImage and afterImage links for a validated upgrade address.
 * Missing or unsafe input yields an empty object, so no field is added.
 */
export function buildUpgradeImageLinks(input = {}, service = "snap") {
  const raw = typeof input === "string"
    ? input
    : input && typeof input === "object"
      ? String(input.finalUrl || input.url || "")
      : "";
  const source = validateTargetUrl(raw);
  if (!source.ok) return {};
  const out = {};
  const beforeImage = pictureServiceLink(source.url, service);
  if (beforeImage) out.beforeImage = beforeImage;
  const preview = upgradePreviewAddress(source.url);
  const afterImage = preview ? pictureServiceLink(preview, service) : "";
  if (afterImage) out.afterImage = afterImage;
  return out;
}

/** Add the links only when they exist. Without them the payload is unchanged. */
export function attachUpgradeImageLinks(payload, input, service = "snap") {
  if (!payload || typeof payload !== "object") return payload;
  const links = buildUpgradeImageLinks(input, service);
  if (!links.beforeImage && !links.afterImage) return payload;
  return { ...payload, ...links };
}
