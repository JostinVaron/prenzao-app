// Muestra: la misma página de prenzao.com con un servidor de mentiras adentro. No recibe pedidos, ni plata, ni datos.
(() => {
  let ruta = '/';
  window.__ruta = () => ruta;
  const push = history.pushState.bind(history);
  history.pushState = (e, t, u) => {
    if (u) ruta = new URL(u, 'https://x.co').pathname;
    try { push({ ...(e || {}), ruta }, ''); } catch {}
  };
  try { history.replaceState({ ruta }, ''); } catch {}
  addEventListener('popstate', (e) => { ruta = e.state?.ruta || '/'; });
  const espera = (ms) => new Promise((r) => setTimeout(r, ms)), P = new Map(), W = new Map();
  let menu;
  const min = (x) => x.split(':').reduce((a, b) => a * 60 + +b, 0);
  const carta = async () => {
    menu ||= await (await real('menu.json')).json();
    const d = new Date(Date.now() - 5 * 36e5), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    for (const s of menu.sedes) { const a = min(s.abre); s.para = m >= a && m < min(s.cierra) ? undefined : Date.now() + ((a - m + 1440) % 1440) * 6e4; }
    return menu;
  };
  const real = window.fetch.bind(window);
  const di = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
  const avisa = (o) => { o.ahora = Date.now(); for (const w of W.get(o.id) || []) w.onmessage?.({ data: JSON.stringify(o) }); };
  const sigue = async (o) => {
    Object.assign(o, { pagado: o.pago !== 'efectivo', pagadoAt: Date.now(), estado: 'preparando', desde: Date.now(), min: o.canal === 'domicilio' ? 30 : 10, vence: undefined, aviso: undefined, para: undefined }); avisa(o);
    await espera(9000); Object.assign(o, { estado: 'listo', listoAt: Date.now() }); avisa(o);
    if (o.canal === 'domicilio') { await espera(8000); o.estado = 'enviado'; avisa(o); }
    await espera(9000); Object.assign(o, { estado: 'entregado', finAt: Date.now() }); avisa(o);
  };
  const crea = (b) => {
    const s = menu.sedes.find((x) => x.id === b.sede), pr = (id) => { const p = menu.platos.find((x) => x.id === id); return [p, typeof p.precio === 'object' ? p.precio[b.sede] : p.precio]; };
    let sub = 0;
    const items = (b.items || []).map((i) => {
      const [p, v] = pr(i.id); let t = v || 0;
      for (const e of i.extras || []) t += pr(e)[1] || 0;
      sub += t * i.qty; return { nombre: p.nombre, qty: i.qty, valor: t * i.qty, detalle: (i.sin || []).length ? 'Sin ' + i.sin.join(', ').toLowerCase() : undefined };
    });
    const dom = b.canal === 'domicilio' ? (b.cerca ? 0 : s.domicilio) : 0, ef = b.pago === 'efectivo';
    return { id: b.idem, numero: 12, sede: b.sede, canal: b.canal, punto: b.punto, estado: ef ? 'nuevo' : 'porpagar', at: Date.now(), subtotal: sub, domicilio: dom, total: sub + dom - (ef ? 0 : 1), ajuste: ef ? undefined : 1, pago: b.pago, vence: ef ? undefined : Date.now() + 9e5, items, solo: true, cocina: true, pagar: ef ? undefined : { llave: 'llave de muestra', nombre: 'Prenzao', banco: 'No envíes plata' } };
  };
  window.fetch = async (u, o = {}) => {
    const r = String(u.url || u);
    if (!r.includes('/api/')) return real(u, o);
    await espera(120);
    const b = o.body ? JSON.parse(o.body) : {}, q = r.match(/\/api\/pedido\/([\w-]+)(?:\/(\w+))?/);
    if (r.includes('/api/menu')) return di(await carta());
    if (r.includes('/api/pqr')) return b.consulta ? di({ error: 'Esta es una muestra' }, 404) : di({ radicado: 'MUESTRA-1', at: Date.now() });
    if (q) { const p = P.get(q[1]); if (!p) return di({ error: 'no' }, 404); if (q[2] === 'suelta') p.estado = 'vencido'; if (q[2] === 'avise') { p.aviso = Date.now(); avisa(p); setTimeout(() => void sigue(p), 2500); } return di({ ...p, ahora: Date.now() }); }
    if (r.endsWith('/api/pedido')) { await carta(); const p = crea(b); P.set(p.id, p); setTimeout(() => p.estado !== 'vencido' && !p.aviso && void sigue(p), p.pago === 'efectivo' ? 5000 : 12000); return di({ ...p, ahora: Date.now() }, 201); }
    return di({ ok: true });
  };
  window.WebSocket = class { readyState = 1; constructor(u) { const i = String(u).match(/pedido\/([\w-]+)/)?.[1]; if (i) W.set(i, [...(W.get(i) || []), this]); setTimeout(() => this.onopen?.(), 50); } send() {} close() { this.readyState = 3; } };
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('pz.ultimo')) localStorage.removeItem(k); } catch {}
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); } catch {}
  addEventListener('click', (e) => { const a = e.target.closest?.('a[href]'); if (a && /^\/api\/|^\/app/.test(a.getAttribute('href'))) e.preventDefault(); }, true);
})();
