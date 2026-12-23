import { useEffect, useState } from 'preact/hooks';
import BASE from './base.json';
import type { MenuWeb, PedidoNuevo, PlatoWeb, Seguimiento, SedeWeb } from '../src/tipos';

export type Sede = SedeWeb & { abierto: boolean; porque: '' | 'pausa' | 'horario' | 'nadie'; /** en horario, pero la caja no está conectada: el pedido sale por WhatsApp */ porWa?: boolean };
export type Menu = Omit<MenuWeb, 'sedes'> & { dia: string; sedes: Sede[] };
export interface Linea { k: string; id: string; qty: number; sin: string[]; extras: string[]; nota?: string }
export interface Datos { nombre: string; celular: string; direccion: string }

export const EXTRAS = 'combos-y-adicionales', COMBO = 'combo-papas-y-gaseosa';
export const PUNTO: Record<number, string> = { 1: 'Mesa 1', 2: 'Mesa 2', 3: 'Mesa 3', 4: 'Caja', 5: 'Barra 1', 6: 'Barra 2' };
/** Los QR impresos llevan estas direcciones: /1 a /6. Todos están en Tunal. */
export const punto = (() => { const m = location.pathname.match(/^\/([1-6])\/?$/); return m ? Number(m[1]) : 0; })();

export const plata = (n: number) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.')}`;
/** En minúscula, menos las siglas. */
export const bajo = (s: string) => s.toLowerCase().replace(/\bbbq\b/g, 'BBQ');
export const frase = (l: string[]) => { const s = bajo(l.join(', ')); return s[0].toUpperCase() + s.slice(1); };
export const h12 = (s = '') => { const [h, m] = s.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const g = <T,>(k: string, d: T): T => { try { return { v: JSON.parse(localStorage.getItem(k) ?? 'null') ?? d }.v; } catch { return d; } };
const p = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
export const memoria = { leer: g, poner: p };

export const vende = (m: Menu, x: PlatoWeb, sede: string) => x.precio[sede] > 0;
export const acabado = (m: Menu, x: PlatoWeb, sede: string) => x.ag?.[sede] === 'siempre' || x.ag?.[sede] === m.dia;
export const valor = (m: Menu, l: Linea, sede: string) => { const de = (id: string) => m.platos.find((y) => y.id === id)?.precio[sede] ?? 0; return (de(l.id) + l.extras.reduce((a, e) => a + de(e), 0)) * l.qty; };

async function pedirJson<T>(ruta: string, o?: RequestInit): Promise<T> {
  const r = await fetch(ruta, { ...o, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({ error: 'No hay conexión. Intenta otra vez' }));
  if (!r.ok) throw Object.assign(new Error(j.error ?? 'Algo falló'), { status: r.status });
  return j as T;
}
const aHora = (abre?: string, cierra?: string) => {
  const d = new Date(Date.now() - 5 * 3600000), m = d.getUTCHours() * 60 + d.getUTCMinutes(), n = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  if (!abre || !cierra) return true;
  const a = n(abre), c = n(cierra);
  return a <= c ? m >= a && m < c : m >= a || m < c;
};
const conWa = (m: Menu): Menu => ({ ...m, sedes: m.sedes.map((s) => (s.porque === 'nadie' && s.whatsapp ? { ...s, abierto: true, porWa: true } : s)) });
/** La carta de siempre: el sitio se ve completo aunque el servidor o la caja no respondan. */
const base = (): Menu => conWa({ ...(BASE as unknown as MenuWeb), dia: new Date(Date.now() - 9 * 3600000).toISOString().slice(0, 10), sedes: BASE.sedes.map((s) => { const h = aHora(s.abre, s.cierra); return { ...(s as unknown as SedeWeb), abierto: false, porque: h ? 'nadie' : 'horario' }; }) });
/** La carta se refresca sola: si algo se acaba o la sede cierra, se ve sin recargar. */
export function useMenu() {
  const [m, setM] = useState<Menu>(() => { const g = memoria.leer<{ at: number; m: Menu } | null>('pz.menu', null); return g && Date.now() - g.at < 600_000 ? g.m : base(); });
  useEffect(() => {
    let vivo = true;
    const traer = () => pedirJson<Menu>('/api/menu').then((x) => { if (!vivo) return; const y = conWa(x); setM(y); memoria.poner('pz.menu', { at: Date.now(), m: y }); }).catch((e) => { if (vivo && e.status === 503) setM(base()); });
    void traer();
    const t = setInterval(() => { if (!document.hidden) void traer(); }, 30000);
    const v = () => { if (!document.hidden) void traer(); };
    document.addEventListener('visibilitychange', v);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, []);
  return m;
}
/** Antes de mandar por WhatsApp se pregunta otra vez: puede que la caja ya esté conectada. */
export const conectada = (sede: string) => pedirJson<Menu>('/api/menu').then((m) => m.sedes.find((s) => s.id === sede)?.abierto ?? false).catch(() => false);
export const radicar = (x: { nombre: string; contacto: string; tipo: string; texto: string; sede: string }) => pedirJson<{ radicado: string; at: number }>('/api/pqr', { method: 'POST', body: JSON.stringify(x) });
/** Manda el pedido. Si la red falla a la mitad, reintenta con la misma marca: nunca se duplica. */
export async function mandar(x: PedidoNuevo): Promise<Seguimiento> {
  for (let i = 0; ; i++) {
    try { return await pedirJson<Seguimiento>('/api/pedido', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x) }); }
    catch (e) { if ((e as { status?: number }).status || i >= 3) throw (e as { status?: number }).status ? e : new Error('No hay señal. Tu pedido no salió: intenta otra vez'); await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
}
export function useSeguir(id: string | null) {
  const [s, setS] = useState<Seguimiento | null>(null);
  const [no, setNo] = useState(false);
  useEffect(() => {
    if (!id) return;
    let vivo = true, w: WebSocket | null = null, t: ReturnType<typeof setTimeout>, n = 0;
    const mirar = () => pedirJson<Seguimiento>(`/api/pedido/${id}`).then((x) => vivo && setS(x)).catch((e) => vivo && e.status === 404 && setNo(true));
    const abrir = () => {
      if (!vivo) return;
      w = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/pedido/${id}`);
      w.onmessage = (e) => { if (e.data !== 'P') { n = 0; setS(JSON.parse(e.data)); } };
      w.onclose = () => { if (!vivo) return; void mirar(); t = setTimeout(abrir, Math.min(15000, 1000 * 2 ** n++)); };
    };
    void mirar(); abrir();
    const late = setInterval(() => { if (w?.readyState === 1) w.send('p'); }, 25000);
    const v = () => { if (!document.hidden) void mirar(); };
    document.addEventListener('visibilitychange', v);
    return () => { vivo = false; clearTimeout(t); clearInterval(late); document.removeEventListener('visibilitychange', v); w?.close(); };
  }, [id]);
  return { s, no };
}
