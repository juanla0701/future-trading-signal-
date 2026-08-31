/* 앱 셸(정적 파일)만 캐시한다. 시세 데이터(klines)는 항상 최신을 받아야 하므로
   Binance API 요청은 캐시하지 않는다. */
const CACHE_NAME = "signal-watch-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/config.js",
  "./js/i18n.js",
  "./js/indicators/heikinAshi.js",
  "./js/indicators/macd.js",
  "./js/indicators/rsi.js",
  "./js/signals.js",
  "./js/binanceApi.js",
  "./js/state.js",
  "./js/charts.js",
  "./js/ui.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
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

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Binance API(시세 데이터)는 절대 캐시하지 않고 네트워크로만 요청한다.
  if (url.hostname.includes("binance.com")) return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
