// NG Capture service worker — makes the app installable and FULLY offline.
// The app has no external dependencies: the whole shell is cached on install,
// so after the first load it runs with no network at all.

const SHELL_CACHE = "ng-capture-shell-v2";

const SHELL = [
  "ng_capture_app.html",
  "index.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-first for everything the app needs. Offline always served from cache.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(
    caches.match(req).then((hit) =>
      hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(SHELL_CACHE).then((c) => { try { c.put(req, copy); } catch (_e) {} });
        return res;
      }).catch(() => caches.match("ng_capture_app.html"))
    )
  );
});
