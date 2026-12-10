// JELAS Admin: halaman pembuka disimpan supaya cepat dibuka; data admin selalu dari internet.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open('jelasadmin').then(x => x.put('/', c)).catch(() => {}); return r; })
    .catch(() => caches.match('/').then(r => r || Response.error())));
});
