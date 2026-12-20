import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseHTML } from "linkedom";
import { extractPromptAnswers, initSharpen, sharpenPrompt } from "../docs/assets/js/sharpen.js";
import { BUILD_EXTRA } from "../docs/assets/js/i18n-build-extra.js";

const NEW_KEYS = [
  "build.sharpen.open",
  "build.sharpen.q1",
  "build.sharpen.q1Hint",
  "build.sharpen.q2",
  "build.sharpen.q2Hint",
  "build.sharpen.back",
  "build.sharpen.next",
  "build.sharpen.use",
  "build.sharpen.keep",
  "build.sharpen.result",
  "build.sharpen.businessLine",
  "build.sharpen.audienceLine",
  "build.sharpen.finalLine",
];

const FINAL_LINE = "Use realistic content and a phone-first layout.";

function fixture(prompt = "") {
  const html = `<!doctype html><html><body>
    <form data-builder>
      <textarea id="build-brief" name="brief">${prompt}</textarea>
      <button type="button" data-sharpen-open aria-expanded="false" aria-controls="sharpen-panel">Sharpen my prompt</button>
      <section id="sharpen-panel" data-sharpen-panel hidden>
        <div data-sharpen-step="1">
          <label for="sharpen-business">What is the business or person called, and what does it do?</label>
          <input id="sharpen-business" data-sharpen-business>
        </div>
        <div data-sharpen-step="2" hidden>
          <label for="sharpen-audience">Who is the site for?</label>
          <input id="sharpen-audience" data-sharpen-audience>
        </div>
        <div data-sharpen-result hidden>
          <label for="sharpen-result-text">Your sharpened prompt</label>
          <textarea id="sharpen-result-text" data-sharpen-result-text></textarea>
        </div>
        <div>
          <button type="button" data-sharpen-back hidden>Back</button>
          <button type="button" data-sharpen-next>Next</button>
          <button type="button" data-sharpen-use hidden>Use this prompt</button>
          <button type="button" data-sharpen-keep>Keep my own</button>
        </div>
      </section>
    </form>
  </body></html>`;
  const { document, window } = parseHTML(html);
  const brief = document.querySelector("#build-brief");
  let submits = 0;
  document.querySelector("form").addEventListener("submit", (event) => {
    submits++;
    event.preventDefault();
  });
  const focusCalls = [];
  brief.focus = () => focusCalls.push("brief");
  const api = initSharpen({ root: document, brief });
  const click = (selector) => document.querySelector(selector).dispatchEvent(new window.Event("click"));
  const key = (target, keyName) => {
    const event = new window.Event("keydown", { bubbles: true });
    event.key = keyName;
    target.dispatchEvent(event);
    return event;
  };
  return { document, window, brief, api, click, key, focusCalls, get submits() { return submits; } };
}

test("template output keeps the visitor's words first for the bakery example", () => {
  const prompt = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
  const answers = extractPromptAnswers(prompt);
  assert.deepEqual(answers, { business: "a bakery in Leipzig", audience: "" });
  assert.equal(
    sharpenPrompt(prompt, answers),
    `${prompt}\n\nBusiness: a bakery in Leipzig\n\n${FINAL_LINE}`,
  );
});

test("template output adds both optional answers for the electrician example", () => {
  const prompt = "an electrician in Dresden, emergency call-outs, fair fixed prices";
  assert.deepEqual(extractPromptAnswers(prompt), { business: "an electrician in Dresden", audience: "" });
  assert.equal(
    sharpenPrompt(prompt, { business: "Elektro Meyer", audience: "households with an emergency" }),
    `${prompt}\n\nBusiness: Elektro Meyer\n\nWho it is for: households with an emergency\n\n${FINAL_LINE}`,
  );
});

test("both optional answers are prefilled from the prompt where it answers them", () => {
  assert.deepEqual(
    extractPromptAnswers("Bäckerei Sommer, a bakery in Leipzig, open 6:30 to 18:00 for families who order bread"),
    { business: "Bäckerei Sommer, a bakery in Leipzig", audience: "families who order bread" },
  );
  assert.deepEqual(
    extractPromptAnswers("for customers who book, a yoga studio in Berlin"),
    { business: "a yoga studio in Berlin", audience: "customers who book" },
  );
  assert.deepEqual(
    extractPromptAnswers("Leipzig'te bir fırın, aileler için, koyu ekmek"),
    { business: "Leipzig'te bir fırın", audience: "aileler" },
  );
});

test("empty optional answers leave no empty labels", () => {
  const prompt = "a bakery in Leipzig, dark bread";
  assert.equal(sharpenPrompt(prompt, {}, {}), `${prompt}\n\n${FINAL_LINE}`);
  assert.equal(sharpenPrompt(prompt, { business: "", audience: " " }), `${prompt}\n\n${FINAL_LINE}`);
  assert.equal(sharpenPrompt("", {}, {}), FINAL_LINE);
  assert.equal(
    sharpenPrompt("", { business: "Bäckerei Sommer", audience: "local families" }),
    `Business: Bäckerei Sommer\n\nWho it is for: local families\n\n${FINAL_LINE}`,
  );
});

test("Use this prompt replaces the main box text and closes the panel", () => {
  const prompt = "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders";
  const page = fixture(prompt);
  page.click("[data-sharpen-open]");
  assert.equal(page.document.querySelector("[data-sharpen-panel]").hidden, false);
  assert.equal(page.document.querySelector("[data-sharpen-business]").value, "a bakery in Leipzig");
  assert.equal(page.document.querySelector("[data-sharpen-audience]").value, "");
  assert.equal(page.document.querySelector('[data-sharpen-step="1"]').hidden, false);
  assert.equal(page.document.querySelector('[data-sharpen-step="2"]').hidden, true);

  page.document.querySelector("[data-sharpen-business]").value = "Bäckerei Sommer";
  page.key(page.document.querySelector("[data-sharpen-business]"), "Enter");
  assert.equal(page.document.querySelector('[data-sharpen-step="2"]').hidden, false);
  page.document.querySelector("[data-sharpen-audience]").value = "families in Leipzig";
  page.click("[data-sharpen-next]");
  const result = page.document.querySelector("[data-sharpen-result-text]");
  assert.equal(
    result.value,
    `${prompt}\n\nBusiness: Bäckerei Sommer\n\nWho it is for: families in Leipzig\n\n${FINAL_LINE}`,
  );
  result.value = "Edited prompt\n\nBusiness: Bäckerei Sommer";
  page.click("[data-sharpen-use]");
  assert.equal(page.brief.value, "Edited prompt\n\nBusiness: Bäckerei Sommer");
  assert.equal(page.document.querySelector("[data-sharpen-panel]").hidden, true);
  assert.equal(page.document.querySelector("[data-sharpen-open]").getAttribute("aria-expanded"), "false");
  assert.equal(page.submits, 0);
  assert.ok(page.focusCalls.length > 0);
});

test("Keep my own leaves the box untouched and closes the panel", () => {
  const prompt = "my own words";
  const page = fixture(prompt);
  page.click("[data-sharpen-open]");
  page.click("[data-sharpen-next]");
  page.click("[data-sharpen-next]");
  assert.notEqual(page.document.querySelector("[data-sharpen-result-text]").value, prompt);
  page.click("[data-sharpen-keep]");
  assert.equal(page.brief.value, prompt);
  assert.equal(page.document.querySelector("[data-sharpen-panel]").hidden, true);
  assert.equal(page.submits, 0);
  assert.ok(page.focusCalls.length > 0);
});

test("Escape closes the panel and returns focus to the prompt box", () => {
  const page = fixture("a bakery in Leipzig");
  page.click("[data-sharpen-open]");
  page.key(page.document, "Escape");
  assert.equal(page.document.querySelector("[data-sharpen-panel]").hidden, true);
  assert.equal(page.document.querySelector("[data-sharpen-open]").getAttribute("aria-expanded"), "false");
  assert.equal(page.brief.value, "a bakery in Leipzig");
  assert.ok(page.focusCalls.length > 0);
});

test("the panel makes no network call and cannot start a build", async () => {
  const source = await readFile("docs/assets/js/sharpen.js", "utf8");
  assert.equal(/\bfetch\s*\(/.test(source), false);
  let fetches = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    fetches++;
    throw new Error("the prompt panel must not fetch");
  };
  try {
    const page = fixture("a bakery in Leipzig");
    page.click("[data-sharpen-open]");
    page.key(page.document.querySelector("[data-sharpen-business]"), "Enter");
    page.key(page.document.querySelector("[data-sharpen-audience]"), "Enter");
    page.click("[data-sharpen-use]");
    page.click("[data-sharpen-open]");
    page.click("[data-sharpen-keep]");
    assert.equal(fetches, 0);
    assert.equal(page.submits, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("the served build page has button controls for the panel and the existing no-account note by the prompt", async () => {
  const html = await readFile("docs/build.html", "utf8");
  const { document } = parseHTML(html);
  const panel = document.querySelector("[data-sharpen-panel]");
  assert.ok(panel);
  const buttons = [...panel.querySelectorAll("button")];
  assert.ok(buttons.length >= 4);
  for (const button of buttons) assert.equal(button.getAttribute("type"), "button");
  const tools = document.querySelector(".build-prompt-tools");
  assert.ok(tools);
  assert.equal(tools.querySelector("[data-build-note]").getAttribute("data-i18n"), "build.note");
  const brief = document.querySelector("#build-brief");
  assert.match(brief.getAttribute("aria-describedby"), /\bbuild-note\b/);
  assert.ok(brief.compareDocumentPosition(tools) & 4);
});

test("every new sharpen key is present and translated in all five languages", () => {
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const pack = BUILD_EXTRA[lang];
    assert.ok(pack, `missing language pack ${lang}`);
    for (const key of NEW_KEYS) {
      assert.equal(typeof pack[key], "string", `${lang} missing ${key}`);
      assert.ok(pack[key].trim().length > 0, `${lang} has empty ${key}`);
    }
    assert.match(pack["build.sharpen.businessLine"], /\{answer\}/);
    assert.match(pack["build.sharpen.audienceLine"], /\{answer\}/);
  }
});
