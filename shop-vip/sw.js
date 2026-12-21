const CACHE = "robo-ofertas-shop-vip-v9";
const PREFIX = "robo-ofertas-shop-vip-";
const CORE = [
  "/shop-vip/",
  "/shop-vip/index.html",
  "/shop-vip/manifest.webmanifest",
  "/shop-vip/icon.svg",
  "/shop-vip/login.html",
  "/shop-vip/painel.html",
  "/shop-vip/produtos.html",
  "/shop-vip/grupos.html",
  "/shop-vip/captador.html",
  "/shop-vip/afiliados.html",
  "/shop-vip/fila-ofertas.html",
  "/shop-vip/campanhas.html",
  "/shop-vip/supabase-config.js",
  "/shop-vip/admin-guard.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const req=event.request, url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==self.location.origin||!url.pathname.startsWith("/shop-vip/")) return;
  if(["/shop-vip/supabase-config.js","/shop-vip/admin-guard.js"].includes(url.pathname)){
    event.respondWith(fetch(req,{cache:"no-store"}).then(res=>{
      if(res.ok&&res.type==="basic"){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
      return res;
    }).catch(()=>caches.match(req)));
    return;
  }
  if(req.mode==="navigate"||req.destination==="document"){
    event.respondWith(fetch(req).then(res=>{
      if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
      return res;
    }).catch(()=>caches.match(req).then(c=>c||caches.match("/shop-vip/index.html"))));
    return;
  }
  event.respondWith(caches.match(req).then(c=>c||fetch(req).then(res=>{
    if(res.ok&&res.type==="basic"){const copy=res.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}
    return res;
  })));
});