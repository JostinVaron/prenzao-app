import { useEffect, useState } from 'preact/hooks';
import BASE from './base.json';
import type { MenuWeb, PedidoNuevo, PlatoWeb, Seguimiento, SedeWeb } from '../src/tipos';

export type Sede = SedeWeb & {
  abierto: boolean;
  porque: '' | 'pausa' | 'pronto';
  demora?: number;
  camino?: number;
  /** cerrada ahora: a qué hora abre. El pedido se recibe y queda para esa hora */ para?: number;
};
export type Menu = Omit<MenuWeb, 'sedes'> & { dia: string; sedes: Sede[] };
export interface Linea {
  k: string;
  id: string;
  qty: number;
  sin: string[];
  extras: string[];
  nota?: string;
}
export interface Datos {
  nombre: string;
  celular: string;
  direccion: string;
}

export const EXTRAS = 'combos-y-adicionales',
  COMBO = 'combo-papas-y-gaseosa';
export const PUNTO: Record<number, string> = { 1: 'Mesa 1', 2: 'Mesa 2', 3: 'Mesa 3', 4: 'Caja', 5: 'Barra 1', 6: 'Barra 2' };
/** Los QR impresos llevan estas direcciones: /1 a /6. Todos están en Tunal. */
export const punto =
  typeof location === 'undefined'
    ? 0
    : (() => {
        const m = location.pathname.match(/^\/([1-6])\/?$/);
        return m ? Number(m[1]) : 0;
      })();

export const plata = (n: number) =>
  `$${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, '.')}`;
/** En minúscula, menos las siglas y los nombres propios. */
export const bajo = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bbbq\b|\bbimbo\b|\bpostob[oó]n\b|\bcoca-cola\b|\bprenzao\b/g, (x) =>
      x === 'bbq' ? 'BBQ' : x.replace(/(^|-)./g, (y) => y.toUpperCase()),
    );
export const frase = (l: string[]) => {
  const s = bajo(l.join(', '));
  return s[0].toUpperCase() + s.slice(1);
};
export const h12 = (s = '') => {
  const [h, m] = s.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};
/** «la 1 pm», «las 6 pm». */
export const laHora = (x = '') => `${/^(0?1|13):/.test(x) ? 'la' : 'las'} ${h12(x)}`;
const g = <T>(k: string, d: T): T => {
  try {
    return { v: JSON.parse(localStorage.getItem(k) ?? 'null') ?? d }.v;
  } catch {
    return d;
  }
};
const p = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sin almacenamiento */
  }
};
export const memoria = { leer: g, poner: p };

export const vende = (m: Menu, x: PlatoWeb, sede: string) => x.precio[sede] > 0;
export const acabado = (m: Menu, x: PlatoWeb, sede: string) => x.ag?.[sede] === 'siempre' || x.ag?.[sede] === m.dia;
export const valor = (m: Menu, l: Linea, sede: string) => {
  const de = (id: string) => m.platos.find((y) => y.id === id)?.precio[sede] ?? 0;
  return (de(l.id) + l.extras.reduce((a, e) => a + de(e), 0)) * l.qty;
};

async function pedirJson<T>(ruta: string, o?: RequestInit): Promise<T> {
  const r = await fetch(ruta, { ...o, signal: AbortSignal.timeout(15000) }).catch(() => {
    throw new Error('No hay conexión. Intenta otra vez');
  });
  const j = (await r.json().catch(() => ({ error: 'No hay conexión. Intenta otra vez' }))) as { error?: string };
  if (!r.ok) throw Object.assign(new Error(j.error ?? 'Algo falló'), { status: r.status });
  return j as T;
}
const aHora = (abre?: string, cierra?: string) => {
  const d = new Date(Date.now() - 5 * 3600000),
    m = d.getUTCHours() * 60 + d.getUTCMinutes(),
    n = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  if (!abre || !cierra) return true;
  const a = n(abre),
    c = n(cierra);
  return a <= c ? m >= a && m < c : m >= a || m < c;
};
const proxima = (abre: string) => {
  const t = Date.now(),
    d = new Date(t - 5 * 3600000),
    m = Number(abre.slice(0, 2)) * 60 + Number(abre.slice(3, 5)),
    h = d.getUTCHours() * 60 + d.getUTCMinutes();
  return t + (m - h + (h < m ? 0 : 1440)) * 60000;
};
/** La carta de siempre, mientras llega la del servidor. */
const base = (): Menu => ({
  ...(BASE as unknown as MenuWeb),
  dia: new Date(Date.now() - 9 * 3600000).toISOString().slice(0, 10),
  sedes: BASE.sedes.map((s) => ({
    ...(s as unknown as SedeWeb),
    abierto: s.id !== 'tunal',
    porque: s.id === 'tunal' ? ('pronto' as const) : ('' as const),
    para: s.id === 'tunal' || aHora(s.abre, s.cierra) ? undefined : proxima(s.abre),
  })),
});
/** La carta se refresca sola: si algo se acaba o la sede cierra, se ve sin recargar. */
export function useMenu(puesto?: Menu, vieja = true) {
  const [m, setM] = useState<Menu>(() => {
    if (puesto) return puesto;
    const g = memoria.leer<{ at: number; m: Menu } | null>('pz.menu6', null);
    return g && Date.now() - g.at < 600_000 ? g.m : base();
  });
  useEffect(() => {
    let vivo = true;
    const traer = () =>
      pedirJson<Menu>('/api/menu')
        .then((x) => {
          if (!vivo) return;
          setM(x);
          memoria.poner('pz.menu6', { at: Date.now(), m: x });
        })
        .catch(() => {
          /* sin señal: sigue la última que se vio */
        });
    if (!puesto || vieja) void traer();
    const t = setInterval(() => {
      if (!document.hidden) void traer();
    }, 30000);
    const v = () => {
      if (!document.hidden) void traer();
    };
    // el dueño cambia un precio y se ve aquí en ese momento; si la conexión no abre, queda la vuelta de cada 30 segundos
    let w: WebSocket | null = null,
      r: ReturnType<typeof setTimeout>,
      n = 0;
    const oir = () => {
      if (!vivo || document.hidden || !navigator.onLine) return;
      try {
        w = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/carta`);
        w.onopen = () => {
          n = 0;
        };
        w.onmessage = (e) => {
          if (e.data === 'carta') setTimeout(() => void traer(), Math.random() * 400);
        };
        w.onclose = () => {
          w = null;
          if (vivo) r = setTimeout(oir, Math.min(60_000, 2000 * 2 ** n++));
        };
      } catch {
        /* sin conexión viva */
      }
    };
    const v2 = () => {
      if (!document.hidden && !w) {
        clearTimeout(r);
        oir();
      }
    };
    r = setTimeout(oir, 2500);
    document.addEventListener('visibilitychange', v2);
    addEventListener('online', v2);
    document.addEventListener('visibilitychange', v);
    return () => {
      vivo = false;
      clearInterval(t);
      clearTimeout(r);
      w?.close();
      document.removeEventListener('visibilitychange', v);
      document.removeEventListener('visibilitychange', v2);
      removeEventListener('online', v2);
    };
  }, []);
  return m;
}
export const radicar = (x: { nombre: string; contacto: string; tipo: string; texto: string; sede: string }) =>
  pedirJson<{ radicado: string; at: number }>('/api/pqr', { method: 'POST', body: JSON.stringify(x) });
export const consultarPqr = (consulta: string, contacto: string) =>
  pedirJson<{ radicado: string; at: number; tipo: string; respuesta?: string; respAt?: number }>('/api/pqr', {
    method: 'POST',
    body: JSON.stringify({ consulta, contacto }),
  });
/** Manda el pedido. Si la red falla a la mitad, reintenta con la misma marca: nunca se duplica. */
export async function mandar(x: PedidoNuevo): Promise<Seguimiento> {
  for (let i = 0; ; i++) {
    try {
      return await pedirJson<Seguimiento>('/api/pedido', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(x),
      });
    } catch (e) {
      if ((e as { status?: number }).status || i >= 3)
        throw (e as { status?: number }).status ? e : new Error('No hay señal. Tu pedido no salió: intenta otra vez');
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}
export const hacer = (id: string, que: 'avise' | 'devolver' | 'suelta' | 'cancelar', x: object) =>
  pedirJson<Seguimiento>(`/api/pedido/${id}/${que}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(x),
  }).then(leido);
const leido = (s: Seguimiento) => ({ ...s, leido: Date.now() });
export function useSeguir(id: string | null) {
  const [s, setS] = useState<Seguimiento | null>(null);
  const [no, setNo] = useState(false);
  const [sin, setSin] = useState(false); // sin señal: lo que se ve puede estar viejo
  useEffect(() => {
    if (!id) return;
    setS(null);
    setNo(false);
    let vivo = true,
      w: WebSocket | null = null,
      t: ReturnType<typeof setTimeout>,
      n = 0;
    const mirar = () =>
      pedirJson<Seguimiento>(`/api/pedido/${id}`)
        .then((x) => {
          if (!vivo) return;
          setSin(false);
          setS(leido(x));
        })
        .catch((e) => {
          if (!vivo) return;
          if (e.status === 404) setNo(true);
          else setSin(true);
        });
    const abrir = () => {
      if (!vivo) return;
      w = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/pedido/${id}`);
      w.onmessage = (e) => {
        if (e.data !== 'P') {
          n = 0;
          setSin(false);
          setS(leido(JSON.parse(e.data)));
        }
      };
      w.onclose = () => {
        if (!vivo) return;
        void mirar();
        t = setTimeout(abrir, Math.min(15000, 1000 * 2 ** n++));
      };
    };
    void mirar();
    abrir();
    const late = setInterval(() => {
      if (w?.readyState === 1) w.send('p');
    }, 25000);
    const v = () => {
      if (!document.hidden) void mirar();
    };
    document.addEventListener('visibilitychange', v);
    const cayo = () => setSin(true),
      volvio = () => void mirar();
    addEventListener('offline', cayo);
    addEventListener('online', volvio);
    return () => {
      vivo = false;
      clearTimeout(t);
      clearInterval(late);
      document.removeEventListener('visibilitychange', v);
      removeEventListener('offline', cayo);
      removeEventListener('online', volvio);
      w?.close();
    };
  }, [id]);
  return { s, no, sin, poner: (x: Seguimiento) => setS(leido(x)) };
}
