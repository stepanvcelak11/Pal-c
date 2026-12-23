/* Service worker: po první návštěvě běží aplikace bez internetu.
   Při větší změně souborů zvyš číslo verze. */
const CACHE = 'pametovy-svet-v4';
const LOCAL = ['./', 'index.html', 'style.css', 'app.js', 'houses.js', 'sound.js', 'manifest.json', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
// Stejné adresy a stejné pořadí jako v app.js
const THREE_CDN = ['https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', 'https://unpkg.com/three@0.170.0/build/three.module.min.js'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(LOCAL.map(u => new Request(u, { cache: 'reload' })));
  for (const u of THREE_CDN) { try { await c.add(u); break; } catch { /* zkusí se další CDN */ } }
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pametovy-svet-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const own = new URL(request.url).origin === location.origin;
  if (!own && !THREE_CDN.includes(request.url)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(request, { ignoreSearch: own });
    const load = () => fetch(request).then(r => { if (r.ok) c.put(request, r.clone()); return r; });
    if (hit) {
      // Vlastní soubory se na pozadí obnoví pro příští spuštění; Three.js má pevnou verzi.
      if (own) e.waitUntil(load().catch(() => {}));
      return hit;
    }
    try { return await load(); }
    catch (err) {
      if (request.mode === 'navigate') return (await c.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
