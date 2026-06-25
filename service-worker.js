/**
 * Service worker — offline cache for Tour Expense Manager.
 *
 * Strategy:
 *   - Pre-cache the app shell (HTML, CSS, JS, manifest, icons) on install.
 *   - On fetch: serve from cache first, fall back to network.
 *   - Successful network responses for GET requests are cached for next time.
 *
 * Bumping CACHE_NAME invalidates the old cache and forces a refresh after
 * we deploy.
 */

const CACHE_NAME = "tour-expense-manager-v3";
const SHELL = [
  "/",
  "/index.html",
  "/css/styles.css",
  "/js/models.js",
  "/js/storage.js",
  "/js/settlement.js",
  "/js/ui.js",
  "/pages/tours.js",
  "/pages/dashboard.html",
  "/pages/dashboard.js",
  "/pages/members.html",
  "/pages/members.js",
  "/pages/contributions.html",
  "/pages/contributions.js",
  "/pages/expenses.html",
  "/pages/expenses.js",
  "/pages/settlement.html",
  "/pages/settlement.js",
  "/pages/timeline.html",
  "/pages/timeline.js",
  "/pages/export.html",
  "/pages/export.js",
  "/pages/tour-settings.html",
  "/pages/tour-settings.js",
  "/manifest.json",
  "/assets/icon.svg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          // Only cache successful, basic responses.
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          // Offline & not in cache: show a tiny fallback for navigations.
          if (req.mode === "navigate") return caches.match("/index.html");
        });
    })
  );
});
