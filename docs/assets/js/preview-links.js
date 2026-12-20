// Uplift — keep page links inside the build preview iframe.
// The preview is a srcdoc frame, so a plain href="impressum.html" would resolve
// against the parent page. These helpers route built page links to the preview.

const PAGE_FILE = /^[a-z0-9][a-z0-9_-]*\.html?$/i;

export function resolvePreviewPage(href, previews) {
  const raw = String(href ?? "").trim();
  if (!raw || raw.startsWith("#")) return "";
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return "";
  const clean = raw.split("#")[0].split("?")[0];
  const name = clean.slice(clean.lastIndexOf("/") + 1);
  if (!PAGE_FILE.test(name)) return "";
  if (!previews || typeof previews !== "object") return "";
  return Object.prototype.hasOwnProperty.call(previews, name) ? name : "";
}

export function bindPreviewLinks(doc, previews, onPage) {
  if (!doc || typeof doc.addEventListener !== "function" || typeof onPage !== "function") return () => {};
  const handler = (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target?.closest?.("a[href]");
    if (!target) return;
    if (target.hasAttribute("download") || String(target.getAttribute("target") || "").toLowerCase() === "_blank") return;
    const page = resolvePreviewPage(target.getAttribute("href"), previews);
    if (!page) return;
    event.preventDefault();
    onPage(page);
  };
  doc.addEventListener("click", handler);
  return () => doc.removeEventListener("click", handler);
}
