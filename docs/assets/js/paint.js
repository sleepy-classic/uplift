// Uplift — answer the tap before the work.
//
// A press gets its visible change on the next paint, and only then does the
// heavy part run. `scheduler.yield()` hands the thread back to the browser;
// where it is missing, one frame and a timeout do the same job.

/** Let the browser paint and handle input, then continue. */
export function afterPaint() {
  if (typeof scheduler === "object" && scheduler && typeof scheduler.yield === "function") {
    return scheduler.yield();
  }
  return new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}

/** Make the visible change, paint it, then continue with the rest. */
export async function paintFirst(paint) {
  if (typeof paint === "function") paint();
  await afterPaint();
}

/** Run once after the browser has painted the current screen. */
export const afterFirstPaint = (fn) => requestAnimationFrame(() => setTimeout(fn));

/** Run the work after the typing stops. */
export function debounce(fn, wait = 180) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/**
 * Build a long list in slices, so no single task holds the thread. Each slice
 * gets its own turn, and the page stays answerable between them.
 */
export async function buildInChunks(items, render, chunk = 40) {
  for (let index = 0; index < items.length; index += chunk) {
    render(items.slice(index, index + chunk), index);
    if (index + chunk < items.length) await afterPaint();
  }
}
