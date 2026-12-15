// Uplift — one share picture per page, made offline.
//
//   node scripts/make-og.mjs
//
// satori draws the card as SVG, then @resvg/resvg-js paints the PNG. No
// browser and no server take part. The fonts are two TTF files beside this
// script, taken from the WOFF2 files the site already ships (satori cannot
// read WOFF2). The card keeps the site look: near black, one gold light,
// the display face, and a lot of air.
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs/assets/og");
const fraunces = await readFile(path.join(root, "scripts/fonts/fraunces.ttf"));
const manrope = await readFile(path.join(root, "scripts/fonts/manrope.ttf"));

const FONTS = [
  { name: "Fraunces", data: fraunces, weight: 400, style: "normal" },
  { name: "Manrope", data: manrope, weight: 600, style: "normal" },
  { name: "Manrope", data: manrope, weight: 400, style: "normal" },
];

const CARDS = [
  {
    page: "home",
    title: "Paste your site.",
    accent: "Get a better one.",
    line: "Twelve checks in about ten seconds. Then the same page, rebuilt with your own words. Free to look.",
  },
  {
    page: "pricing",
    title: "Free to look.",
    accent: "19 EUR to keep.",
    line: "The full audit and every design cost nothing. One page at a time, no card, no sign-up.",
  },
  {
    page: "bot",
    title: "The Uplift bot.",
    accent: "Answers in the room.",
    line: "Ask about a page in Discord. It answers with the same twelve checks the audit runs.",
  },
  {
    page: "account",
    title: "Your account.",
    accent: "Your sites, in one place.",
    line: "Saved checks, kept pages and your downloads. One page at a time.",
  },
  {
    page: "build",
    title: "Build a new site.",
    accent: "Five answers, one page.",
    line: "Tell us the business, the goal and the tone. Uplift writes the whole page from your facts.",
  },
  {
    page: "for-gastronomie",
    title: "Uplift for gastronomy.",
    accent: "Hours, menu, one tap.",
    line: "A page a guest can read on a phone in a dark room, with the times and the table link in reach.",
  },
  {
    page: "for-handwerk",
    title: "Uplift for the trades.",
    accent: "One clear call.",
    line: "What you do, where you work, and a number a customer can press without reading twice.",
  },
  {
    page: "for-friseur",
    title: "Uplift for hairdressers.",
    accent: "Price, times, booking.",
    line: "A page a client can read in the chair: services, prices and a booking link that works.",
  },
  {
    page: "for-praxis",
    title: "Uplift for medical practices.",
    accent: "Calm, clear, reachable.",
    line: "Opening hours, the way in and the number for an emergency, readable at a glance.",
  },
  {
    page: "for-shop",
    title: "Uplift for shops.",
    accent: "Stock, hours, direction.",
    line: "A page a customer finds on the way, with the opening times and the address in plain sight.",
  },
];

function card({ title, accent, line }) {
  return {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        padding: "56px 68px",
        backgroundColor: "#08090b",
        backgroundImage:
          "radial-gradient(58% 62% at 78% 18%, rgba(242,200,121,0.20), rgba(242,200,121,0) 70%), radial-gradient(42% 46% at 96% 78%, rgba(111,230,255,0.12), rgba(111,230,255,0) 72%), linear-gradient(160deg, #0d0f12 0%, #08090b 58%)",
        border: "1px solid rgba(242,200,121,0.22)",
        fontFamily: "Manrope",
      },
      children: [
        {
          type: "div",
          props: {
            style: { display: "flex", alignItems: "center", gap: "16px" },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    width: "14px",
                    height: "14px",
                    borderRadius: "50%",
                    backgroundColor: "#f2c879",
                  },
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    fontFamily: "Manrope",
                    fontWeight: 600,
                    fontSize: "24px",
                    letterSpacing: "0.22em",
                    color: "#c7cdd3",
                    textTransform: "uppercase",
                  },
                  children: "Uplift",
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: { display: "flex", flexDirection: "column", gap: "14px", maxWidth: "1020px" },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    fontFamily: "Fraunces",
                    fontWeight: 400,
                    fontSize: "68px",
                    lineHeight: 1.02,
                    letterSpacing: "-0.02em",
                    color: "#f5f3ee",
                  },
                  children: title,
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    fontFamily: "Fraunces",
                    fontWeight: 400,
                    fontSize: "68px",
                    lineHeight: 1.02,
                    letterSpacing: "-0.02em",
                    color: "#f2c879",
                  },
                  children: accent,
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    marginTop: "10px",
                    fontFamily: "Manrope",
                    fontWeight: 400,
                    fontSize: "26px",
                    lineHeight: 1.45,
                    color: "#b9c0c7",
                    maxWidth: "860px",
                  },
                  children: line,
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(255,255,255,0.12)",
              paddingTop: "22px",
              fontFamily: "Manrope",
              fontWeight: 400,
              fontSize: "22px",
              color: "#8d949b",
            },
            children: [
              { type: "div", props: { children: "uplift-nro00c.freebuff.site" } },
              { type: "div", props: { children: "Free to look. 19 EUR to keep the code." } },
            ],
          },
        },
      ],
    },
  };
}

await mkdir(outDir, { recursive: true });
const sizes = [];
for (const entry of CARDS) {
  const svg = await satori(card(entry), { width: 1200, height: 630, fonts: FONTS });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  const file = path.join(outDir, `${entry.page}.png`);
  await writeFile(file, png);
  sizes.push([`${entry.page}.png`, png.length]);
  console.log(`${entry.page}.png ${(png.length / 1024).toFixed(1)} KB`);
}
console.log("cards:", sizes.length);
