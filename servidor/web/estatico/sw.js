// Lo que no cambia se guarda en el celular: la segunda visita abre al instante, aun con mala señal.
// La carta y los precios siempre se le preguntan primero al servidor.
const V = 'pz-1', FIJO = /^\/(assets|letra)\//, FOTO = /^\/(fotos|platos|sitio|bandeja)\//, PAGINA = /^\/(carta|historia|sedes|alianzas|contacto|ayuda|[1-6])?\/?$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('pz-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
const guarda = async (q, r) => { if (r.ok && r.type === 'basic') { const c = await caches.open(V); await c.put(q, r.clone()); } return r; };
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/app')) return;
  if (FIJO.test(u.pathname)) return e.respondWith(caches.match(q).then((g) => g || fetch(q).then((r) => guarda(q, r))));
  if (FOTO.test(u.pathname)) return e.respondWith(caches.match(q).then((g) => { const n = fetch(q).then((r) => guarda(q, r)); if (g) { e.waitUntil(n.catch(() => {})); return g; } return n; }));
  if (q.mode === 'navigate' && PAGINA.test(u.pathname)) e.respondWith((async () => {
    const n = fetch(q).then((r) => guarda(u.pathname, r)), g = await caches.match(u.pathname);
    if (!g) return n;
    e.waitUntil(n.catch(() => {}));
    return Promise.race([n.catch(() => g), new Promise((ok) => setTimeout(() => ok(g), 3500))]);
  })());
});
