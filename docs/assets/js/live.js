// Uplift — the desktop life layer for our own pages.
// One canvas of slow gold light on ink, 30 fps at most, paused when the tab is
// hidden, and nothing at all when the system asks for less motion.
// Also: word-by-word headline, scroll reveals, pointer tilt and a score count.

const GOLD = ["#e6d6b8", "#9a6828", "#f3e6c8"];
const FPS = 30;

function reduced() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function finePointer() {
  return window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function tint(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function sprite(hex) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, tint(hex, 0.62));
  gradient.addColorStop(1, tint(hex, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

export function initLiveCanvas(canvas) {
  if (!canvas || reduced() || !canvas.getContext) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const sprites = GOLD.map(sprite);
  let width = 0;
  let height = 0;
  let visible = !document.hidden;
  let frame = 0;
  let last = 0;
  let scroll = 0;
  let drift = 0;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);

  const size = () => {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
  };

  const blob = (x, y, r, image, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };

  const draw = (time) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const t = (time || 0) / 1000;
    drift += (scroll - drift) * 0.05;
    const base = Math.min(width, height);
    blob(width * 0.2 + Math.sin(t * 0.2) * width * 0.05, height * 0.24 + Math.cos(t * 0.17) * height * 0.05 - drift * 0.05, base * 0.5, sprites[0], 0.2);
    blob(width * 0.82 + Math.cos(t * 0.15) * width * 0.05, height * 0.16 + Math.sin(t * 0.19) * height * 0.04, base * 0.42, sprites[1], 0.16);
    blob(width * 0.55 + Math.sin(t * 0.12 + 2) * width * 0.06, height * 0.7 + Math.cos(t * 0.14) * height * 0.05, base * 0.46, sprites[2], 0.09);
  };

  const loop = (time) => {
    frame = 0;
    if (!visible) return;
    if (time - last < 1000 / FPS) {
      frame = requestAnimationFrame(loop);
      return;
    }
    last = time;
    draw(time);
    frame = requestAnimationFrame(loop);
  };

  const start = () => {
    if (!frame && visible) frame = requestAnimationFrame(loop);
  };

  const onScroll = () => {
    scroll = window.scrollY || 0;
  };
  const onVisibility = () => {
    visible = !document.hidden;
    if (visible) start();
  };
  const onResize = () => {
    size();
    draw(performance.now());
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  size();
  draw(performance.now());
  start();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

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

/** Sections and cards come in as they reach the screen. */
export function initReveals(root = document) {
  if (reduced()) return;
  const items = [...root.querySelectorAll("main > section:not(.hero):not(.for-hero), main .glass:not(.hero__panel), main .result-panel")].slice(0, 30);
  if (!items.length) return;
  items.forEach((item) => item.setAttribute("data-reveal", ""));
  if (!("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-in"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });
  items.forEach((item) => observer.observe(item));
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

export function initPageLife({ canvas, words, score } = {}) {
  initLiveCanvas(canvas || document.querySelector("[data-live-canvas]"));
  if (words) initWords(words);
  initReveals();
  initTilt();
  if (score) initCountUp(score);
}
