// The first English split wrote an empty home file. Take the words back from
// the 1.48.0 tree, which still holds the full English dictionary.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const source = await readFile("/tmp/b1480/docs/assets/js/i18n.js", "utf8");
const start = source.indexOf("const DICT = ");
const open = source.indexOf("{", start);
let depth = 0, end = -1;
for (let i = open; i < source.length; i++) {
  if (source[i] === "{") depth++;
  else if (source[i] === "}") { depth--; if (depth === 0) { end = i + 1; break; } }
}
const DICT = new Function(`return ${source.slice(open, end)}`)();
const dir = "docs/assets/js";
const enHome = JSON.parse((await readFile(path.join(dir, "i18n-en-home.js"), "utf8")).split("= ")[1].replace(/;\s*$/, ""));
const deHome = JSON.parse((await readFile(path.join(dir, "i18n-de-home.js"), "utf8")).split("= ")[1].replace(/;\s*$/, ""));
const keys = Object.keys(deHome);
const words = {};
for (const key of keys) if (typeof DICT.en[key] === "string") words[key] = DICT.en[key];
const text = `// Uplift — EN home page copy. No other page loads this file.\nexport const HOME_WORDS = ${JSON.stringify(words)};\n`;
await writeFile(path.join(dir, "i18n-en-home.js"), text);
console.log("en home words:", Object.keys(words).length, "of", keys.length);
