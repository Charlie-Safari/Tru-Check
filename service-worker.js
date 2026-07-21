const cacheName = "tru-check-v52";
const assets = [
  "./",
  "./index.html",
  "./styles.css?v=52",
  "./app.js?v=52",
  "./manifest.webmanifest?v=52",
  "./app-icon.png",
  "./app-icon.png?v=52",
  "./tru-check-logo.png",
  "./tru-check-logo.png?v=52",
  "./background-nebula.jpg",
  "./background-stars.jpg",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(assets.map((asset) => new Request(asset, { cache: "reload" }))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== cacheName).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./index.html")))
  );
});
