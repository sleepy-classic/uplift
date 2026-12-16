// Uplift — the upgrade animation. The old page breaks into pieces, a gold
// light runs across, and the new sections assemble one by one. It never takes
// a click and it keeps still for less motion.

const OLD = [
  [6, 22],
  [3, 12],
  [3, 12],
  [2, 10],
  [2, 10],
  [2, 10],
  [4, 14],
  [2, 14],
];

const NEW = [
  [6, 18],
  [2, 26],
  [4, 26],
  [3, 12],
  [3, 12],
  [2, 10],
  [2, 10],
  [2, 10],
];

const STEP_MS = 2600;

function blocks(list, kind) {
  return list
    .map(([span, height], index) => `<span class="craft__block craft__block--${kind}" style="--i:${index};--span:${span};--h:${height}"></span>`)
    .join("");
}

/**
 * Starts the animation in a host element and answers with two endings.
 * Steps are plain strings from the page's own words, in the page language.
 */
export function startCraft(host, steps = []) {
  const idle = { done() {}, fail() {} };
  if (!host) return idle;
  const still = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  // A second build cancels the first one's timers, so a retry never hides itself.
  host.__craftStop?.();
  host.hidden = false;
  host.classList.add("craft");
  host.classList.toggle("is-still", still);
  host.innerHTML = `<div class="craft__stage" aria-hidden="true">
    <div class="craft__old">${blocks(OLD, "old")}</div>
    <div class="craft__new">${blocks(NEW, "new")}</div>
    <span class="craft__glint"></span>
  </div>
  <ol class="craft__steps" aria-hidden="true"></ol>`;

  const list = host.querySelector(".craft__steps");
  const items = [];
  for (const label of steps) {
    const item = document.createElement("li");
    item.textContent = label;
    list.append(item);
    items.push(item);
  }

  let step = 0;
  const paint = (index) => {
    items.forEach((item, i) => item.classList.toggle("is-on", i <= index));
  };
  paint(0);

  let timer = 0;
  let hideTimer = 0;
  if (items.length > 1) {
    timer = window.setInterval(() => {
      step = Math.min(items.length - 1, step + 1);
      paint(step);
    }, STEP_MS);
  }

  const stop = (ok) => {
    window.clearInterval(timer);
    window.clearTimeout(hideTimer);
    timer = 0;
    paint(items.length - 1);
    host.classList.add(ok ? "is-done" : "is-failed");
    hideTimer = window.setTimeout(() => {
      host.hidden = true;
      host.classList.remove("is-done", "is-failed");
    }, 900);
  };

  host.__craftStop = () => {
    window.clearInterval(timer);
    window.clearTimeout(hideTimer);
  };

  const stage = (index) => {
    const next = Math.max(0, Math.min(items.length - 1, Number(index) || 0));
    step = Math.max(step, next);
    paint(step);
  };

  return { done: () => stop(true), fail: () => stop(false), stage };
}
