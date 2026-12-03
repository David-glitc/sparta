/**
 * SPARTA service worker — precache shell + runtime strategies.
 * Installed from src/app/layout.tsx. Falls back gracefully if unregisterable.
 */

const CACHE_NAME = "sparta-v1";
const PRECACHE = [
  "/",
  "/app",
  "/manifest.ts",
  "/icons/icon-16x16.png",
  "/icons/icon-32x32.png",
  "/icons/icon-72x72.png",
  "/icons/icon-96x96.png",
  "/icons/icon-128x128.png",
  "/icons/icon-144x144.png",
  "/icons/icon-152x152.png",
  "/icons/icon-192x192.png",
  "/icons/icon-384x384.png",
  "/icons/icon-512x512.png",
  "/icons/icon-512x512-maskable.png",
  "/icons/screenshot-mobile.png",
  "/apple-touch-icon.png",
  "/favicon-16x16.png",
  "/favicon-32x32.png",
];

const RUNTIME_PREFIX = "/api";
const ASSET_PREFIX = "/_next";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Cache-first for app shell assets, network-first for API calls. */
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // App shell + static assets: cache-first.
  if (url.origin === self.location.origin && (url.pathname.startsWith(ASSET_PREFIX) || PRECACHE.includes(url.pathname))) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return (
          cached ||
          fetch(event.request).then((response) => {
            if (response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
        );
      })
    );
    return;
  }

  // API routes: network-first, fall back to cache if offline.
  if (url.pathname.startsWith(RUNTIME_PREFIX)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.status === 200 && event.request.method === "GET") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Everything else: network-first.
  event.respondWith(fetch(event.request));
});
