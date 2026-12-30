// AI Radar Hub — Lightweight offline shell Service Worker.
// Scope-relative so it works both at / (Mode 1/2) and under /<repo>/ (Mode 3 GitHub Pages).
// Strictly bypasses /api/*, /rss.xml, and /img/* so live APIs are never intercepted or cached stale.

const CACHE_NAME = 'ai-radar-shell-v2';

function scopeUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

function getShellAssets() {
  return [
    scopeUrl('./'),
    scopeUrl('./index.html'),
    scopeUrl('./manifest.webmanifest'),
    scopeUrl('./icon.svg'),
    scopeUrl('./pwa-192x192.png'),
    scopeUrl('./pwa-512x512.png'),
    scopeUrl('./apple-touch-icon.png'),
  ];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(getShellAssets()))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API endpoints, RSS feeds, image proxies, or Vite dev internals.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname === '/rss.xml' ||
    url.pathname.startsWith('/img/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  const indexFallback = scopeUrl('./index.html');

  // Navigation requests: network-first, falling back to cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(indexFallback, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(indexFallback).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Static shell assets (supports both /assets/ and /<repo>/assets/): stale-while-revalidate.
  if (
    url.pathname.includes('/assets/') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.webmanifest')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetched = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || fetched;
      }),
    );
  }
});
