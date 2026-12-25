// ใช้ของใหม่จากเน็ตก่อน ถ้าออฟไลน์ค่อยใช้ของที่เก็บไว้
importScripts('js/version.js');
const CACHE = `calisthenics-${self.CALI_VERSION}`;
const FILES = ['./', 'index.html', 'styles.css', 'figures.css', 'js/version.js', 'js/data.js', 'js/logic.js', 'js/poses.js', 'js/howto.js', 'js/equipment.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('calisthenics-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.cache === 'no-store') return; // การตรวจหาอัปเดตต้องถามเซิร์ฟเวอร์จริงเสมอ
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
