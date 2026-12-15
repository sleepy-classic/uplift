import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
const NEW = "/workspace/chats/e4fa067d768ce2fbbe029c58/docs";
const OLD = "/tmp/b1480/docs";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const gzTypes = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest"]);
http.createServer(async (req, res) => {
  let url = decodeURIComponent((req.url || "/").split("?")[0]);
  let root = NEW;
  if (url.startsWith("/base/")) { root = OLD; url = url.slice(5); }
  if (url.endsWith("/")) url += "index.html";
  const file = path.join(root, url);
  try {
    const body = await readFile(file);
    const ext = path.extname(file);
    const headers = { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "public, max-age=0, must-revalidate" };
    let out = body;
    if (gzTypes.has(ext) && (req.headers["accept-encoding"] || "").includes("gzip")) {
      out = gzipSync(body, { level: 6 });
      headers["content-encoding"] = "gzip";
    }
    res.writeHead(200, { ...headers, "content-length": out.length });
    res.end(out);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
}).listen(3002, "0.0.0.0", () => console.log("serving 3002"));
