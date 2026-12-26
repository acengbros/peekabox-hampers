// Service Worker minimal PeekaBoox PWA (network-only / pass-through)
// Tidak meng-cache API, Supabase, maupun halaman dinamis agar data order & QR bot selalu live.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request));
  }
});
