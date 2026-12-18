'use strict';

const cachePrefix = 'zhengzhindev-shell-';
const cacheName = `${cachePrefix}2026-12-18-native-portrait-and-lean-opening-v2`;
const scope = new URL(self.registration.scope);
const portraitVideo = 'assets/home/portrait-motion.mp4';
const media = new Set(['assets/home/intro-light.mp4', portraitVideo]);
const pages = new Set(['', 'index.html', 'about.html', 'ung-ho.html', 'kho-ipa.html']);
const core = new Set([
  'index.html', 'about.html', 'ung-ho.html', 'kho-ipa.html', 'manifest.webmanifest', 'favicon.png',
  'assets/site.css', 'assets/motion.css', 'assets/explore.css', 'assets/studio.css', 'assets/store.css', 'assets/catalog-pages.css', 'assets/presentation.css', 'assets/glass.css', 'assets/opening.css',
  'assets/catalog.js', 'assets/site.js', 'assets/assistant.js', 'assets/motion.js', 'assets/explore.js', 'assets/preferences.js', 'assets/workspace.js',
  'assets/favicon.svg', 'assets/animation/transitions.js', 'assets/emilia-ecosystem.css', 'assets/purple-theme.css', 'assets/apple-v3.css', 'assets/apple-v3.js', 'assets/emilia-ecosystem.js', 'assets/bot-ipa-apps.js',
  'assets/support.css', 'assets/support.js',
  ...media, 'assets/home/intro-poster.jpg', 'assets/home/emilia-cover.webp', 'assets/home/emilia-avatar.webp',
  'assets/home/shattered-portrait.jpg', 'assets/home/library.css?v=9', 'assets/home/explore.js?v=7',
  'icons/ens.jpg', 'icons/xiaophim.png', 'icons/zhengzhin-192.png', 'icons/zhengzhin-512.png',
  ...['3012', '3105', 'instagram-plus', 'dau-truong-chan-ly', 'de-che', 'efootball-china', 'ens',
    'exploit', 'facebook-plus', 'filza', 'gta-v', 'hotd0g', 'zalo', 'youtube', 'xiaophim', 'wink',
    'gtok', 'threads', 'soundcloud', 'locket', 'lcsign'].map(name => `icons/ticker/${name}.jpg`)
]);

self.addEventListener('install', event => {
  const preload = [...core].filter(path => path !== portraitVideo || !self.navigator.connection?.saveData);
  event.waitUntil(self.skipWaiting().then(() => caches.open(cacheName)).then(cache => cache.addAll(
    preload.map(path => new Request(new URL(path, scope), {
      cache: media.has(path) ? 'default' : 'reload',
      priority: 'low'
    }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function mediaRange(request, path) {
  const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('Range'));
  if (!range || (!range[1] && !range[2])) return fetch(request);

  const cached = await caches.match(new URL(path, scope), { cacheName });
  if (!cached) return fetch(request);

  const video = await cached.blob();
  const endOfFile = video.size - 1;
  const start = range[1] ? Number(range[1]) : Math.max(0, video.size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), endOfFile) : endOfFile;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${video.size}` } });
  }

  return new Response(video.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${video.size}`,
      'Content-Length': String(end - start + 1)
    }
  });
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  if (request.headers.has('Range')) {
    if (media.has(relative)) event.respondWith(mediaRange(request, relative));
    return;
  }
  const appNavigation = request.mode === 'navigate' && (pages.has(relative) || /^ung-dung\/[a-z0-9-]+\.html$/.test(relative));
  const displayAsset = /^(?:icons|wallpapers|assets\/fonts)\/[a-z0-9_.-]+\.(?:woff2|webp|png|jpe?g|svg)$/i.test(relative);
  if (!appNavigation && !core.has(relative) && !core.has(relative + url.search) && !displayAsset) return;

  const cacheKey = new URL(relative || 'index.html', scope);
  cacheKey.search = url.search;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(cacheKey) ||
      (appNavigation && url.search ? await cache.match(new URL(relative || 'index.html', scope)) : undefined);
    if (cached && (media.has(relative) || relative.startsWith('icons/ticker/'))) return cached;
    const network = fetch(request).then(response => {
      if (response.ok && response.type === 'basic' && !response.redirected) {
        cache.put(cacheKey, response.clone()).catch(() => {});
      }
      return response;
    });
    // purple-perf: navigations network-first, assets stale-while-revalidate
    if (appNavigation || !cached) {
      try { return await network; } catch { return cached || Response.error(); }
    }
    network.catch(() => {});
    return cached;
  })());
});
