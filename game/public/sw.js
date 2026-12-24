// Service worker: makes the game installable and keeps a copy of what was loaded for offline play.
// Network first for every same-origin file (art keeps its file name when updated, so it must never go stale);
// the cached copy is used only when offline.
const CACHE = "lcfan-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./index.html", "./manifest.webmanifest"]))); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;   // multiplayer signalling etc. go straight to the network
  if (req.mode === "navigate") {
    // bypass the browser's HTTP cache (GitHub Pages lets it keep pages for 10 min), so a new build shows at once
    e.respondWith(fetch(req.url, { cache: "no-store" }).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./index.html", copy)); return res; }).catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(fetch(req.url, { cache: "no-cache" }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req)));
});
