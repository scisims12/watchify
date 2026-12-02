// Notification delivery only: no caching, media interception or background polling.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    let target;
    try { target = new URL(event.notification.data?.url); } catch { return; }
    if (target.origin !== self.location.origin || !/^#[A-Z0-9]{5,12}$/.test(target.hash)) return;
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = pages.find(page => page.url === target.href);
    if (existing) {
      await existing.focus();
      existing.postMessage({ type: 'watchify-open-chat', room: target.hash.slice(1) });
    } else await self.clients.openWindow(target.href);
  })());
});
