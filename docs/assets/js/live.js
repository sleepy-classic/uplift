// Uplift — the desktop life layer: words, scroll reveals, pointer tilt and a
// score count. Nothing runs when the system asks for less motion.
import { attachScrollReveal } from "./ui.js?v=1.50.0";

const reduced = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const finePointer = () => Boolean(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);

/** Split a headline into words that rise in, one after another. */
export function initWords(element) {
  if (!element || element.dataset.words === "done") return;
  const walk = (node, state) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const fragment = document.createDocumentFragment();
        for (const part of parts) {
          if (!part.trim()) {
            fragment.append(document.createTextNode(part));
            continue;
          }
          const outer = document.createElement("span");
          outer.className = "u-word";
          const inner = document.createElement("span");
          inner.textContent = part;
          inner.style.setProperty("--i", String(state.index));
          state.index += 1;
          outer.append(inner);
          fragment.append(outer);
        }
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child, state);
      }
    }
  };
  element.dataset.words = "done";
  if (!element.__upliftWordsBound) {
    element.__upliftWordsBound = true;
    document.addEventListener("uplift:lang", () => {
      if (!element.isConnected || reduced()) return;
      element.dataset.words = "";
      initWords(element);
    });
  }
  if (reduced()) return;
  walk(element, { index: 0 });
}

/** Sections and cards come in glued to the scroll position; nothing runs on
 *  the main thread in engines with CSS view timelines. */
export function initReveals(root = document) {
  if (reduced()) return;
  const candidates = [...root.querySelectorAll(
    "main .glass:not(.hero__panel), main .result-panel, main .section__head, main .best-item, main .demo-card, main .step, main .faq, main .offer, main .quality, main .finding, main .plan, main .for-band__head, main .for-line, main .for-example, main .for-absent",
  )].slice(0, 40);
  const fold = (window.innerHeight || 0) * 0.68;
  const items = candidates.filter((item) => {
    if (candidates.some((other) => other !== item && other.contains(item))) return false;
    if (item.classList.contains("reveal") || item.hasAttribute("data-reveal")) return true;
    return item.getBoundingClientRect().top > fold;
  });
  if (!items.length) return;
  items.forEach((item) => {
    if (!item.classList.contains("reveal")) item.setAttribute("data-reveal", "");
  });
  attachScrollReveal(items);
}

/** A small tilt toward the pointer, desktop only. */
export function initTilt(root = document) {
  if (reduced() || !finePointer()) return;
  const items = [...root.querySelectorAll("[data-tilt], .style-chip, .preview-frame, .preview-swatch")].slice(0, 24);
  for (const item of items) {
    let raf = 0;
    const move = (event) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = item.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        item.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-2px)`;
      });
    };
    const leave = () => {
      cancelAnimationFrame(raf);
      item.style.transform = "";
    };
    item.addEventListener("pointermove", move);
    item.addEventListener("pointerleave", leave);
    item.addEventListener("pointerdown", () => item.classList.add("is-pressed"));
    item.addEventListener("pointerup", () => item.classList.remove("is-pressed"));
    item.addEventListener("pointercancel", () => item.classList.remove("is-pressed"));
  }
}

/** The score counts up when it comes into view. */
export function initCountUp(element) {
  if (!element) return;
  const target = Number(element.textContent) || 0;
  if (reduced() || target <= 0) return;
  element.textContent = "0";
  let started = false;
  const box = element.closest(".score-ring, .live-numbers__item, .number-card");
  const run = () => {
    if (started) return;
    started = true;
    if (document.hidden) {
      element.textContent = String(target);
      return;
    }
    if (box) {
      box.classList.add("is-counting");
      window.setTimeout(() => box.classList.remove("is-counting"), 900);
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 900);
      element.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (!("IntersectionObserver" in window)) {
    element.textContent = String(target);
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      run();
      observer.disconnect();
    }
  }, { threshold: 0.4 });
  observer.observe(element);
}

export function initPageLife({ words, score } = {}) {
  if (words) initWords(words);
  initReveals();
  initTilt();
  if (score) initCountUp(score);
}
