// Uplift — one public settings read. Today's words stay in the HTML when the
// row is missing or the request fails. No email, no IP, no owner key.
import { CONFIG_ENDPOINT } from "./config.js?v=1.41.2";
import { getLang } from "./i18n.js?v=1.41.2";

const DEFAULT_PRICE = "Free to look. 29 € to keep the code.";
const DEFAULT_WALL = "Real shops. Better pages.";

let state = {
  priceLine: DEFAULT_PRICE,
  freeSiteLimit: 10,
  dailyCheckCap: 600,
  wallHeadline: DEFAULT_WALL,
  loaded: false,
};

function isGerman() {
  return getLang() === "de";
}

function paint() {
  const price = document.querySelectorAll("[data-price-line]");
  if (state.priceLine !== DEFAULT_PRICE || !isGerman()) {
    for (const node of price) node.textContent = state.priceLine;
  }

  for (const node of document.querySelectorAll("[data-free-limit]")) {
    node.textContent = String(state.freeSiteLimit);
  }
  for (const node of document.querySelectorAll("[data-daily-cap]")) {
    node.textContent = String(state.dailyCheckCap);
  }

  const headline = document.querySelector("[data-wall-headline]");
  if (headline) {
    const custom = state.wallHeadline && state.wallHeadline !== DEFAULT_WALL;
    if (!custom) return;
    const sentence = String(state.wallHeadline || DEFAULT_WALL).split(". ");
    headline.replaceChildren();
    const first = document.createElement("span");
    first.textContent = sentence.length > 1 ? `${sentence[0]}.` : state.wallHeadline;
    headline.append(first);
    if (sentence.length > 1) {
      const second = document.createElement("span");
      second.className = "wall-title__gold";
      second.textContent = sentence.slice(1).join(". ");
      headline.append(document.createTextNode(" "), second);
    }
  }
}

export async function initSettings() {
  try {
    const response = await fetch(CONFIG_ENDPOINT, {
      headers: { accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok) return;
    const payload = await response.json();
    if (!payload?.ok) return;
    state = {
      priceLine: String(payload.priceLine || DEFAULT_PRICE),
      freeSiteLimit: Math.max(1, Number(payload.freeSiteLimit) || 10),
      dailyCheckCap: Math.max(1, Number(payload.dailyCheckCap) || 600),
      wallHeadline: String(payload.wallHeadline || DEFAULT_WALL),
      loaded: true,
    };
    paint();
  } catch {
    // The written fallback is already on the page.
  }
}

export function settings() {
  return { ...state };
}

document.addEventListener("uplift:lang", () => {
  window.requestAnimationFrame(paint);
});
