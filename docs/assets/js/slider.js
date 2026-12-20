// Uplift — before/after slider. Direct manipulation with Pointer Events.
// The split follows the finger 1:1, works with a mouse, a finger and a keyboard.
// It drifts a little while scrolling past, then settles to the middle.
import { t } from "./i18n.js?v=1.51.0";
import { paintFirst } from "./paint.js?v=1.51.0";
import {
  KEY_STEP,
  compareMode,
  nextSplit,
  scrollSplit,
  splitFromPointer,
} from "../../lib/compare.js?v=1.51.0";

const SETTLE_MS = 160;
const QUIET_MS = 1800;

function reducedMotion() {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function picture(frame, side) {
  const el = frame.querySelector(`[data-compare-${side}]`);
  if (!el) return null;
  const src = el.getAttribute("src") || el.getAttribute("data-src");
  if (src && src !== "about:blank") return el;
  const doc = el.getAttribute("srcdoc");
  if (doc && doc.trim().length > 20) return el;
  return null;
}

/** Fit both pages into the frame with one shared scale and top crop. */
function applyFit(frame, width, height) {
  if (!width) return;
  const fit = width / Math.max(390, Math.min(1280, width));
  frame.style.setProperty("--fit", fit.toFixed(4));
  frame.style.setProperty("--fit-h", `${height / fit}px`);
}

/** Read every compare frame first, then write every style. */
export function fitAllFrames(frames) {
  const measured = [...frames].map((frame) => ({
    frame,
    width: frame.clientWidth,
    height: frame.clientHeight,
  }));
  for (const { frame, width, height } of measured) applyFit(frame, width, height);
  return measured;
}

export function fitCompare(root, measured = null) {
  const frame = root?.matches?.("[data-compare-frame]") ? root : root?.querySelector?.("[data-compare-frame]");
  if (!frame) return () => {};
  const apply = () => {
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    applyFit(frame, width, height);
  };
  if (measured) applyFit(frame, measured.width, measured.height);
  else apply();
  if ("ResizeObserver" in window) {
    frame.__fitObserver?.disconnect();
    frame.__fitObserver = new ResizeObserver(apply);
    frame.__fitObserver.observe(frame);
  }
  if (!frame.__fitBound) {
    addEventListener("resize", apply, { passive: true });
    frame.__fitBound = true;
  }
  return apply;
}

function syncScroll(before, after) {
  if (!before || !after) return;
  // Lazy frames load after setup, so bind again on each frame load.
  let bound = null;
  const bind = () => {
    try {
      const from = before.contentWindow;
      const to = after.contentWindow;
      if (!from || !to || from === bound) return;
      bound = from;
      from.addEventListener(
        "scroll",
        () => {
          try {
            to.scrollTo(from.scrollX, from.scrollY);
          } catch {
            /* the second page may be cross-origin */
          }
        },
        { passive: true },
      );
    } catch {
      /* a cross-origin page cannot be read, and that is fine */
    }
  };
  before.addEventListener("load", bind);
  after.addEventListener("load", bind);
  bind();
}

export function initCompare(root, measured = null) {
  if (!root) return;
  const frame = root.matches?.("[data-compare-frame]") ? root : root.querySelector?.("[data-compare-frame]");
  if (!frame) return;
  fitCompare(frame, measured);
  // A second call (result renders, then fills the frames) refreshes the
  // value and never stacks pointer and key listeners.
  if (frame._cr) return frame._cr();

  const before = picture(frame, "before");
  const after = picture(frame, "after");
  let mode = compareMode({ before: Boolean(before), after: Boolean(after) });
  // A test hook for the one-picture case: /?compare=single
  try {
    if (new URLSearchParams(location.search).get("compare") === "single" && before) mode = "single-before";
  } catch {
    /* no search params, no hook */
  }
  frame.dataset.mode = mode;
  frame.classList.toggle("is-single", mode !== "split");
  frame.classList.toggle("is-single-before", mode === "single-before");
  frame.classList.toggle("is-single-after", mode === "single-after");
  if (mode !== "split") {
    frame.removeAttribute("role");
    frame.removeAttribute("tabindex");
    frame.removeAttribute("aria-valuenow");
    frame.removeAttribute("aria-valuetext");
    return;
  }
  frame.setAttribute("role", "slider");
  frame.setAttribute("tabindex", "0");
  frame.setAttribute("aria-valuemin", "0");
  frame.setAttribute("aria-valuemax", "100");

  let dragging = false;
  let lastInput = 0;
  let settleTimer = 0;
  let scrollFrame = 0;
  let currentValue = 50;
  const buttons = [...(frame.closest("[data-compare],.compare") || frame.parentElement).querySelectorAll("[data-compare-set]")];

  const setSplit = (percent) => {
    currentValue = Math.max(0, Math.min(100, percent));
    frame.style.setProperty("--split", `${currentValue}%`);
    return currentValue;
  };

  const syncButtons = (value) => {
    for (const button of buttons) button.setAttribute("aria-pressed", +button.dataset.compareSet === value);
  };

  const syncValue = () => {
    const value = Math.round(currentValue);
    frame.setAttribute("aria-valuenow", value);
    frame.setAttribute("aria-valuetext", t("compare.value").replace("%d", String(value)));
    syncButtons(value);
  };

  const syncAlt = () => {
    const name = t(frame.getAttribute("data-alt-name"));
    for (const side of ["before", "after"]) {
      const el = frame.querySelector(`[data-compare-${side}]`);
      el.title = el.ariaLabel = `${t(`example.${side}`)}: ${name}`;
    }
  };

  const setValue = (percent) => {
    setSplit(percent);
    syncValue();
  };

  for (const button of buttons) button.onclick = () => {
    lastInput = Date.now();
    setValue(Number(button.dataset.compareSet) || 0);
  };

  const fromPointer = (event) => splitFromPointer(event.clientX, frame.getBoundingClientRect());

  frame.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    lastInput = Date.now();
    frame.classList.add("is-touched");
    dragging = true;
    frame.classList.add("is-dragging");
    try {
      frame.setPointerCapture(event.pointerId);
    } catch {
      /* capture is a bonus, not a requirement */
    }
    // The handle and split move on this paint; the spoken value follows.
    setSplit(fromPointer(event));
    void paintFirst().then(syncValue);
  });

  frame.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    setValue(fromPointer(event));
  });

  const stop = (event) => {
    if (!dragging) return;
    dragging = false;
    frame.classList.remove("is-dragging");
    try {
      frame.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
  };
  frame.addEventListener("pointerup", stop);
  frame.addEventListener("pointercancel", stop);
  frame.addEventListener("lostpointercapture", stop);

  frame.addEventListener("keydown", (event) => {
    const current = Number(frame.getAttribute("aria-valuenow")) || 50;
    const next = nextSplit(current, event.key, { step: KEY_STEP, shift: event.shiftKey });
    if (next === current) return;
    lastInput = Date.now();
    setValue(next);
    event.preventDefault();
  });

  // A little drift while the frame crosses the viewport. With reduced motion
  // it never moves on its own; the handle still works.
  const onScroll = () => {
    if (dragging || reducedMotion() || Date.now() - lastInput < QUIET_MS) return;
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const rect = frame.getBoundingClientRect();
      const height = innerHeight || 1;
      if (rect.bottom < 0 || rect.top > height) return;
      const progress = (height - rect.top) / (height + rect.height);
      setValue(scrollSplit(progress));
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (!dragging && Date.now() - lastInput > QUIET_MS) setValue(50);
      }, SETTLE_MS);
    });
  };

  if (!frame.__scrollBound) {
    addEventListener("scroll", onScroll, { passive: true });
    frame.__scrollBound = onScroll;
  }

  // The spoken value and the pane names are translated. Refresh them when the language changes.
  const refresh = () => {
    syncValue();
    syncAlt();
  };
  document.addEventListener("uplift:lang", refresh);

  const start = frame.getAttribute("aria-valuenow");
  setValue(start && Number.isFinite(+start) ? +start : 50);
  syncAlt();
  frame._cr = refresh;
  syncScroll(before, after);
}

export function initAllCompare() {
  const frames = [...document.querySelectorAll("[data-compare-frame]")];
  const measured = fitAllFrames(frames);
  for (const item of measured) initCompare(item.frame, item);
}
