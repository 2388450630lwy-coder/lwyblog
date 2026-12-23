const revision = "b1240e592cadeb15", development = false, files = ["/unity-quiz.html","/unity-quiz-app/cube-180.png","/unity-quiz-app/cube-192.png","/unity-quiz-app/cube-512.png","/unity-quiz-app/cube.webmanifest","/unity-quiz-app/plane-180.png","/unity-quiz-app/plane-192.png","/unity-quiz-app/plane-512.png","/unity-quiz-app/plane.webmanifest","/unity-quiz-app/moon-180.png","/unity-quiz-app/moon-192.png","/unity-quiz-app/moon-512.png","/unity-quiz-app/moon.webmanifest","/unity-quiz-app/sprout-180.png","/unity-quiz-app/sprout-192.png","/unity-quiz-app/sprout-512.png","/unity-quiz-app/sprout.webmanifest"];
// The build supplies the exact list and a content revision for this release.
const prefix = "lwy-unity-quiz:";
const cacheName = prefix + revision;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // addAll is atomic. A partial download must never replace a usable quiz.
    await cache.addAll(files.map(path => new Request(path + "?rev=" + revision, {cache:"reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !files.includes(url.pathname)) return;
  event.respondWith((async () => {
    if (development) {
      try { return await fetch(request); } catch { /* Use the local copy when offline. */ }
    }
    const cache = await caches.open(cacheName);
    const saved = await cache.match(url.pathname, {ignoreSearch:true});
    return saved || fetch(request);
  })());
});
