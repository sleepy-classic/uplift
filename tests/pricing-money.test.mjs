// Uplift — who each plan is for, the one recommended plan, and clear price notes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { COPY as PRICING_COPY, LANGS as PRICING_LANGS } from "../docs/assets/js/pricing-copy.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const WHO = {
  en: {
    "plan.free.for": "For people trying one site",
    "plan.premium.for": "For a small business with a few sites",
    "plan.max.for": "For someone with many sites",
  },
  de: {
    "plan.free.for": "Für Leute, die eine Seite testen",
    "plan.premium.for": "Für kleine Betriebe mit wenigen Seiten",
    "plan.max.for": "Für alle mit vielen Seiten",
  },
  es: {
    "plan.free.for": "Para quien prueba un sitio",
    "plan.premium.for": "Para un pequeño negocio con pocos sitios",
    "plan.max.for": "Para alguien con muchos sitios",
  },
  fr: {
    "plan.free.for": "Pour essayer un seul site",
    "plan.premium.for": "Pour une petite entreprise avec quelques sites",
    "plan.max.for": "Pour quelqu’un avec beaucoup de sites",
  },
  tr: {
    "plan.free.for": "Tek site denemek isteyenler için",
    "plan.premium.for": "Az siteli küçük işletmeler için",
    "plan.max.for": "Çok sitesi olanlar için",
  },
};
const BADGE = { en: "Recommended", de: "Empfohlen", es: "Recomendado", fr: "Recommandé", tr: "Önerilen" };
const TAX = { en: "VAT included", de: "MwSt.", es: "IVA incluido", fr: "TVA incluse", tr: "KDV dahil" };
const PERIOD = {
  month: { en: "month", de: "Monat", es: "mes", fr: "mois", tr: "ay" },
  forever: { en: "forever", de: "dauerhaft", es: "para siempre", fr: "pour toujours", tr: "sonsuza kadar" },
  "one-time": { en: "one time", de: "einmalig", es: "una vez", fr: "une fois", tr: "tek seferlik" },
};

const competitors = [
  "wix", "squarespace", "shopify", "webflow", "framer", "wordpress", "jimdo",
  "ionos", "hostinger", "godaddy", "lovable", "replit", "durable", "10web", "weebly", "tilda",
];

test("each plan has a short who-it-is-for line in all five languages", async () => {
  assert.deepEqual(PRICING_LANGS, ["en", "de", "es", "fr", "tr"]);
  for (const lang of PRICING_LANGS) {
    for (const key of Object.keys(WHO.en)) {
      const value = PRICING_COPY[lang][key];
      assert.equal(value, WHO[lang][key], `${lang}:${key} is the agreed line`);
      assert.ok(value.trim().length > 0, `${lang}:${key} is not empty`);
      if (lang !== "en") assert.notEqual(value, WHO.en[key], `${lang}:${key} is translated`);
      const words = value.trim().split(/\s+/).length;
      assert.ok(words <= 8, `${lang}:${key} has ${words} words`);
    }
  }
  const html = await read("docs/pricing.html");
  for (const key of Object.keys(WHO.en)) {
    assert.match(html, new RegExp(`data-copy="${key.replaceAll(".", "\\.")}">${WHO.en[key].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<`));
  }
});

test("Premium is the only plan with a badge and the only filled button", async () => {
  const html = await read("docs/pricing.html");
  assert.equal((html.match(/class="plan-badge"/g) || []).length, 1, "one plan badge in total");
  assert.match(html, /class="plan-badge" data-copy="plan\.premium\.badge">Recommended</);
  for (const lang of PRICING_LANGS) {
    assert.equal(PRICING_COPY[lang]["plan.premium.badge"], BADGE[lang], `${lang}: recommended label`);
  }
  assert.equal((html.match(/class="btn btn--gold\b/g) || []).length, 1, "one filled button in total");
  const premium = html.slice(html.indexOf('data-plan-card="premium"'), html.indexOf('data-plan-card="max"'));
  assert.match(premium, /class="btn btn--gold btn--wide"[^>]*data-open-plan="premium"/);
  const cards = [...html.matchAll(/<article class="plan-card[^"]*"[\s\S]*?<\/article>/g)].map((m) => m[0]);
  assert.equal(cards.length, 3);
  const filled = cards.filter((card) => /class="btn btn--gold\b/.test(card));
  assert.equal(filled.length, 1);
  assert.match(filled[0], /data-plan-card="premium"/);
  for (const card of cards.filter((c) => c !== filled[0])) {
    assert.doesNotMatch(card, /class="plan-badge\b/);
    assert.match(card, /class="btn btn--quiet\b/);
  }
  assert.doesNotMatch(html, /<button[^>]*class="btn btn--gold[^"]*"[^>]*type="submit"/, "dialog button is not filled");
});

test("every price has a small currency, tax and period note in five languages", async () => {
  const html = await read("docs/pricing.html");
  const metas = [...html.matchAll(/<span class="price-meta" data-money="([^"]+)">([\s\S]*?)<\/span>\s*(?=<\/p>|<\/td>)/g)];
  assert.ok(metas.length >= 8, `expected price notes, found ${metas.length}`);
  for (const [, period, body] of metas) {
    assert.ok(PERIOD[period], `known period ${period}`);
    for (const lang of PRICING_LANGS) {
      const inner = body.match(new RegExp(`<span lang="${lang}">([^<]+)</span>`))?.[1];
      assert.ok(inner, `${period}:${lang} text exists`);
      assert.ok(inner.includes("EUR /"), `${period}:${lang} has currency`);
      assert.ok(inner.toLowerCase().includes(TAX[lang].toLowerCase()), `${period}:${lang} names tax`);
      assert.ok(inner.toLowerCase().includes(PERIOD[period][lang].toLowerCase()), `${period}:${lang} names period`);
      assert.doesNotMatch(inner, /\d/, `${period}:${lang} adds no price number`);
    }
  }
  assert.ok(html.includes('class="pricing-title__money"'), "hero price has a note");
  for (const [plan, period] of [["free", "forever"], ["premium", "month"], ["max", "month"]]) {
    const card = html.slice(html.indexOf(`data-plan-card="${plan}"`), html.indexOf("</article>", html.indexOf(`data-plan-card="${plan}"`)));
    assert.match(card, new RegExp(`data-copy="plan\\.${plan}\\.price"`));
    assert.match(card, new RegExp(`class="plan-card__money"><span class="price-meta" data-money="${period}"`));
  }
  const code = html.slice(html.indexOf('class="wrap code-line glass"'), html.indexOf("</section>", html.indexOf('class="wrap code-line glass"')));
  assert.match(code, /data-copy="code\.title"/);
  assert.match(code, /class="code-line__money"><span class="price-meta" data-money="one-time"/);
  assert.match(html, /class="wrap keep-strip__money"><span class="price-meta" data-money="one-time"/);
  const priceRow = html.slice(html.indexOf('data-copy="compare.price"'), html.indexOf("</tr>", html.indexOf('data-copy="compare.price"')));
  for (const plan of ["free", "premium", "max"]) {
    const cell = priceRow.slice(priceRow.indexOf(`data-plan-col="${plan}"`), priceRow.indexOf("</td>", priceRow.indexOf(`data-plan-col="${plan}"`)));
    assert.match(cell, new RegExp(`data-copy="compare\\.price\\.${plan}"`));
    assert.match(cell, /class="price-meta"/);
  }
});

test("existing price strings and numbers did not change", () => {
  const planPrices = {
    en: ["0 €", "24.99 €", "49.99 €"],
    de: ["0 €", "24,99 €", "49,99 €"],
    es: ["0 €", "24,99 €", "49,99 €"],
    fr: ["0 €", "24,99 €", "49,99 €"],
    tr: ["0 €", "24,99 €", "49,99 €"],
  };
  const comparePrices = {
    en: ["0 €", "24.99 € / month", "49.99 € / month"],
    de: ["0 €", "24,99 € / Monat", "49,99 € / Monat"],
    es: ["0 €", "24,99 € / mes", "49,99 € / mes"],
    fr: ["0 €", "24,99 € / mois", "49,99 € / mois"],
    tr: ["0 €", "24,99 € / ay", "49,99 € / ay"],
  };
  const codeTitles = {
    en: "The code for one site: 19 € once.",
    de: "Der Code für eine Seite: einmalig 19 €.",
    es: "El código de un sitio: 19 € una vez.",
    fr: "Le code pour un site : 19 € une fois.",
    tr: "Bir sitenin kodu: 19 € tek seferlik.",
  };
  const heroes = {
    en: "Free to look.<br>19 EUR to keep the code.",
    de: "Kostenlos ansehen.<br>19 EUR für den Code.",
    es: "Mirar es gratis.<br>19 EUR para conservar el código.",
    fr: "Regarder est gratuit.<br>19 EUR pour garder le code.",
    tr: "Bakmak ücretsiz.<br>Kodu saklamak 19 EUR.",
  };
  for (const lang of PRICING_LANGS) {
    assert.deepEqual(
      [PRICING_COPY[lang]["plan.free.price"], PRICING_COPY[lang]["plan.premium.price"], PRICING_COPY[lang]["plan.max.price"]],
      planPrices[lang],
    );
    assert.deepEqual(
      [PRICING_COPY[lang]["compare.price.free"], PRICING_COPY[lang]["compare.price.premium"], PRICING_COPY[lang]["compare.price.max"]],
      comparePrices[lang],
    );
    assert.equal(PRICING_COPY[lang]["code.title"], codeTitles[lang]);
    assert.equal(PRICING_COPY[lang]["hero.title"], heroes[lang]);
  }
});

test("the new pricing copy names no competitor and uses only existing style tokens", async () => {
  const html = await read("docs/pricing.html");
  const metaText = [...html.matchAll(/<span class="price-meta"[\s\S]*?<\/span>\s*(?=<\/p>|<\/td>)/g)].map((m) => m[0]).join(" ");
  const copy = [
    ...PRICING_LANGS.flatMap((lang) => [
      PRICING_COPY[lang]["plan.free.for"],
      PRICING_COPY[lang]["plan.premium.for"],
      PRICING_COPY[lang]["plan.max.for"],
      PRICING_COPY[lang]["plan.premium.badge"],
    ]),
    metaText,
  ].join(" ").toLowerCase();
  for (const name of competitors) assert.ok(!copy.includes(name), `new copy names competitor ${name}`);

  const css = await read("docs/assets/css/pricing.css");
  const start = css.indexOf("/* ------------------------------------------------------------ price meta */");
  const end = css.indexOf("/* --------------------------------------------------------------- code line */");
  assert.ok(start > -1 && end > start, "pricing CSS has a price meta block");
  const block = css.slice(start, end);
  assert.match(block, /var\(--t-micro\)/);
  assert.match(block, /var\(--text-2\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, "no new raw colour");
  assert.doesNotMatch(block, /font-family\s*:/i, "no new font");
  assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:/i, "no new animation");
  for (const lang of PRICING_LANGS) {
    assert.match(block, new RegExp(`html\\[lang="${lang}"\\] \\.price-meta > span\\[lang="${lang}"\\]`));
  }
});
