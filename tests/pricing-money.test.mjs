// Uplift piece 83 — who each plan is for, the one recommended plan and price facts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { COPY as PRICING_COPY, LANGS as PRICING_LANGS } from "../docs/assets/js/pricing-copy.js";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

const WHO = {
  en: {
    "plan.free.for": "Try it on one site; keep the code for 19 EUR.",
    "plan.premium.for": "One business site that keeps changing, up to five builds a month.",
    "plan.max.for": "For someone building sites for clients, no build limit.",
  },
  de: {
    "plan.free.for": "Eine Seite testen; den Code für 19 EUR behalten.",
    "plan.premium.for": "Eine Geschäftsseite, die sich oft ändert, bis zu fünf Builds im Monat.",
    "plan.max.for": "Für alle, die Seiten für Kunden bauen, ohne Build-Limit.",
  },
  es: {
    "plan.free.for": "Prueba un sitio; quédate con el código por 19 EUR.",
    "plan.premium.for": "Un sitio de negocio que cambia, hasta cinco builds al mes.",
    "plan.max.for": "Para quien crea sitios para clientes, sin límite de builds.",
  },
  fr: {
    "plan.free.for": "Essayez un site ; gardez le code pour 19 EUR.",
    "plan.premium.for": "Un site professionnel qui change, jusqu’à cinq builds par mois.",
    "plan.max.for": "Pour qui crée des sites pour des clients, sans limite de builds.",
  },
  tr: {
    "plan.free.for": "Tek sitede deneyin; kodu 19 EUR ile alın.",
    "plan.premium.for": "Sürekli değişen tek işletme sitesi, ayda beş builde kadar.",
    "plan.max.for": "Müşteriler için site kuranlar, build sınırı yok.",
  },
};
const BADGE = { en: "Recommended", de: "Empfohlen", es: "Recomendado", fr: "Recommandé", tr: "Önerilen" };

test("each plan has a one-sentence who-it-is-for line in all five languages", async () => {
  assert.deepEqual(PRICING_LANGS, ["en", "de", "es", "fr", "tr"]);
  for (const lang of PRICING_LANGS) {
    for (const key of Object.keys(WHO.en)) {
      assert.equal(PRICING_COPY[lang][key], WHO[lang][key], `${lang}:${key} is the agreed line`);
      assert.ok(PRICING_COPY[lang][key].trim().length > 0, `${lang}:${key} is not empty`);
      if (lang !== "en") assert.notEqual(PRICING_COPY[lang][key], WHO.en[key], `${lang}:${key} is translated`);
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
  for (const lang of PRICING_LANGS) assert.equal(PRICING_COPY[lang]["plan.premium.badge"], BADGE[lang], `${lang}: recommended label`);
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

test("existing price strings, VAT and the code line are exact in all five languages", async () => {
  const planPrices = {
    en: ["0 €", "24.99 €", "49.99 €"],
    de: ["0 €", "24,99 €", "49,99 €"],
    es: ["0 €", "24,99 €", "49,99 €"],
    fr: ["0 €", "24,99 €", "49,99 €"],
    tr: ["0 €", "24,99 €", "49,99 €"],
  };
  const codeTitles = {
    en: "The code for one site: 19 € once.",
    de: "Der Code für eine Seite: einmalig 19 €.",
    es: "El código de un sitio: 19 € una vez.",
    fr: "Le code pour un site : 19 € une fois.",
    tr: "Bir sitenin kodu: tek seferlik 19 €.",
  };
  const heroes = {
    en: "Build your page free.<br>Pay monthly when you want more.",
    de: "Bauen Sie Ihre Seite kostenlos.<br>Zahlen Sie monatlich, wenn Sie mehr wollen.",
    es: "Crea tu página gratis.<br>Paga al mes cuando quieras más.",
    fr: "Créez votre page gratuitement.<br>Payez chaque mois pour plus.",
    tr: "Sayfanızı ücretsiz kurun.<br>Daha fazlasını istediğinizde aylık ödeyin.",
  };
  for (const lang of PRICING_LANGS) {
    assert.deepEqual(
      [PRICING_COPY[lang]["plan.free.price"], PRICING_COPY[lang]["plan.premium.price"], PRICING_COPY[lang]["plan.max.price"]],
      planPrices[lang],
    );
    assert.equal(PRICING_COPY[lang]["code.title"], codeTitles[lang]);
    assert.equal(PRICING_COPY[lang]["hero.title"], heroes[lang]);
    assert.match(PRICING_COPY[lang]["hero.note"], /(VAT|MwSt|IVA|TVA|KDV)/);
    assert.match(PRICING_COPY[lang]["faq.vat.a"], /(VAT|MwSt|IVA|TVA|KDV)/);
  }
  const html = await read("docs/pricing.html");
  for (const plan of ["free", "premium", "max"]) {
    assert.match(html, new RegExp(`data-copy="plan\\.${plan}\\.price"`));
    assert.match(html, new RegExp(`data-copy="plan\\.${plan}\\.limit"`));
    assert.match(html, new RegExp(`data-copy="plan\\.${plan}\\.reason"`));
  }
  const code = html.slice(html.indexOf('class="wrap code-line glass"'), html.indexOf("</section>", html.indexOf('class="wrap code-line glass"')));
  assert.match(code, /data-copy="code\.title"/);
  assert.match(code, /data-copy="code\.lede"/);
});

test("pricing CSS uses existing tokens and names no competitor in the plan copy", async () => {
  const html = await read("docs/pricing.html");
  const competitors = [
    "wix", "squarespace", "shopify", "webflow", "framer", "wordpress", "jimdo",
    "ionos", "hostinger", "godaddy", "lovable", "replit", "durable", "10web", "weebly", "tilda",
  ];
  const copy = [
    ...PRICING_LANGS.flatMap((lang) => [
      PRICING_COPY[lang]["plan.free.for"],
      PRICING_COPY[lang]["plan.premium.for"],
      PRICING_COPY[lang]["plan.max.for"],
      PRICING_COPY[lang]["plan.premium.badge"],
    ]),
    html,
  ].join(" ").toLowerCase();
  for (const name of competitors) assert.ok(!copy.includes(name), `pricing names competitor ${name}`);

  const css = await read("docs/assets/css/pricing.css");
  const start = css.indexOf(".plan-card__reason {");
  assert.ok(start > -1, "pricing CSS styles the plan reason");
  const block = css.slice(start, css.indexOf("}", start) + 1);
  assert.match(block, /var\(--text-2\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, "no new raw colour");
  assert.doesNotMatch(block, /font-family\s*:/i, "no new font");
  assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:/i, "no new animation");
});
