const { extractPage } = await import("../shared/upgrade.js");
for (const [slug, url] of [["plain","https://stonehousebakery.co.uk/"],["template","https://advancedplumbingca.com/"],["good","https://bakeryonthewater.co.uk/"]]) {
  const html = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 Chrome/120" } })).text();
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" ");
  const inline = [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(" ");
  const raw = `${css} ${inline}`;
  const tally = new Map();
  for (const m of raw.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)) {
    const before = raw.slice(Math.max(0, m.index - 70), m.index).toLowerCase();
    const w = /background|btn|button|accent|primary|brand|link|hover|--[a-z-]*(?:primary|brand|accent)/.test(before) ? 3 : 1;
    const key = m[0].toLowerCase();
    tally.set(key, (tally.get(key) || 0) + w);
  }
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  console.log("==", slug, JSON.stringify(top));
  const vars = [...raw.matchAll(/--[a-z0-9-]*(?:primary|brand|accent|theme|main)[a-z0-9-]*\s*:\s*([^;}]+)/gi)].slice(0, 6).map((m) => m[0].trim().slice(0, 50));
  console.log("   vars:", JSON.stringify(vars));
}
