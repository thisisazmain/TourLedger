/**
 * Tour Ledger service worker — offline app shell.
 * Relative paths only, so it works on GitHub Pages subpaths.
 * Strategy: stale-while-revalidate for the app shell (instant offline
 * open, fresh copy fetched in the background for next time), so users
 * are never stranded on an old version.
 */
const CACHE_NAME = "tour-ledger-v1.0.0-dev";
const SHELL = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/money.js",
  "./js/firebase-config.js",
  "./js/store.js",
  "./js/app.js",
  "./manifest.json",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never cache Firebase/Google API traffic; Firestore handles its own
  // offline persistence.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      // Serve cache instantly when we have it; refresh in background.
      return cached || network;
    })
  );
});
