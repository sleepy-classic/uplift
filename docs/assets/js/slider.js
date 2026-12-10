// Uplift — before/after slider. Direct manipulation with Pointer Events.
// The split follows the finger 1:1, works with a mouse, a finger and a keyboard.
import { t } from "./i18n.js?v=1.5.0";

const PAGE_WIDTH = 1280;

/**
 * Fit both pages into the frame without changing how they render: each iframe
 * keeps a 1280 px desktop viewport and the whole frame is scaled down. Both
 * panes use the same scale and the same top crop.
 */
export function fitCompare(root) {
  const frame = root?.matches?.("[data-compare-frame]") ? root : root?.querySelector?.("[data-compare-frame]");
  if (!frame) return () => {};
  const apply = () => {
    const width = frame.clientWidth;
    if (width > 0) frame.style.setProperty("--fit", (width / PAGE_WIDTH).toFixed(4));
  };
  apply();
  if ("ResizeObserver" in window) {
    frame.__fitObserver?.disconnect();
    frame.__fitObserver = new ResizeObserver(apply);
    frame.__fitObserver.observe(frame);
  }
  if (!frame.__fitBound) {
    window.addEventListener("resize", apply, { passive: true });
    frame.__fitBound = true;
  }
  return apply;
}

export function initCompare(root) {
  if (!root) return;
  const frame = root.matches?.("[data-compare-frame]") ? root : root.querySelector?.("[data-compare-frame]");
  if (!frame) return;
  fitCompare(frame);
  let dragging = false;

  const setValue = (percent) => {
    const value = Math.max(0, Math.min(100, percent));
    frame.style.setProperty("--split", `${value}%`);
    frame.setAttribute("aria-valuenow", String(Math.round(value)));
    frame.setAttribute("aria-valuetext", t("compare.value").replace("%d", String(Math.round(value))));
  };

  const fromPointer = (event) => {
    const rect = frame.getBoundingClientRect();
    if (!rect.width) return 50;
    return ((event.clientX - rect.left) / rect.width) * 100;
  };

  frame.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    frame.classList.add("is-touched");
    dragging = true;
    frame.classList.add("is-dragging");
    try {
      frame.setPointerCapture(event.pointerId);
    } catch {
      /* capture is a bonus, not a requirement */
    }
    setValue(fromPointer(event));
    event.preventDefault();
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
    const step = event.shiftKey ? 10 : 2;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      setValue(current - step);
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      setValue(current + step);
    } else if (event.key === "Home") {
      setValue(0);
    } else if (event.key === "End") {
      setValue(100);
    } else {
      return;
    }
    event.preventDefault();
  });

  setValue(Number(frame.getAttribute("aria-valuenow")) || 50);
}

export function initAllCompare() {
  document.querySelectorAll("[data-compare-frame]").forEach(initCompare);
}
