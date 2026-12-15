// All game code, fonts, words and audio synthesis are inside the single HTML page.
const root = self.registration.scope;
const cacheName = "flow-hebrew-v1";
const urls = ["./", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"]
  .map(path => new URL(path, root).href);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(urls.map(url => new Request(url, {cache: "reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

// Refresh on navigation only. Never reload a tab while the user is practicing.
async function serve(url) {
  let cache, saved;
  try {
    cache = await caches.open(cacheName);
    saved = await cache.match(url);
  } catch {
    // Losing access to storage must not block online play.
    return fetch(url);
  }
  const controller = new AbortController();
  const timeout = saved && setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, {cache: "no-cache", signal: controller.signal});
    if (!response.ok || response.redirected) return saved || response;
    if (url === root) {
      const html = await response.clone().text();
      if (!html.includes('href="./manifest.webmanifest"') || !html.includes("</html>")) {
        return saved || response;
      }
    }
    await cache.put(url, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    if (saved) return saved;
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === root + "index.html" ? root : url.href;
  if (urls.includes(key)) event.respondWith(serve(key));
});
