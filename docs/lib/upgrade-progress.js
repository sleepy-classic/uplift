// Uplift — the words and the bar while a page is rebuilt.
// The browser can see two real steps: the model write and the account save.
// The page was already read and scored before this point, so no step here
// repeats that work. Pure functions only, so the node tests can check them.

export const UPGRADE_STEPS = ["write", "save"];

/** "0:07", "1:02". Never negative, never longer than the cap. */
export function formatElapsed(ms) {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** A creeping bar that stops at 92 percent until the page is really there. */
export function barPercent(ms) {
  const elapsed = Math.max(0, Number(ms) || 0);
  return Math.min(92, Math.round(6 + 86 * (1 - Math.exp(-elapsed / 45000))));
}

/** One honest line: the step that is running now and how long it took. */
export function progressLine(label, ms) {
  return `${label} · ${formatElapsed(ms)}`;
}

/** Which plain sentence fits this step and this failure. */
export function errorKey(step, reason) {
  if (reason === "timeout") return `upgrade.step.${step}.tooLong`;
  // A page that is too large gets the server's own plain sentence as detail.
  return `upgrade.step.${step}.failed`;
}

/** timeout, too large, or a plain failure. */
export function errorReason(error) {
  if (!error) return "failed";
  if (error.name === "AbortError") return "timeout";
  if (Number(error.status) === 413) return "large";
  return "failed";
}

/**
 * Run the steps in order. Each finished step keeps its value, so a run that
 * starts again at `from` never repeats the work that already finished.
 * Returns the failed step and the last good value instead of throwing.
 */
export async function runUpgradeSteps(steps, { from = 0, context = null, onStep = () => {} } = {}) {
  let value = context;
  for (let index = Math.max(0, from); index < steps.length; index += 1) {
    const step = steps[index];
    onStep({ id: step.id, index, running: true });
    try {
      value = await step.run(value);
    } catch (error) {
      return { ok: false, step: step.id, index, value, error };
    }
    onStep({ id: step.id, index, running: false });
  }
  return { ok: true, index: steps.length, value };
}
