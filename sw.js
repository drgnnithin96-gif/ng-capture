// NG Capture service worker — makes the app installable and offline-capable.
// App shell is cached on install. MediaPipe's CDN files + the face model are
// cached the first time they're fetched (runtime cache), so after one online
// use the face-blur works with no signal in the field.

const SHELL_CACHE = "ng-capture-shell-v1";
const RUNTIME_CACHE = "ng-capture-runtime-v1";

const SHELL = [
  "ng_capture_app.html",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Cache the MediaPipe CDN assets + the face model (cross-origin) at runtime.
  const isModelOrLib =
    url.hostname.includes("jsdelivr.net") ||
    url.hostname.includes("storage.googleapis.com");

  if (isModelOrLib) {
    e.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req, { mode: "cors" });
          // opaque responses can't be inspected but are still cacheable
          cache.put(req, res.clone());
          return res;
        } catch (err) {
          const any = await cache.match(req);
          if (any) return any;
          throw err;
        }
      })
    );
    return;
  }

  // App shell: cache-first, fall back to network.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      // keep the shell fresh
      const copy = res.clone();
      caches.open(SHELL_CACHE).then((c) => { try { c.put(req, copy); } catch (_e) {} });
      return res;
    }).catch(() => caches.match("ng_capture_app.html")))
  );
});
