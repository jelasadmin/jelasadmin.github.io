// JELAS Admin: semua berkas aplikasi disimpan di HP supaya cepat dibuka.
// Data admin (Firestore, login) selalu dari internet dan tidak disimpan di sini.
const C = 'jelasadmin-v3', SRC = 'https://jelajahkelas.github.io';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));

const okR = r => r && (r.ok || r.type === 'opaque');
async function put(key, r) { try { const c = await caches.open(C); await c.put(key, r); } catch (e) {} }
// tampilkan salinan tersimpan dulu, perbarui diam-diam di belakang
async function swr(e, req, key) {
  const c = await caches.open(C), hit = await c.match(key || req, { ignoreVary: true });
  const net = fetch(req.url, { cache: 'no-cache', mode: req.mode === 'navigate' ? 'same-origin' : (req.mode === 'no-cors' ? 'no-cors' : 'cors'), credentials: 'omit' })
    .then(r => { if (okR(r)) put(key || req, r.clone()); return r; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net.catch(() => Response.error());
}
// halaman utama aplikasi: utamakan versi terbaru dari internet; kalau lambat (>3 dtk) atau offline, pakai salinan di HP
async function fresh(e, req) {
  const c = await caches.open(C);
  const net = fetch(req.url, { cache: 'no-cache', mode: 'cors', credentials: 'omit' })
    .then(r => { if (okR(r)) put(req, r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const late = new Promise(res => setTimeout(() => res(null), 3000));
  const r = await Promise.race([net.catch(() => null), late]);
  if (r && okR(r)) return r;
  const hit = await c.match(req, { ignoreVary: true });
  return hit || net;
}
// berkas bernomor versi (?v=): tidak pernah berubah, ambil dari HP; versi lama dihapus
async function first(req) {
  const c = await caches.open(C), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (okR(r)) {
    const u = new URL(req.url);
    await put(req, r.clone());
    (await c.keys()).forEach(k => { const x = new URL(k.url); if (x.origin === u.origin && x.pathname === u.pathname && x.search !== u.search) c.delete(k); });
  }
  return r;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (req.mode === 'navigate') { if (u.origin === location.origin) e.respondWith(swr(e, req, '/')); return; }
  if (u.origin === SRC) {
    if (u.pathname.startsWith('/vid/') || u.pathname.startsWith('/sounds/')) return;
    if (u.pathname === '/index.html' || u.pathname === '/') { e.respondWith(fresh(e, req)); return; }
    if (/[?&]v=/.test(u.search)) e.respondWith(first(req).catch(() => caches.match(req)));
    else e.respondWith(swr(e, req));
    return;
  }
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) { e.respondWith(first(req)); return; }
  if (u.origin === location.origin && /\.(png|webmanifest)$/.test(u.pathname)) e.respondWith(swr(e, req));
});
