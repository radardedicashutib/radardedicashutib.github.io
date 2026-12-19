const CACHE = "robo-ofertas-shell-v5";
const CACHE_PREFIX = "robo-ofertas-";
const CORE = [
  "/robo-de-ofertas/",
  "/robo-de-ofertas/index.html",
  "/robo-de-ofertas/manifest.webmanifest",
  "/robo-de-ofertas/icon.svg",
  "/robo-de-ofertas/login.html",
  "/robo-de-ofertas/painel.html",
  "/robo-de-ofertas/supabase-config.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/robo-de-ofertas/")) return;

  // HTML navega sempre pela rede para carregar a entrada atualizada da Central de Comando.
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match("/robo-de-ofertas/index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});
