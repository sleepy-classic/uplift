// Uplift service worker. Version the cache, skip waiting, delete old caches.
// A new deploy must never leave an old screen on the phone.

const VERSION = "1.4.0";
const CACHE = `uplift-${VERSION}`;
const CACHE_PREFIX = "uplift-";

const PRECACHE = [
  "./",
  "./index.html",
  "./result.html",
  "./impressum.html",
  "./datenschutz.html",
  "./assets/css/uplift.css?v=1.4.0",
  "./assets/css/result.css?v=1.4.0",
  "./assets/js/config.js?v=1.4.0",
  "./assets/js/ui.js?v=1.4.0",
  "./assets/js/slider.js?v=1.4.0",
  "./assets/js/app.js?v=1.4.0",
  "./assets/js/result.js?v=1.4.0",
  "./assets/js/i18n.js?v=1.4.0",
  "./assets/js/design.js?v=1.4.0",
  "./lib/upgrade.js?v=1.4.0",
  "./demo/designs.css?v=1.4.0",
  "./demo/sample-before.html?v=1.4.0",
  "./demo/sample-upgrade.html?v=1.4.0",
  "./demo/service-before.html?v=1.4.0",
  "./demo/service-after.html?v=1.4.0",
  "./demo/portfolio-before.html?v=1.4.0",
  "./demo/portfolio-after.html?v=1.4.0",
  "./demos/demos.css?v=1.4.0",
  "./demos/demos.js?v=1.4.0",
  "./demos/sommer/index.html",
  "./demos/meyer/index.html",
  "./demos/feld/index.html",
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

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: network first, so a new version is seen at once. Cache is the fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(CACHE);
          cache.put(request, fresh.clone());
          return fresh;
        } catch {
          const cache = await caches.open(CACHE);
          const cached = (await cache.match(request)) || (await cache.match("./index.html"));
          return (
            cached ||
            new Response("<h1>You are offline</h1><p>Open the site again when you have a connection.</p>", {
              status: 503,
              headers: { "content-type": "text/html; charset=utf-8" },
            })
          );
        }
      })(),
    );
    return;
  }

  // Versioned assets: cache first, then network. Old versions are dropped on activate.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      } catch {
        return new Response("", { status: 504 });
      }
    })(),
  );
});
