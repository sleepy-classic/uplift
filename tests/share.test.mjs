// Uplift — sharing: the post in five languages, the public links, the two
// picture sizes, and the two-second "Copied" reset.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  SQUARE_HEIGHT,
  SQUARE_WIDTH,
  cardModel,
  genericCardPng,
  shareCardPng,
  squareCardPng,
} from "../shared/card.js";
import { handleCard, handleShareCard, shareKey } from "../shared/card-server.js";
import { COPIED_MS, copyText, flashCopied, inviteUrl, mailtoUrl, publicResultUrl, whatsappUrl } from "../docs/assets/js/share.js";
import { sharePost, shareSubject } from "../docs/assets/js/share-text.js";
import { hasKeyIn } from "../docs/assets/js/i18n.js";

const root = process.cwd();
const link = "https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F";

function be32(bytes, at) {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

// The dictionary is split per language now. These checks want all five.
{ const i18nAll = await import("../docs/assets/js/i18n.js"); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); if (i18nAll.loadAllHomeCopy) await i18nAll.loadAllHomeCopy(); }

test("the English post names the host, the real score, one honest line and the link", () => {
  assert.equal(
    sharePost({ host: "baeckerei-sommer.de", score: 91, link }),
    "baeckerei-sommer.de scored 91 out of 100 on Uplift. Uplift checks a public page against 12 rules and shows what to fix. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
  );
});

test("the post is short, has no @ tag and no promise about the receiver", () => {
  const post = sharePost({ host: "shop.example", score: 62, link });
  assert.ok(post.length < 260, `post is ${post.length} characters`);
  assert.equal(post.includes("@"), false);
  assert.doesNotMatch(post, /you will|your score|guarantee|best|amazing/i);
});

test("the post exists in all five languages", () => {
  const expected = {
    en: "baeckerei-sommer.de scored 91 out of 100 on Uplift. Uplift checks a public page against 12 rules and shows what to fix. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
    de: "baeckerei-sommer.de hat 91 von 100 bei Uplift erreicht. Uplift prüft eine öffentliche Seite mit 12 Regeln und zeigt, was zu tun ist. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
    es: "baeckerei-sommer.de obtuvo 91 de 100 en Uplift. Uplift revisa una página pública con 12 reglas y muestra qué corregir. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
    fr: "baeckerei-sommer.de a obtenu 91 sur 100 sur Uplift. Uplift vérifie une page publique avec 12 règles et montre quoi corriger. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
    tr: "baeckerei-sommer.de, Uplift'te 100 üzerinden 91 aldı. Uplift herkese açık bir sayfayı 12 kuralla denetler ve neyin düzeltileceğini gösterir. https://uplift.test/result#u=https%3A%2F%2Fbaeckerei-sommer.de%2F",
  };
  for (const [lang, text] of Object.entries(expected)) {
    assert.equal(sharePost({ host: "baeckerei-sommer.de", score: 91, link, lang }), text, lang);
  }
});

test("the post strips www and clamps a real score", () => {
  const post = sharePost({ host: "www.shop.example", score: 140, link });
  assert.match(post, /^shop\.example scored 100 out of 100/);
  assert.equal(sharePost({ host: "", score: 50, link }), "");
  assert.equal(sharePost({ host: "shop.example", score: null, link }), "");
  assert.equal(sharePost({ host: "shop.example", score: 50, link: "" }), "");
});

test("the mail subject carries the same facts", () => {
  assert.equal(shareSubject({ host: "shop.example", score: 62 }), "shop.example scored 62/100 on Uplift");
  assert.equal(shareSubject({ host: "shop.example", score: 62, lang: "de" }), "shop.example hat 62/100 bei Uplift erreicht");
});

test("the public result link is the same link the badge uses", () => {
  const url = publicResultUrl({ origin: "https://uplift.test", url: "https://www.baeckerei-sommer.de/" });
  assert.equal(url, "https://uplift.test/result#u=https%3A%2F%2Fwww.baeckerei-sommer.de%2F");
  assert.equal(url.includes("/owner"), false);
  assert.equal(inviteUrl({ origin: "https://uplift.test", host: "baeckerei-sommer.de" }), "https://uplift.test/invite?host=baeckerei-sommer.de");
  assert.equal(inviteUrl({ origin: "https://uplift.test" }), "https://uplift.test/invite");
});

test("WhatsApp and mail links encode the post", () => {
  const post = sharePost({ host: "shop.example", score: 62, link });
  assert.equal(whatsappUrl(post), `https://wa.me/?text=${encodeURIComponent(post)}`);
  assert.equal(
    mailtoUrl({ subject: "Uplift score", body: post }),
    `mailto:?subject=Uplift%20score&body=${encodeURIComponent(post)}`,
  );
});

test("copyText writes the exact text", async () => {
  let copied = "";
  const ok = await copyText("the exact post", { writeText: async (value) => { copied = value; } });
  assert.equal(ok, true);
  assert.equal(copied, "the exact post");
  assert.equal(await copyText("", { writeText: async () => {} }), false);
});

test("Copied goes back to the old word after two seconds", () => {
  assert.equal(COPIED_MS, 2000);
  const timers = [];
  let next = 0;
  const node = { textContent: "Copy link" };
  flashCopied(node, "Copied", "Copy link", {
    setTimeout: (fn, ms) => {
      const id = ++next;
      timers.push({ id, fn, ms });
      return id;
    },
    clearTimeout: (id) => {
      const at = timers.findIndex((timer) => timer.id === id);
      if (at >= 0) timers.splice(at, 1);
    },
  });
  assert.equal(node.textContent, "Copied");
  assert.equal(timers[0].ms, 2000);
  timers[0].fn();
  assert.equal(node.textContent, "Copy link");
});

test("a second copy press restarts the two-second clock", () => {
  const timers = [];
  let next = 0;
  const node = { textContent: "Copy link" };
  const options = {
    setTimeout: (fn, ms) => {
      const id = ++next;
      timers.push({ id, fn, ms });
      return id;
    },
    clearTimeout: (id) => {
      const at = timers.findIndex((timer) => timer.id === id);
      if (at >= 0) timers.splice(at, 1);
    },
  };
  flashCopied(node, "Copied", "Copy link", options);
  flashCopied(node, "Copied", "Copy link", options);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].ms, 2000);
});

test("the link card is 1200x630 and the post card is 1080x1080, both under 300 KB", () => {
  const model = cardModel({ host: "baeckerei-sommer.de", before: 58, after: 91, style: "Brand" });
  const wide = shareCardPng(model, "link");
  const square = squareCardPng(model);
  assert.equal(be32(wide, 16), CARD_WIDTH);
  assert.equal(be32(wide, 20), CARD_HEIGHT);
  assert.equal(be32(square, 16), SQUARE_WIDTH);
  assert.equal(be32(square, 20), SQUARE_HEIGHT);
  assert.ok(wide.length < 300 * 1024, `link card is ${wide.length} bytes`);
  assert.ok(square.length < 300 * 1024, `square card is ${square.length} bytes`);
});

test("the generic picture says checked by Uplift and never invents a score", () => {
  const wide = genericCardPng("link");
  const square = genericCardPng("square");
  assert.equal(be32(wide, 16), CARD_WIDTH);
  assert.equal(be32(wide, 20), CARD_HEIGHT);
  assert.equal(be32(square, 16), SQUARE_WIDTH);
  assert.equal(be32(square, 20), SQUARE_HEIGHT);
  assert.ok(wide.length < 300 * 1024);
  assert.ok(square.length < 300 * 1024);
  assert.equal(shareCardPng(null, "link").length, wide.length);
});

function mockEnv(row) {
  const writes = [];
  const fetchImpl = async (url, options = {}) => {
    const target = String(url);
    if (target.includes("/upl_sites?")) return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
    if (target.includes("/upl_events?")) return new Response(JSON.stringify([]), { status: 200 });
    if (target.includes("/upl_cards?") && (!options.method || options.method === "GET")) return new Response("[]", { status: 200 });
    if (target.includes("/upl_cards") && options.method === "POST") {
      writes.push(JSON.parse(options.body));
      return new Response(null, { status: 201 });
    }
    return new Response("{}", { status: 200 });
  };
  return {
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" },
    fetch: fetchImpl,
    writes,
  };
}

test("the share route gives a generic picture when there is no score", async () => {
  const mock = mockEnv(null);
  const response = await handleShareCard(new Request("https://example.test/share-card?shape=link"), {
    env: mock.env,
    fetch: mock.fetch,
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(be32(bytes, 16), CARD_WIDTH);
  assert.equal(be32(bytes, 20), CARD_HEIGHT);
  assert.equal(mock.writes.length, 1);
  assert.equal(mock.writes[0].key, "share|v1|link|generic|");
});

test("the share route reads a real score and renders the square", async () => {
  const mock = mockEnv({ score_before: 58, score_after: 91, style: "Brand", fixes: [] });
  const response = await handleShareCard(new Request("https://example.test/share-card?shape=square&host=baeckerei-sommer.de&v=1"), {
    env: mock.env,
    fetch: mock.fetch,
  });
  assert.equal(response.status, 200);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(be32(bytes, 16), SQUARE_WIDTH);
  assert.equal(be32(bytes, 20), SQUARE_HEIGHT);
  assert.equal(mock.writes[0].key, "share|v1|square|baeckerei-sommer.de|91");
});

test("the card route can hand the share picture to the worker", async () => {
  const mock = mockEnv(null);
  const response = await handleCard(new Request("https://example.test/card?kind=share&shape=square"), {
    env: mock.env,
    fetch: mock.fetch,
  });
  assert.equal(response.status, 200);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.equal(be32(bytes, 16), SQUARE_WIDTH);
});

test("the share key changes with the shape, the host and the score", () => {
  assert.notEqual(shareKey("site.de", 91, "link", "1"), shareKey("site.de", 91, "square", "1"));
  assert.notEqual(shareKey("site.de", 91, "link", "1"), shareKey("other.de", 91, "link", "1"));
  assert.notEqual(shareKey("site.de", 91, "link", "1"), shareKey("site.de", 92, "link", "1"));
});

test("the result page has five share buttons and shows the exact post", async () => {
  const html = await readFile(path.join(root, "docs/result.html"), "utf8");
  assert.equal((html.match(/data-share="/g) || []).length, 5);
  assert.match(html, /data-share="line"/, "one button copies the plain sentence");
  assert.match(html, /data-share-line/, "the plain sentence has its own line");
  assert.match(html, /data-share="whatsapp"/);
  assert.match(html, /data-share="email"/);
  assert.match(html, /data-share="link"/);
  assert.match(html, /data-share="post"/);
  assert.match(html, /data-share-post/);
  assert.match(html, /data-i18n="result.shareTitle"/);
});

test("the invite page has three lines, three ways, one picture and one free line", async () => {
  const html = await readFile(path.join(root, "docs/invite.html"), "utf8");
  assert.equal((html.match(/data-i18n="invite\.line[123]"/g) || []).length, 3);
  assert.equal((html.match(/data-invite-(?:whatsapp|email|copy)(?=[\s>])/g) || []).length, 3);
  assert.match(html, /data-invite-picture/);
  assert.match(html, /data-invite-square/);
  assert.match(html, /data-i18n="invite\.free"/);
  assert.equal((html.match(/data-lang-switch=/g) || []).length, 5);
});

test("every invite key exists in all five languages", () => {
  const keys = [
    "invite.metaTitle",
    "invite.metaDescription",
    "invite.eyebrow",
    "invite.title",
    "invite.lede",
    "invite.line1",
    "invite.line2",
    "invite.line3",
    "invite.passTitle",
    "invite.passLede",
    "invite.whatsapp",
    "invite.email",
    "invite.copyLink",
    "invite.copied",
    "invite.copyError",
    "invite.pictureTitle",
    "invite.pictureNote",
    "invite.pictureAlt",
    "invite.square",
    "invite.free",
    "invite.back",
    "invite.shareText",
    "invite.subject",
  ];
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    for (const key of keys) assert.equal(hasKeyIn(key, lang), true, `${lang} ${key}`);
  }
});

test("the plain sentence carries the real score, the real finding and the link", async () => {
  const { shareLine } = await import("../docs/assets/js/share-text.js");
  const link = "https://uplift.example/result#u=https%3A%2F%2Fshop.example%2F";
  assert.equal(
    shareLine({ score: 62, finding: "Text is too small to read on a phone", link }),
    `My site scored 62 of 100 on Uplift. The biggest problem: Text is too small to read on a phone. Uplift fixes it for free: ${link}`,
  );
});

test("the plain sentence drops the problem line when there is no finding", async () => {
  const { shareLine } = await import("../docs/assets/js/share-text.js");
  const line = shareLine({ score: 100, finding: "", link: "https://uplift.example/result#u=x" });
  assert.equal(line.includes("biggest problem"), false);
  assert.match(line, /^My site scored 100 of 100 on Uplift\./);
});

test("the plain sentence never invents a number", async () => {
  const { shareLine } = await import("../docs/assets/js/share-text.js");
  assert.equal(shareLine({ score: null, finding: "x", link: "https://uplift.example/" }), "");
  assert.equal(shareLine({ score: "abc", finding: "x", link: "https://uplift.example/" }), "");
  assert.equal(shareLine({ score: 62, finding: "x", link: "" }), "");
});

test("the plain sentence speaks all five languages", async () => {
  const { shareLine } = await import("../docs/assets/js/share-text.js");
  for (const lang of ["en", "de", "es", "fr", "tr"]) {
    const line = shareLine({ score: 62, finding: "Kleiner Text", link: "https://uplift.example/", lang });
    assert.match(line, /62/, lang);
    assert.match(line, /Kleiner Text/, lang);
    assert.match(line, /uplift\.example/, lang);
  }
});
