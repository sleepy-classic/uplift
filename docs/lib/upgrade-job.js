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

function abortError(signal) {
  const error = new Error("Aborted");
  error.name = "AbortError";
  error.reason = signal?.reason;
  return error;
}

/** Wait between polls, but wake at once when the caller aborts. */
export function waitOrAbort(ms, signal = null) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(signal));
      return;
    }
    let timer = 0;
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Drive the job: the first step runs at once, because start() only did the
 * read step and waiting two seconds there is dead time. Later steps are two
 * seconds apart, until the job stops being "running". The server caps the job
 * at fifteen minutes; this loop has the same cap, so a lost answer never
 * spins forever.
 *
 * With a `signal`, an abort stops the wait, the next step and the callbacks:
 * an older poller cannot keep asking or paint over a newer one.
 */
export async function runJobLoop({
  start,
  step,
  wait = waitOrAbort,
  interval = 2000,
  maxPolls = 450,
  onJob = () => {},
  signal = null,
}) {
  if (signal?.aborted) throw abortError(signal);
  let job = await start();
  if (signal?.aborted) throw abortError(signal);
  onJob(job);
  let polls = 0;
  while (job && job.status === "running" && polls < maxPolls) {
    if (polls > 0) {
      await wait(interval, signal);
      if (signal?.aborted) throw abortError(signal);
    }
    job = await step(job.id);
    if (signal?.aborted) throw abortError(signal);
    onJob(job);
    polls += 1;
  }
  return job;
}
