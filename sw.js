/* AW Jobs Hub app helper.
   - The job board is always loaded fresh from the internet; the saved copy is only used when the phone is offline.
   - Shows the morning job-alert notifications and opens the board when one is tapped. */
const SAVE = "awjobs-v2";
const KEEP = ["/", "/manifest.webmanifest", "/app-icon-192.png", "/app-icon-512.png", "/app-badge-96.png", "/app-icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SAVE).then(c => c.addAll(KEEP)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SAVE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;                      // sign-in, saving, fonts: straight to the internet
  if (/^\/(app-icon|app-badge|apple-touch-icon|favicon-32)/.test(u.pathname)) { e.respondWith(caches.match(r).then(m => m || fetch(r))); return; }
  if (r.mode === "navigate" || /\.(json|html)$/.test(u.pathname) || u.pathname === "/") {
    e.respondWith(fetch(r).then(res => {                          // fresh first
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(SAVE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === "navigate" ? caches.match("/") : undefined))
      .then(m => m || new Response("You're offline. Open AW Jobs again when you're back online.", { status: 503, headers: { "Content-Type": "text/plain" } }))));
  }
});
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "AW Jobs Hub", {
    body: d.body || "New jobs are waiting for you.", icon: "/app-icon-192.png", badge: "/app-badge-96.png",
    tag: d.tag || "aw-jobs", data: { url: d.url || "/?src=push#jobs" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", location.origin).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(location.origin) && "focus" in w) return w.focus().then(f => (f && "navigate" in f) ? f.navigate(url) : f).catch(() => clients.openWindow(url));
    return clients.openWindow(url);
  }));
});
