// Uplift — the browser side of the upgrade job.
// The job id lives in sessionStorage, so a reload can pick the job up again.
// Pure functions only, so the node tests can check the loop and the store.

export const JOB_KEY = "uplift:upgrade-job";

export function saveStoredJob(storage, job) {
  try {
    storage.setItem(JOB_KEY, JSON.stringify(job));
  } catch {
    /* private mode: the job still runs in this tab */
  }
}

export function loadStoredJob(storage, url = "") {
  try {
    const raw = storage.getItem(JOB_KEY);
    if (!raw) return null;
    const job = JSON.parse(raw);
    if (!job || typeof job.id !== "string" || !job.id) return null;
    if (url && job.url && job.url !== url) return null;
    return job;
  } catch {
    return null;
  }
}

export function clearStoredJob(storage) {
  try {
    storage.removeItem(JOB_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** The step words live in the page dictionary under this key. */
export function stepLabelKey(step) {
  return `upgrade.step.${step || "read"}`;
}

/**
 * Drive the job: one step per poll, two seconds apart, until the job stops
 * being "running". The server caps the job at fifteen minutes; this loop has
 * the same cap, so a lost answer never spins forever.
 */
export async function runJobLoop({
  start,
  step,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  interval = 2000,
  maxPolls = 450,
  onJob = () => {},
}) {
  let job = await start();
  onJob(job);
  let polls = 0;
  while (job && job.status === "running" && polls < maxPolls) {
    await wait(interval);
    job = await step(job.id);
    onJob(job);
    polls += 1;
  }
  return job;
}
