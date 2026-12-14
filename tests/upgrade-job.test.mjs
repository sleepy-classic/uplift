import test from "node:test";
import assert from "node:assert/strict";
import {
  JOB_KEY,
  clearStoredJob,
  loadStoredJob,
  runJobLoop,
  saveStoredJob,
  stepLabelKey,
} from "../docs/lib/upgrade-job.js";

function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    size: () => map.size,
  };
}

const job = (over = {}) => ({ id: "11111111-2222-3333-4444-555555555555", url: "https://shop.de/", status: "running", step: "write", ...over });

test("a job id survives a reload in the same tab", () => {
  const storage = fakeStorage();
  saveStoredJob(storage, job());
  const back = loadStoredJob(storage, "https://shop.de/");
  assert.equal(back.id, job().id);
  assert.equal(back.step, "write");
});

test("a stored job for another page is not picked up", () => {
  const storage = fakeStorage();
  saveStoredJob(storage, job());
  assert.equal(loadStoredJob(storage, "https://other.de/"), null);
});

test("a broken or empty store gives no job", () => {
  assert.equal(loadStoredJob(fakeStorage(), "https://shop.de/"), null);
  assert.equal(loadStoredJob(fakeStorage({ [JOB_KEY]: "not json" }), "https://shop.de/"), null);
  assert.equal(loadStoredJob(fakeStorage({ [JOB_KEY]: '{"id":""}' }), ""), null);
});

test("clearing the store forgets the job", () => {
  const storage = fakeStorage();
  saveStoredJob(storage, job());
  clearStoredJob(storage);
  assert.equal(loadStoredJob(storage, "https://shop.de/"), null);
});

test("the loop polls every two seconds and stops when the job is done", async () => {
  const waits = [];
  const seen = [];
  let calls = 0;
  const final = await runJobLoop({
    start: async () => job({ status: "running" }),
    step: async (id) => {
      calls += 1;
      assert.equal(id, job().id);
      return calls < 3 ? job({ status: "running" }) : job({ status: "done", result: { html: "<html></html>" } });
    },
    wait: async (ms) => waits.push(ms),
    onJob: (next) => seen.push(next.status),
  });
  assert.equal(final.status, "done");
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2000, 2000, 2000]);
  assert.deepEqual(seen, ["running", "running", "running", "done"]);
});

test("a failed step stops the loop and keeps the step name", async () => {
  let calls = 0;
  const final = await runJobLoop({
    start: async () => job(),
    step: async () => {
      calls += 1;
      return job({ status: "failed", error: { step: "write", message: "The page writer answered 500." } });
    },
    wait: async () => {},
  });
  assert.equal(calls, 1);
  assert.equal(final.status, "failed");
  assert.equal(final.error.step, "write");
});

test("the loop has the same fifteen minute cap as the server", async () => {
  let calls = 0;
  const final = await runJobLoop({
    start: async () => job(),
    step: async () => {
      calls += 1;
      return job({ status: "running" });
    },
    wait: async () => {},
    maxPolls: 5,
  });
  assert.equal(calls, 5);
  assert.equal(final.status, "running");
});

test("a reload picks the stored job up from its id", async () => {
  const storage = fakeStorage();
  saveStoredJob(storage, job());
  const stored = loadStoredJob(storage, "https://shop.de/");
  const ids = [];
  const final = await runJobLoop({
    start: async () => job({ id: stored.id, status: "running" }),
    step: async (id) => {
      ids.push(id);
      return job({ id, status: "done", result: { html: "<html></html>" } });
    },
    wait: async () => {},
  });
  assert.deepEqual(ids, [stored.id]);
  assert.equal(final.status, "done");
});

test("step words come from the page dictionary", () => {
  assert.equal(stepLabelKey("read"), "upgrade.step.read");
  assert.equal(stepLabelKey("write"), "upgrade.step.write");
  assert.equal(stepLabelKey("save"), "upgrade.step.save");
  assert.equal(stepLabelKey(""), "upgrade.step.read");
});
