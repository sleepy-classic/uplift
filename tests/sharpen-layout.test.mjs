// Uplift — real layout checks for the prompt panel in a browser. No pixel
// snapshots: only geometry, clipping, focus order and material checks.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const docs = path.join(root, "docs");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

async function launchBrowser() {
  const args = ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"];
  try {
    return await chromium.launch({ headless: true, args });
  } catch (firstError) {
    // In this sandbox Chromium needs the local runtime libraries in .tmp/libs.
    const libDir = path.join(root, ".tmp/libs/root/usr/lib/x86_64-linux-gnu");
    if (!existsSync(path.join(libDir, "libnss3.so"))) return null;
    const executablePath = chromium.executablePath();
    process.env.LD_LIBRARY_PATH = [libDir, path.join(root, ".tmp/libs/root/lib/x86_64-linux-gnu"), process.env.LD_LIBRARY_PATH]
      .filter(Boolean)
      .join(":");
    process.env.FONTCONFIG_FILE = path.join(root, ".tmp/libs/fonts.conf");
    process.env.HOME = path.join(root, ".tmp/libs/root");
    try {
      return await chromium.launch({ headless: true, executablePath, args });
    } catch {
      return null;
    }
  }
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (request, response) => {
      try {
        const url = new URL(request.url, "http://127.0.0.1");
        if (url.pathname.startsWith("/build/api") || url.pathname.startsWith("/publish/api")) {
          response.writeHead(404, { "content-type": "application/json" });
          response.end("{}");
          return;
        }
        let rel = decodeURIComponent(url.pathname);
        if (rel === "/build" || rel === "/pricing") rel += ".html";
        if (rel.endsWith("/")) rel += "index.html";
        const file = path.normalize(path.join(docs, rel));
        if (!file.startsWith(docs + path.sep)) {
          response.writeHead(403);
          response.end();
          return;
        }
        const data = await readFile(file);
        response.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
        response.end(data);
      } catch {
        response.writeHead(404, { "content-type": "text/plain" });
        response.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

function measure() {
  const panel = document.querySelector("[data-sharpen-panel]");
  const panelRect = panel.getBoundingClientRect();
  const style = getComputedStyle(panel);
  const visibleButtons = [...panel.querySelectorAll("button")]
    .filter((button) => !button.hidden)
    .map((button) => {
      const rect = button.getBoundingClientRect();
      return {
        id: button.getAttribute("data-sharpen-next") !== null ? "next"
          : button.getAttribute("data-sharpen-back") !== null ? "back"
          : button.getAttribute("data-sharpen-use") !== null ? "use"
          : button.getAttribute("data-sharpen-keep") !== null ? "keep"
          : "other",
        height: rect.height,
        clipped: button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1,
      };
    });
  const labels = [...panel.querySelectorAll("label, .sharpen-hint")]
    .filter((label) => {
      const box = label.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    })
    .map((label) => ({
      text: label.textContent.trim().slice(0, 40),
      clipped: label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1,
    }));
  const submit = document.querySelector("[data-build-submit]");
  return {
    viewport: { width: innerWidth, height: innerHeight },
    panel: {
      top: panelRect.top,
      bottom: panelRect.bottom,
      left: panelRect.left,
      right: panelRect.right,
      docTop: panelRect.top + scrollY,
      docBottom: panelRect.bottom + scrollY,
    },
    activeId: document.activeElement?.id || "",
    activeData: document.activeElement
      ? ["open", "business", "audience", "result-text", "back", "next", "use", "keep"]
          .find((key) => document.activeElement.getAttribute(`data-sharpen-${key}`) !== null) || ""
      : "",
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth,
    backgroundImage: style.backgroundImage,
    backgroundColor: style.backgroundColor,
    boxShadow: style.boxShadow,
    borderRadius: style.borderRadius,
    borderTopStyle: style.borderTopStyle,
    buttons: visibleButtons,
    labels,
    submit: { docTop: submit.getBoundingClientRect().top + scrollY },
    docHeight: document.documentElement.scrollHeight,
    panelClip: panel.scrollWidth > panel.clientWidth + 1 || panel.scrollHeight > panel.clientHeight + 1,
    textarea: (() => {
      const textarea = document.querySelector("[data-sharpen-result-text]");
      if (!textarea || textarea.hidden || !textarea.closest("[data-sharpen-result]:not([hidden])")) return null;
      const box = textarea.getBoundingClientRect();
      const textStyle = getComputedStyle(textarea);
      const line = parseFloat(textStyle.lineHeight) || parseFloat(textStyle.fontSize) * 1.5;
      const padding = parseFloat(textStyle.paddingTop) + parseFloat(textStyle.paddingBottom)
        + parseFloat(textStyle.borderTopWidth) + parseFloat(textStyle.borderBottomWidth);
      return { height: box.height, fourLines: line * 4 + padding };
    })(),
  };
}

test("the prompt panel fits, stays material, and keeps keyboard order at 320, 390 and 1280 px", async (t) => {
  const browser = await launchBrowser();
  if (!browser) {
    t.skip("Chromium is not available in this environment");
    return;
  }
  const server = await startServer();
  try {
    for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      for (const lang of ["en", "de"]) {
        const context = await browser.newContext({
          viewport: size,
          colorScheme: "dark",
          serviceWorkers: "block",
          reducedMotion: "reduce",
        });
        await context.addInitScript(({ lang }) => {
          try {
            localStorage.setItem("uplift:lang", lang);
            localStorage.setItem("uplift:theme", "dark");
          } catch {}
        }, { lang });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        await page.goto(`${server.url}/build?lang=${lang}`, { waitUntil: "networkidle" });
        await page.waitForSelector(".page[data-hydrated='true']");
        await page.evaluate(() => document.fonts?.ready);
        await page.locator("#build-brief").fill(
          lang === "en"
            ? "a bakery in Leipzig, dark bread, open 6:30 to 18:00, pre-orders"
            : "eine Bäckerei in Leipzig, dunkles Brot, geöffnet 6:30 bis 18:00, Vorbestellungen",
        );
        const before = await page.evaluate(measure);
        await page.locator("[data-sharpen-open]").click();
        await page.waitForTimeout(50);
        const openState = await page.evaluate(measure);
        assert.equal(errors.length, 0, `${size.width}/${lang}: page errors: ${errors.join("; ")}`);
        assert.equal(openState.activeId, "sharpen-business", `${size.width}/${lang}: focus enters the first field`);
        assert.ok(openState.panel.left >= -0.5 && openState.panel.right <= openState.viewport.width + 0.5, `${size.width}/${lang}: panel is inside horizontally`);
        assert.ok(openState.panel.top >= -0.5 && openState.panel.bottom <= openState.viewport.height + 0.5, `${size.width}/${lang}: panel is fully inside the viewport`);
        assert.ok(openState.scrollWidth <= openState.innerWidth, `${size.width}/${lang}: no horizontal overflow`);
        assert.ok(openState.backgroundImage.includes("radial-gradient") && openState.backgroundImage.includes("linear-gradient"), `${size.width}/${lang}: panel has the glass and gold material`);
        assert.notEqual(openState.boxShadow, "none", `${size.width}/${lang}: panel has a card shadow`);
        assert.equal(openState.borderRadius, "22px", `${size.width}/${lang}: panel uses the card radius`);
        const alphaMatch = /rgba\([^)]*,\s*([\d.]+)\)/.exec(openState.backgroundColor);
        assert.ok(!alphaMatch || Number(alphaMatch[1]) >= 0.95, `${size.width}/${lang}: panel is not see-through over the page`);
        assert.ok(openState.buttons.length >= 2 && openState.buttons.every((button) => button.height >= 44), `${size.width}/${lang}: buttons are at least 44 px tall`);
        assert.ok(openState.buttons.every((button) => !button.clipped), `${size.width}/${lang}: button text is not clipped`);
        assert.ok(openState.labels.every((label) => !label.clipped), `${size.width}/${lang}: labels and hints are not clipped`);
        assert.equal(openState.panelClip, false, `${size.width}/${lang}: panel content does not clip`);
        assert.ok(Math.abs(openState.submit.docTop - before.submit.docTop) <= 1, `${size.width}/${lang}: the panel does not push the Build button`);
        assert.ok(Math.abs(openState.docHeight - before.docHeight) <= 1, `${size.width}/${lang}: the panel does not change page height`);
        assert.ok(openState.panel.docBottom <= openState.submit.docTop + 1, `${size.width}/${lang}: the panel does not cover the Build button`);

        await page.locator("[data-sharpen-business]").fill("Bäckerei Sommer");
        await page.locator("[data-sharpen-next]").click();
        await page.waitForTimeout(50);
        const q2 = await page.evaluate(measure);
        assert.equal(q2.activeId, "sharpen-audience", `${size.width}/${lang}: second field takes focus`);
        assert.ok(q2.panel.top >= -0.5 && q2.panel.bottom <= q2.viewport.height + 0.5, `${size.width}/${lang}: second step stays inside the viewport`);
        assert.ok(q2.scrollWidth <= q2.innerWidth, `${size.width}/${lang}: second step has no horizontal overflow`);
        assert.ok(q2.buttons.every((button) => button.height >= 44 && !button.clipped), `${size.width}/${lang}: second step buttons fit`);

        await page.locator("[data-sharpen-audience]").fill(lang === "en" ? "families in Leipzig" : "Familien in Leipzig");
        await page.locator("[data-sharpen-next]").click();
        await page.waitForTimeout(50);
        const result = await page.evaluate(measure);
        assert.equal(result.activeId, "sharpen-result-text", `${size.width}/${lang}: text area takes focus`);
        assert.ok(result.panel.top >= -0.5 && result.panel.bottom <= result.viewport.height + 0.5, `${size.width}/${lang}: result step is fully inside the viewport`);
        assert.ok(result.panel.left >= -0.5 && result.panel.right <= result.viewport.width + 0.5, `${size.width}/${lang}: result panel is inside horizontally`);
        assert.ok(result.scrollWidth <= result.innerWidth, `${size.width}/${lang}: result step has no horizontal overflow`);
        assert.ok(result.buttons.length === 2 && result.buttons.every((button) => button.height >= 44), `${size.width}/${lang}: result buttons are at least 44 px tall`);
        assert.ok(result.buttons.every((button) => !button.clipped), `${size.width}/${lang}: result button text is not clipped`);
        assert.ok(result.labels.every((label) => !label.clipped), `${size.width}/${lang}: result labels do not clip`);
        assert.ok(result.textarea && result.textarea.height >= result.textarea.fourLines, `${size.width}/${lang}: text area is tall enough for four lines`);
        const promptFits = await page.locator("[data-sharpen-result-text]").evaluate((textarea) => textarea.scrollHeight <= textarea.clientHeight + 1);
        assert.equal(promptFits, true, `${size.width}/${lang}: rewritten prompt has no clipped lines`);
        const fourLineFits = await page.locator("[data-sharpen-result-text]").evaluate((textarea) => {
          const original = textarea.value;
          textarea.value = "line one\nline two\nline three\nline four";
          const fits = textarea.scrollHeight <= textarea.clientHeight;
          textarea.value = original;
          return fits;
        });
        assert.equal(fourLineFits, true, `${size.width}/${lang}: four lines fit without scrolling`);

        await page.keyboard.press("Tab");
        const tabUse = await page.evaluate(measure);
        assert.equal(tabUse.activeData, "use", `${size.width}/${lang}: Tab reaches Use this prompt`);
        await page.keyboard.press("Tab");
        const tabKeep = await page.evaluate(measure);
        assert.equal(tabKeep.activeData, "keep", `${size.width}/${lang}: Tab reaches Keep my own`);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(50);
        const closed = await page.evaluate(measure);
        assert.equal(await page.locator("[data-sharpen-panel]").isHidden(), true, `${size.width}/${lang}: Escape closes the panel`);
        assert.equal(closed.activeId, "build-brief", `${size.width}/${lang}: Escape returns focus to the prompt box`);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
});
