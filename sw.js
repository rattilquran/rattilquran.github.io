'use strict';

// Increment this identifier with each release so installed copies pick up updates.
const CACHE_PREFIX = 'rattil-pwa-v4';
const SHELL_CACHE = `${CACHE_PREFIX}-shell`;
const DATA_CACHE = `${CACHE_PREFIX}-data`;
// Keep recitation downloads across service-worker releases.
const AUDIO_CACHE = 'rattil-pwa-v3-audio';
const SHELL_FILES = [
  './index.html',
  './manifest.webmanifest',
  './style.css',
  './icons.js',
  './app.js',
  './views-quran.js',
  './views-misc.js',
  './amiri-quran-ar.woff2',
  './amiri-quran-lat.woff2',
  './cairo-ar.woff2',
  './quran.json',
  './reciters.json',
  './radios.json',
  './adhkar.json',
  './duas.json',
  './hadith.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const keep = new Set([SHELL_CACHE, DATA_CACHE, AUDIO_CACHE]);
    await Promise.all(names
      .filter(name => name.startsWith('rattil-pwa-') && !keep.has(name))
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function isRecitationAudio(url) {
  return url.protocol === 'https:' && /\.mp3$/i.test(url.pathname) &&
    (url.hostname === 'everyayah.com' || url.hostname === 'cdn.islamic.network');
}

async function cacheFullAudio(url) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = new Request(url, { method: 'GET' });
  if (await cache.match(key, { ignoreVary: true })) return;
  try {
    // Drop Range so a first play can fill the full recording while the browser plays its response.
    const fullRequest = new Request(url, {
      method: 'GET',
      mode: 'no-cors',
      credentials: 'omit',
      cache: 'no-store',
      headers: { Accept: 'audio/*' }
    });
    const response = await fetch(fullRequest);
    if (response.type === 'opaque' || (response.status === 200 && response.ok)) {
      await cache.put(key, response.clone());
    }
  } catch (_) {
    // The current play still uses the network response; offline use is best-effort per recording.
  }
}

async function audioResponse(request, event, url) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = new Request(url.href, { method: 'GET' });
  const cached = await cache.match(key, { ignoreVary: true });
  if (cached) return cached;

  const response = await fetch(request);
  if (response.status === 200 && response.ok) {
    event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
  } else {
    event.waitUntil(cacheFullAudio(url.href).catch(() => {}));
  }
  return response;
}

async function apiResponse(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (_) {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (isRecitationAudio(url)) {
    event.respondWith(audioResponse(request, event, url));
    return;
  }

  if (url.hostname === 'api.alquran.cloud' || url.hostname === 'api.aladhan.com') {
    event.respondWith(apiResponse(request));
    return;
  }

  if (!isSameOrigin(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch (_) {
        return (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (_) {
      return Response.error();
    }
  })());
});
