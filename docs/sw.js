// Uplift service worker. Version the cache, skip waiting, delete old caches.
// A new deploy must never leave an old screen on the phone.

const VERSION = "1.44.0";
const CACHE = `uplift-${VERSION}-23`;
const CACHE_PREFIX = "uplift-";

const PRECACHE = [
  "./",
  "./index.html",
  "./result.html",
  "./invite.html",
  "./mine.html",
  "./status.html",
  "./keep.html",
  "./edit.html",
  "./for/gastronomie/index.html",
  "./for/handwerk/index.html",
  "./for/friseur/index.html",
  "./for/praxis/index.html",
  "./for/shop/index.html",
  "./account.html",
  "./reset.html",
  "./assets/css/reset.css?v=1.44.0",
  "./assets/js/reset.js?v=1.44.0",
  "./bot.html",
  "./wall.html",
  "./search.html",
  "./search-index.json",
  "./best.html",
  "./numbers.html",
  "./build.html",
  "./offline.html",
  "./offline",
  "./manifest.webmanifest",
  "./assets/img/icons/icon-192.png",
  "./assets/img/icons/icon-512.png",
  "./assets/img/icons/icon-1024.png",
  "./assets/img/icons/apple-touch-icon.png",
  "./assets/img/favicon.svg",
  "./assets/img/orb.svg",
  "./assets/css/publish.css?v=1.44.0",
  "./assets/js/publish.js?v=1.44.0",
  "./assets/js/install.js?v=1.44.0",
  "./impressum.html",
  "./datenschutz.html",
  "./assets/css/uplift.css?v=1.44.0",
  "./assets/css/stage.css?v=1.44.0",
  "./assets/js/stage.js?v=1.44.0",
  "./assets/js/nav.js?v=1.44.0",
  "./assets/fonts/bricolage-latin.woff2",
  "./assets/fonts/silkscreen-400.woff2",
  "./assets/fonts/silkscreen-700.woff2",
  "./assets/css/result.css?v=1.44.0",
  "./assets/css/invite.css?v=1.44.0",
  "./assets/css/mine.css?v=1.44.0",
  "./assets/css/status.css?v=1.44.0",
  "./assets/css/for.css?v=1.44.0",
  "./assets/css/keep.css?v=1.44.0",
  "./assets/css/assistant.css?v=1.44.0",
  "./assets/css/ai.css?v=1.44.0",
  "./assets/css/account.css?v=1.44.0",
  "./assets/css/bot.css?v=1.44.0",
  "./assets/css/wall.css?v=1.44.0",
  "./assets/css/best.css?v=1.44.0",
  "./assets/css/tour.css?v=1.44.0",
  "./assets/css/search.css?v=1.44.0",
  "./assets/css/build.css?v=1.44.0",
  "./assets/css/numbers.css?v=1.44.0",
  "./assets/data/bot-commands.js?v=1.44.0",
  "./assets/media/uplift-bot-hero.png?v=1.44.0",
  "./assets/js/config.js?v=1.44.0",
  "./assets/js/auth.js?v=1.44.0",
  "./assets/js/stats.js?v=1.44.0",
  "./assets/js/settings.js?v=1.44.0",
  "./assets/js/support.js?v=1.44.0",
  "./assets/js/ai.js?v=1.44.0",
  "./ai/index.html",
  "./assets/js/ui.js?v=1.44.0",
  "./assets/js/slider.js?v=1.44.0",
  "./assets/js/app.js?v=1.44.0",
  "./assets/js/tour.js?v=1.44.0",
  "./assets/js/search.js?v=1.44.0",
  "./assets/js/search-core.js?v=1.44.0",
  "./assets/js/result.js?v=1.44.0",
  "./assets/js/invite.js?v=1.44.0",
  "./assets/js/mine.js?v=1.44.0",
  "./assets/js/mine-store.js?v=1.44.0",
  "./assets/js/status.js?v=1.44.0",
  "./assets/js/status-check.js?v=1.44.0",
  "./assets/js/for.js?v=1.44.0",
  "./assets/js/categories.js?v=1.44.0",
  "./assets/js/keep.js?v=1.44.0",
  "./assets/js/edit.js?v=1.44.0",
  "./assets/js/share.js?v=1.44.0",
  "./assets/js/share-text.js?v=1.44.0",
  "./assets/js/badge.js?v=1.44.0",
  "./assets/js/account.js?v=1.44.0",
  "./assets/js/bot.js?v=1.44.0",
  "./assets/js/bot-model.js?v=1.44.0",
  "./assets/js/wall.js?v=1.44.0",
  "./assets/js/wall-model.js?v=1.44.0",
  "./assets/js/best.js?v=1.44.0",
  "./assets/js/i18n.js?v=1.44.0",
  "./assets/js/i18n-home.js?v=1.44.0",
  "./assets/js/design.js?v=1.44.0",
  "./assets/js/build.js?v=1.44.0",
  "./assets/js/numbers.js?v=1.44.0",
  "./lib/upgrade.js?v=1.44.0",
  "./lib/share.js?v=1.44.0",
  "./lib/compare.js?v=1.44.0",
  "./lib/owner-room.js?v=1.44.0",
  "./demo/designs.css?v=1.44.0",
  "./demo/sample-before.html?v=1.44.0",
  "./demo/sample-upgrade.html?v=1.44.0",
  "./demo/service-before.html?v=1.44.0",
  "./demo/service-after.html?v=1.44.0",
  "./demo/portfolio-before.html?v=1.44.0",
  "./demo/portfolio-after.html?v=1.44.0",
  "./demos/demos.css?v=1.44.0",
  "./demos/demos.js?v=1.44.0",
  "./demos/copy.js?v=1.44.0",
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

  // Account and console answers are private and change at once. Never cache an
  // API response, even when a page asks with cache: no-store.
  if (url.pathname === "/publish/api" || url.pathname === "/owner/api" || url.pathname === "/build/api" || url.pathname === "/numbers/api" || url.pathname === "/wall/api") return;

  // Published sites belong to their owners, not to this app shell. A republish
  // must show new files at once, so never cache /s/ pages or their assets.
  if (url.pathname === "/s" || url.pathname.startsWith("/s/")) return;

  // Pages: network first, so a new version is seen at once. Cache is the fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const page = new URL(request.url);
        const path = page.pathname.replace(/\/$/, "");
        // A cached page that came through a redirect cannot answer a navigation
        // directly. Rebuild it as a plain response so the browser can show it.
        const plain = async (response) => {
          if (!response) return null;
          return new Response(await response.blob(), {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          });
        };
        const savedPage = await cache.match(request)
          || await cache.match(new URL(page.pathname, self.registration.scope).toString())
          || await cache.match(new URL(`${path}.html`, self.registration.scope).toString());
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            try {
              await cache.put(request, fresh.clone());
            } catch {
              // A page that cannot be cached still shows.
            }
          }
          return fresh;
        } catch {
          const saved = await plain(savedPage);
          if (saved) return saved;
          const fallback = await plain(await cache.match(new URL("./offline", self.registration.scope).toString()))
            || await plain(await cache.match(new URL("./offline.html", self.registration.scope).toString()));
          return fallback || new Response("<h1>No network</h1><p>Open Uplift again when you have a connection.</p>", {
            status: 503,
            headers: { "content-type": "text/html; charset=utf-8" },
          });
        }
      })().catch(async () => {
        const cache = await caches.open(CACHE);
        const fallback = await cache.match(new URL("./offline", self.registration.scope).toString())
          || await cache.match(new URL("./offline.html", self.registration.scope).toString());
        return fallback ? new Response(await fallback.blob(), { status: fallback.status, headers: fallback.headers })
          : new Response("<h1>No network</h1>", { status: 503, headers: { "content-type": "text/html" } });
      }),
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
