'use strict';

const cachePrefix = 'zhengzhindev-shell-';
const cacheName = `${cachePrefix}2026-12-12-library-xiaophim`;
const scope = new URL(self.registration.scope);
const pages = new Set(['', 'index.html', 'about.html', 'ung-ho.html', 'kho-ipa.html']);
const core = new Set([
  'index.html', 'about.html', 'ung-ho.html', 'kho-ipa.html', 'manifest.webmanifest', 'favicon.png',
  'assets/site.css', 'assets/motion.css', 'assets/explore.css', 'assets/studio.css', 'assets/store.css', 'assets/catalog-pages.css', 'assets/presentation.css', 'assets/glass.css', 'assets/opening.css',
  'assets/catalog.js', 'assets/site.js', 'assets/assistant.js', 'assets/motion.js', 'assets/explore.js', 'assets/preferences.js', 'assets/workspace.js',
  'assets/brand-avatar.webp', 'assets/avatar.webp', 'assets/favicon.svg', 'assets/zhengzhin-cover.jpg', 'assets/vietqr-support.png', 'assets/hero-atmosphere.webp',
  'assets/animation/intro.js', 'assets/animation/transitions.js', 'assets/intro-background.webp',
  'assets/support.css', 'assets/support.js',
  'icons/ens.jpg', 'icons/xiaophim.png', 'icons/zhengzhin-192.png', 'icons/zhengzhin-512.png'
]);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...core].map(path => new Request(new URL(path, scope), { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  const appNavigation = request.mode === 'navigate' && (pages.has(relative) || /^ung-dung\/[a-z0-9-]+\.html$/.test(relative));
  const displayAsset = /^(?:icons|wallpapers|assets\/fonts)\/[a-z0-9_.-]+\.(?:woff2|webp|png|jpe?g|svg)$/i.test(relative);
  if (!appNavigation && !core.has(relative) && !displayAsset) return;

  const cacheKey = new URL(relative || 'index.html', scope);
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic' && !response.redirected) {
        await cache.put(cacheKey, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      const fallback = await cache.match(cacheKey);
      return fallback || Response.error();
    }
  })());
});
