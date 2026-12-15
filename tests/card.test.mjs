import test from "node:test";
import assert from "node:assert/strict";
import {
  cardModel,
  cardScoreLine,
  cardScoreLabel,
  cardHeading,
  scoreCardPng,
  CARD_WIDTH,
  CARD_HEIGHT,
} from "../shared/card.js";
import { cardKey, handleCard } from "../shared/card-server.js";

function be32(bytes, at) {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

test("a card with an after score but no before shows one score and no gain", () => {
  const model = cardModel({ host: "clear.de", after: 82 });
  assert.equal(model.before, null);
  assert.equal(model.after, 82);
  assert.equal(model.gain, null);
  assert.equal(cardScoreLine(model), "82");
  assert.equal(cardScoreLabel(model), "82/100");
});

test("a card with only a before score shows that score and no gain", () => {
  const model = cardModel({ host: "before.de", before: 74 });
  assert.equal(cardScoreLine(model), "74");
  assert.equal(model.gain, null);
  assert.equal(cardHeading(model), "Score 74/100");
});

test("a gain of zero is a real result and keeps the arrow", () => {
  const model = cardModel({ host: "flat.de", before: 90, after: 90 });
  assert.equal(model.gain, 0);
  assert.equal(cardScoreLine(model), "90 -> 90 (+0)");
  assert.equal(cardHeading(model), "Score 90 \u2192 90 (+0)");
});

test("a score of 100 reads as a full score", () => {
  const model = cardModel({ host: "full.de", before: 58, after: 100 });
  assert.equal(cardScoreLine(model), "58 -> 100 (+42)");
  assert.equal(cardHeading(model), "Score 58 \u2192 100 (+42)");
});

test("the card takes only the two best fixes and cleans them", () => {
  const model = cardModel({
    host: "fix.de",
    before: 40,
    after: 80,
    style: "Aurora",
    fixes: ["No meta description", "  No phone viewport tag  ", "A third fix"],
  });
  assert.deepEqual(model.fixes, ["No meta description", "No phone viewport tag"]);
  assert.equal(model.style, "Aurora");
});

test("a card with no score at all is not a card", () => {
  assert.equal(cardModel({ host: "empty.de" }), null);
});

test("the card words follow the language", () => {
  for (const [lang, word] of [["es", "Nota"], ["fr", "Note"], ["tr", "Puan"]]) {
    const model = cardModel({ host: "shop.de", before: 58, after: 91, lang });
    assert.equal(cardHeading(model), `${word} 58 \u2192 91 (+33)`);
    assert.ok(scoreCardPng(model).length < 400 * 1024);
  }
  const en = scoreCardPng(cardModel({ host: "shop.de", before: 58, after: 91 }));
  const tr = scoreCardPng(cardModel({ host: "shop.de", before: 58, after: 91, lang: "tr" }));
  assert.notDeepEqual(Array.from(en), Array.from(tr));
});

test("the PNG is 1200x630, small and real", () => {
  const png = scoreCardPng(
    cardModel({
      host: "baeckerei-sommer.de",
      before: 58,
      after: 91,
      style: "Brand",
      fixes: ["No meta description", "No phone viewport tag"],
    }),
  );
  assert.ok(png instanceof Uint8Array);
  assert.deepEqual(Array.from(png.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(be32(png, 16), CARD_WIDTH);
  assert.equal(be32(png, 20), CARD_HEIGHT);
  assert.ok(png.length < 400 * 1024, `card is ${png.length} bytes`);
});

test("the same result makes the same card", () => {
  const input = { host: "same.de", before: 70, after: 88, style: "Solar" };
  const first = scoreCardPng(cardModel(input));
  const second = scoreCardPng(cardModel(input));
  assert.deepEqual(Array.from(first), Array.from(second));
});

test("the cache key changes with the score and the card version", () => {
  const first = cardKey(cardModel({ host: "key.de", before: 70, after: 88 }), "1");
  const same = cardKey(cardModel({ host: "key.de", before: 70, after: 88 }), "1");
  const other = cardKey(cardModel({ host: "key.de", before: 70, after: 90 }), "1");
  const version = cardKey(cardModel({ host: "key.de", before: 70, after: 88 }), "2");
  assert.equal(first, same);
  assert.notEqual(first, other);
  assert.notEqual(first, version);
});

function mockEnv(row) {
  const writes = [];
  const fetchImpl = async (url, options = {}) => {
    const target = String(url);
    if (target.includes("/upl_sites?")) {
      return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
    }
    if (target.includes("/upl_events?")) {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (target.includes("/upl_cards?") && (!options.method || options.method === "GET")) {
      return new Response(JSON.stringify([]), { status: 200 });
    }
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

test("the card function reads the real wall row and keeps the render", async () => {
  const mock = mockEnv({
    score_before: 58,
    score_after: 91,
    style: "Brand",
    fixes: ["No meta description", "No phone viewport tag"],
  });
  const request = new Request("https://example.test/card?host=baeckerei-sommer.de&v=1");
  const response = await handleCard(request, { env: mock.env, fetch: mock.fetch });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("cache-control"), /immutable/);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.ok(bytes.length < 400 * 1024);
  assert.equal(mock.writes.length, 1);
  assert.equal(mock.writes[0].host, "baeckerei-sommer.de");
  assert.ok(mock.writes[0].bytes > 0);
});

test("a site with no real row gets a plain 404, not a broken image", async () => {
  const mock = mockEnv(null);
  const request = new Request("https://example.test/card?host=missing.example");
  const response = await handleCard(request, { env: mock.env, fetch: mock.fetch });
  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type"), /text\/plain/);
});

test("a bad host never reaches the tables", async () => {
  let calls = 0;
  const response = await handleCard(new Request("https://example.test/card?host=../secret"), {
    env: { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service" },
    fetch: async () => {
      calls += 1;
      return new Response("[]", { status: 200 });
    },
  });
  assert.equal(response.status, 404);
  assert.equal(calls, 0);
});

test("the story card is 1080 by 1920 and carries the score and one finding", async () => {
  const { storyCardPng, STORY_WIDTH, STORY_HEIGHT } = await import("../shared/card.js");
  const model = cardModel({ host: "shop.example", before: 62, fixes: ["Text is too small to read on a phone", "No phone number"] });
  const png = storyCardPng(model);
  assert.ok(png && png.length > 1000);
  assert.equal(be32(png, 16), STORY_WIDTH);
  assert.equal(be32(png, 20), STORY_HEIGHT);
  assert.equal(STORY_WIDTH, 1080);
  assert.equal(STORY_HEIGHT, 1920);
});

test("a story request without a score still gets a 1080 by 1920 picture", async () => {
  const { shareCardPng } = await import("../shared/card.js");
  const png = shareCardPng(null, "story", "en");
  assert.equal(be32(png, 16), 1080);
  assert.equal(be32(png, 20), 1920);
});

test("the card server accepts the story shape and keeps the link shape", async () => {
  const { shareCardPng } = await import("../shared/card.js");
  const model = cardModel({ host: "shop.example", before: 62, fixes: ["No phone number"] });
  const story = shareCardPng(model, "story", "en");
  const link = shareCardPng(model, "link", "en");
  assert.equal(be32(story, 16), 1080);
  assert.equal(be32(story, 20), 1920);
  assert.equal(be32(link, 16), CARD_WIDTH);
  assert.equal(be32(link, 20), CARD_HEIGHT);
});
