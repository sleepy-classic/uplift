// Uplift service worker. It keeps the offline page and a copy of what you
// looked at. It never keeps a page in front of you: the network answers first,
// so a new deploy shows on the first reload.

const VERSION = "1.48.8";
const CACHE = `uplift-${VERSION}-24`;
const CACHE_PREFIX = "uplift-";

// Only the offline floor waits here. Every other file is cached as it is used,
// so a new worker starts in milliseconds instead of downloading the whole site.
const PRECACHE = [
  "./offline.html",
  "./offline",
  "./manifest.webmanifest",
  "./assets/img/favicon.svg",
  "./assets/img/icons/icon-192.png",
  "./assets/img/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        PRECACHE.map((path) =>
          cache.add(new Request(new URL(path, self.registration.scope).toString(), { cache: "reload" })).catch(() => {
            /* One missing file must not block the new worker. */
          }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

/** The offline floor, rebuilt as a plain response so it can answer a page. */
async function offlinePage() {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(new URL("./offline", self.registration.scope).toString())
    || await cache.match(new URL("./offline.html", self.registration.scope).toString());
  if (!saved) {
    return new Response("<h1>No network</h1><p>Open Uplift again when you have a connection.</p>", {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  return new Response(await saved.blob(), {
    status: saved.status,
    statusText: saved.statusText,
    headers: saved.headers,
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Account and console answers are private and change at once. Never cache an
  // API response, even when a page asks with cache: no-store.
  if (url.pathname === "/publish/api" || url.pathname === "/owner/api") return;
  if (url.pathname === "/build/api" || url.pathname === "/numbers/api" || url.pathname === "/wall/api") return;

  // Published sites belong to their owners, not to this app shell. A republish
  // must show new files at once, so never cache /s/ pages or their assets.
  if (url.pathname === "/s" || url.pathname.startsWith("/s/")) return;

  // The worker itself is always fresh. A stale worker is a stale app.
  if (url.pathname === "/sw.js") return;

  // Pages: the network answers first, so a new version is on the screen at
  // once. The saved copy only answers when the network is gone.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          return await offlinePage();
        }
      })().catch(() => offlinePage()),
    );
    return;
  }

  // Everything else: network first, then the saved copy. The saved copy also
  // gives the next offline visit its pictures and styles.
  event.respondWith(
    (async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const copy = fresh.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return fresh;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response("", { status: 504, statusText: "Offline" });
      }
    })(),
  );
});
