// Base de datos local + copia en memoria. Las pantallas leen SOLO de memoria (instantáneo);
// cada escritura va primero a disco en una transacción y luego a memoria.
import Dexie from 'dexie';
import { useMemo, useSyncExternalStore } from 'react';
import { CATEGORIAS, prenzaos } from './carta';
import { conCofre, prepararCofre } from './cofre';
import { diaDe, moverDia, primerNombre } from './formato';
import { enOrden, fusionar, igual, limitar } from './fusion';
import { hlcNow, hlcObserve, setHlcNode } from './hlc';
import { cartaInicial, cierreATurno, NEGOCIO, normalizar } from './migrar';
import {
  TABLAS,
  type Ajustes,
  type Negocio,
  type NombreTabla,
  type Pedido,
  type Persona,
  type Producto,
  type Puesto,
  type Registro,
  type Rol,
  type Sede,
  type Sinc,
  type Tablas,
} from './tipos';

export const PRACTICA = (() => {
  try {
    return import.meta.env.VITE_DEMO === '1' || new URLSearchParams(location.search).has('practica') || localStorage.getItem('pz.practica') === '1';
  } catch {
    return import.meta.env.VITE_DEMO === '1';
  }
})();

const D3 = 3 * 86400000;
export const db = new Dexie(PRACTICA ? 'prenzao-practica' : 'prenzao');
// si otra pestaña abre una versión más nueva, esta suelta la base y se actualiza
db.on('versionchange', () => {
  db.close();
  location.reload();
});
db.version(1).stores({
  products: 'id, category, sort',
  orders: 'id, dayKey, createdAt, status, payStatus, synced',
  expenses: 'id, dayKey, createdAt, category, synced',
  closes: 'id, dayKey, createdAt',
  kv: 'key',
});
db.version(2).stores({
  products: 'id, category, sort',
  orders: 'id, dayKey, createdAt, status, payStatus',
  expenses: 'id, dayKey, createdAt, category, personId',
  closes: 'id, dayKey, createdAt',
  people: 'id',
  customers: 'id, lastAt',
  devices: 'id',
  config: 'id',
  kv: 'key',
  outbox: 'key, at',
});
db.version(3)
  .stores({ turnos: 'id, openedAt' })
  .upgrade(async (tx) => {
    for (const t of ['orders', 'expenses', 'people', 'config'] as NombreTabla[]) {
      const filas = await tx.table(t).toArray();
      await tx.table(t).bulkPut(filas.map((r) => normalizar(t, r)));
    }
    const viejos = await tx.table('products').toArray();
    await tx.table('products').clear();
    await tx.table('products').bulkPut(viejos.map((r) => normalizar('products', r)));
    const cierres = await tx.table('closes').toArray();
    await tx.table('turnos').bulkPut(cierres.map(cierreATurno));
    // que los demás equipos reciban la versión nueva de cada registro
    await tx.table('outbox').clear();
    for (const t of ['orders', 'expenses', 'people', 'config', 'products', 'turnos'] as NombreTabla[]) {
      const ids = await tx.table(t).toCollection().primaryKeys();
      await tx.table('outbox').bulkPut(ids.map((id) => ({ key: `${t}/${id}`, table: t, id, at: Date.now() })));
    }
  });

db.version(4).stores({ registro: 'id, at' });
db.version(5).stores({ jornadas: 'id, inicio' });
// 6: se llaman prenzaos, y el domicilio depende de la distancia a cada sede
db.version(6)
  .stores({})
  .upgrade(async (tx) => {
    await tx
      .table('products')
      .toCollection()
      .modify((p: { name: string; short: string }) => {
        p.name = prenzaos(p.name);
        p.short = prenzaos(p.short);
      });
    await tx
      .table('orders')
      .where('status')
      .anyOf('nuevo', 'preparando', 'listo', 'enviado')
      .modify((o: { items?: { name: string }[] }) => {
        for (const i of o.items ?? []) i.name = prenzaos(i.name);
      });
    await tx
      .table('config')
      .toCollection()
      .modify((c: Record<string, unknown>) => {
        Object.assign(c, normalizar('config', c));
      });
  });

db.version(7).stores({ insumos: 'id', movs: 'id, at' });

// ------------------------------------------------------------------ memoria
type Oyente = () => void;
class Memoria<T extends Sinc> {
  m = new Map<string, T>();
  private lista: T[] | null = null;
  private oyentes = new Set<Oyente>();
  poner(filas: T[]) {
    for (const f of filas) this.m.set(f.id, f);
    this.avisar();
  }
  avisar() {
    this.lista = null;
    this.oyentes.forEach((o) => o());
  }
  todos = (): T[] => (this.lista ??= [...this.m.values()]);
  oir = (o: Oyente) => {
    this.oyentes.add(o);
    return () => void this.oyentes.delete(o);
  };
}
export const mem = Object.fromEntries(TABLAS.map((t) => [t, new Memoria()])) as unknown as { [K in NombreTabla]: Memoria<Tablas[K]> };
export function useTabla<K extends NombreTabla>(t: K): Tablas[K][] {
  return useSyncExternalStore(mem[t].oir, mem[t].todos);
}

let ajustes: Ajustes;
const oyAjustes = new Set<Oyente>();
export const useAjustes = () =>
  useSyncExternalStore(
    (o) => (oyAjustes.add(o), () => void oyAjustes.delete(o)),
    () => ajustes,
  );
export const verAjustes = () => ajustes;

/** true si el equipo no deja guardar en disco (modo privado estricto): se trabaja en memoria. */
export let sinDisco = false;

function nombreEquipo(): string {
  const ua = navigator.userAgent;
  const modelo = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1]?.trim();
  const conocidos: Record<string, string> = {
    CPH2895: 'Oppo A6c',
    'SM-S931B': 'Galaxy S25',
    'SM-X133': 'Galaxy Tab A11',
    'SM-X135': 'Galaxy Tab A11',
  };
  if (modelo && modelo !== 'K') return conocidos[modelo] ?? modelo;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad|Macintosh.*Mobile/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return Math.min(screen.width, screen.height) >= 600 ? 'Tablet' : 'Celular';
  return 'Computador';
}

export function uid(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const cortoId = () => uid().slice(0, 8);

/** Poca memoria o pocos núcleos: la app arranca en modo liviano. */
const lento = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;

async function migrarAjustes(): Promise<Ajustes> {
  const v = (await db.table('kv').get('device'))?.value as Partial<Ajustes> | undefined;
  return {
    deviceId: v?.deviceId ?? uid(),
    deviceName: v?.deviceName ?? nombreEquipo(),
    soundOn: true,
    fuerte: true,
    letra: 0,
    onboarded: false,
    bloqueoMin: 10,
    liviano: lento(),
    ...v,
  };
}

export async function abrir() {
  try {
    if (!PRACTICA) {
      await prepararCofre(db.name);
      db.use(conCofre);
    }
    await db.open();
    ajustes = await migrarAjustes();
    await db.table('kv').put({ key: 'device', value: ajustes });
  } catch (e) {
    if ((e as Error).name === 'VersionError') throw e;
    console.warn('Sin disco:', e);
    sinDisco = true;
    ajustes = {
      deviceId: uid(),
      deviceName: nombreEquipo(),
      soundOn: true,
      fuerte: true,
      letra: 0,
      onboarded: false,
      bloqueoMin: 10,
      liviano: lento(),
    };
  }
  setHlcNode(ajustes.deviceId);
  if (!sinDisco) {
    const desde = Date.now() - D3;
    const [pedA, pedB, pedC, gastos, turnos, ...resto] = await Promise.all([
      db.table('orders').where('createdAt').above(desde).toArray(),
      db.table('orders').where('payStatus').equals('pendiente').toArray(),
      db.table('orders').where('status').anyOf('nuevo', 'preparando', 'listo', 'enviado').toArray(),
      db.table('expenses').where('createdAt').above(desde).toArray(),
      db.table('turnos').orderBy('openedAt').reverse().limit(80).toArray(),
      ...(['products', 'people', 'devices', 'config'] as const).map((t) => db.table(t).toArray()),
    ]);
    mem.orders.poner([...pedA, ...pedB, ...pedC]);
    mem.expenses.poner(gastos);
    mem.turnos.poner(turnos);
    (['products', 'people', 'devices', 'config'] as const).forEach((t, i) => mem[t].poner(resto[i]));
    mem.config.poner(mem.config.todos().map((c) => normalizar('config', c)));
    mem.jornadas.poner(await db.table('jornadas').orderBy('inicio').reverse().limit(400).toArray());
    mem.insumos.poner(await db.table('insumos').toArray());
    mem.movs.poner(
      await db
        .table('movs')
        .where('at')
        .above(Date.now() - 70 * 86400_000)
        .toArray(),
    );
    mem.registro.poner(await db.table('registro').orderBy('at').reverse().limit(300).toArray());
    mem.customers.poner(await db.table('customers').orderBy('lastAt').reverse().limit(400).toArray());
  }
  // productos nuevos de fábrica que este equipo aún no tiene
  const faltan = cartaInicial().filter((p) => !mem.products.m.has(p.id));
  if (faltan.length) {
    if (!sinDisco) await db.table('products').bulkPut(faltan);
    mem.products.poner(faltan);
  }
  setInterval(podar, 30 * 60000);
  canal?.addEventListener('message', async (e) => {
    const { t, id } = e.data as { t: NombreTabla | 'kv'; id: string };
    if (t === 'kv') {
      ajustes = (await db.table('kv').get('device')).value;
      oyAjustes.forEach((o) => o());
      return;
    }
    const f = await db.table(t).get(id);
    if (f) mem[t].poner([f]);
  });
}

/** Saca de memoria lo viejo ya cerrado, para que la app siga liviana tras días encendida. */
function podar() {
  const lim = Date.now() - D3;
  for (const o of mem.orders.todos())
    if (o.createdAt < lim && o.payStatus === 'pagado' && ['entregado', 'cancelado'].includes(o.status)) mem.orders.m.delete(o.id);
  for (const g of mem.expenses.todos()) if (g.createdAt < lim) mem.expenses.m.delete(g.id);
  mem.orders.avisar();
  mem.expenses.avisar();
}

// ------------------------------------------------------------------ escritura
// marca única por cambio: dos cambios en el mismo milisegundo no se confunden al confirmar el envío
let ultima = 0;
export const marca = () => (ultima = Math.max(Date.now(), ultima + 0.001));
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(PRACTICA ? 'pz-practica' : 'pz') : null;
const alCambiar = new Set<Oyente>();
export const onCambioLocal = (f: Oyente) => (alCambiar.add(f), () => void alCambiar.delete(f));

const GUARDA_PEDIDO = 90,
  GUARDA_CLIENTE = 365;
/** Los datos de una persona no se guardan para siempre: a los 90 días el pedido queda sin celular ni dirección, y quien no vuelve en un año sale de la libreta. */
export async function olvidar() {
  if (PRACTICA || sinDisco) return 0;
  const lim = diaDe(Date.now() - GUARDA_PEDIDO * 86400_000),
    l = (await db.table('orders').where('dayKey').between(moverDia(lim, -120), lim).toArray()) as Pedido[];
  const viejos = l.filter((o) => !o.olvidado && (o.customer?.phone || o.customer?.address)).slice(0, 300);
  for (const o of viejos) await mutar('orders', o.id, (c) => c && { ...c, olvidado: 1 as const, customer: { name: primerNombre(c.customer?.name) } });
  const c = (await db
    .table('customers')
    .where('lastAt')
    .below(Date.now() - GUARDA_CLIENTE * 86400_000)
    .limit(300)
    .toArray()) as { id: string; deleted?: 1 }[];
  for (const x of c)
    if (!x.deleted)
      await mutar('customers', x.id, (y) => y && ({ id: y.id, orders: y.orders, spent: y.spent, lastAt: y.lastAt, deleted: 1 as const } as never));
  return viejos.length + c.length;
}

/** Lee, cambia y guarda en una sola transacción. Si `fn` devuelve undefined no toca nada. */
export async function mutar<K extends NombreTabla>(
  t: K,
  id: string,
  fn: (cur: Tablas[K] | undefined) => Tablas[K] | undefined,
): Promise<Tablas[K] | undefined> {
  let out: Tablas[K] | undefined;
  const cambiar = (cur: Tablas[K] | undefined) => {
    const n = fn(cur);
    return n && ({ ...(t === 'orders' ? enOrden(n as Pedido) : n), id, _hlc: hlcNow() } as Tablas[K]);
  };
  if (sinDisco) out = cambiar(mem[t].m.get(id) as Tablas[K] | undefined);
  else
    await db.transaction('rw', db.table(t), db.table('outbox'), async () => {
      out = cambiar(await db.table(t).get(id));
      if (!out) return;
      await db.table(t).put(out);
      if (!PRACTICA) await db.table('outbox').put({ key: `${t}/${id}`, table: t, id, at: marca() });
    });
  if (out) {
    (mem[t] as unknown as Memoria<Sinc>).poner([out]);
    canal?.postMessage({ t, id });
    alCambiar.forEach((f) => f());
  }
  return out;
}
export const guardar = <K extends NombreTabla>(t: K, fila: Tablas[K]) => mutar(t, fila.id, () => fila) as Promise<Tablas[K]>;
export const cambiar = <K extends NombreTabla>(t: K, id: string, c: Partial<Tablas[K]>) => mutar(t, id, (cur) => cur && { ...cur, ...c });

/** Lo que solo vive en este equipo y nunca viaja. */
export const sinLocal = (x: Sinc) => {
  const { photo, lastNudgeAt, ...r } = x as Sinc & { photo?: unknown; lastNudgeAt?: unknown };
  void photo;
  void lastNudgeAt;
  return r;
};

/** Aplica lo que llegó de otros equipos, en una sola escritura por tabla. Devuelve los registros que venían de un equipo sin mando y no se aceptaron completos. */
export async function recibirLote(t: NombreTabla, crudas: Sinc[], sinMando?: Set<Sinc>, yaEsta?: (id: string) => void): Promise<string[]> {
  const nuevas: Sinc[] = [],
    corregir: string[] = [],
    llego = new Map<string, Sinc>();
  await db.transaction('rw', db.table(t), async () => {
    const ids = [...new Set(crudas.map((c) => c.id))],
      de = new Map(((await db.table(t).bulkGet(ids)) as (Sinc | undefined)[]).map((x, i) => [ids[i], x])),
      por = new Map(de);
    for (const c of crudas) {
      let f = normalizar(t, c) as Sinc;
      hlcObserve(f._hlc);
      const y = por.get(f.id);
      if (sinMando?.has(c)) {
        const l = limitar(t, y, f);
        f = l.r;
        if (l.corrige) corregir.push(f.id);
      }
      por.set(f.id, fusionar(t, y, f));
      if (yaEsta) llego.set(f.id, f);
    }
    for (const [id, x] of por) {
      const l = de.get(id);
      if (yaEsta && x && llego.has(id) && igual(sinLocal(x), llego.get(id))) yaEsta(id);
      if (x && (!l || !igual(x, l))) nuevas.push(x);
    }
    if (nuevas.length) await db.table(t).bulkPut(nuevas);
  });
  if (!nuevas.length) return corregir;
  const lim = Date.now() - D3;
  const ver =
    t !== 'orders'
      ? nuevas
      : (nuevas as Pedido[]).filter((o) => o.createdAt >= lim || o.payStatus !== 'pagado' || !['entregado', 'cancelado'].includes(o.status));
  if (ver.length) (mem[t] as unknown as Memoria<Sinc>).poner(ver);
  if (nuevas.length < 40) for (const f of nuevas) canal?.postMessage({ t, id: f.id });
  return corregir;
}

export async function ajustar(c: Partial<Ajustes>) {
  ajustes = { ...ajustes, ...c };
  oyAjustes.forEach((o) => o());
  if (!sinDisco) await db.table('kv').put({ key: 'device', value: ajustes });
  canal?.postMessage({ t: 'kv' });
}

/** Historia por día (para resúmenes largos): va a disco solo si hace falta. */
export async function historia<K extends 'orders' | 'expenses'>(t: K, desdeDia: string, hastaDia: string): Promise<Tablas[K][]> {
  if (sinDisco) return (mem[t].todos() as Tablas[K][]).filter((x) => x.dayKey >= desdeDia && x.dayKey <= hastaDia);
  return db.table(t).where('dayKey').between(desdeDia, hastaDia, true, true).toArray();
}

// ------------------------------------------------------------------ lecturas comunes
export const verNegocio = (): Negocio => mem.config.m.get('business') ?? NEGOCIO;
export function useNegocio(): Negocio {
  useTabla('config');
  return verNegocio();
}
export const verSede = (id = ajustes.sede): Sede => verNegocio().sedes.find((s) => s.id === id) ?? verNegocio().sedes[0];
export function useSede(): Sede {
  useNegocio();
  return verSede(useAjustes().sede);
}
export const guardarNegocio = (c: Partial<Negocio>) => mutar('config', 'business', (cur) => ({ ...(cur ?? NEGOCIO), ...c, id: 'business' }));
export const guardarSede = (id: string, c: Partial<Sede>) =>
  mutar('config', 'business', (cur) => ({ ...(cur ?? NEGOCIO), sedes: (cur ?? NEGOCIO).sedes.map((s) => (s.id === id ? { ...s, ...c } : s)) }));

export function usePersonas(): Persona[] {
  const l = useTabla('people');
  return useMemo(() => l.filter((p) => p.active && !p.deleted).sort((a, b) => a.createdAt - b.createdAt), [l]);
}
export function useYo(): Persona | undefined {
  const id = useAjustes().personId;
  useTabla('people');
  return id ? mem.people.m.get(id) : undefined;
}
export const rolDe = (p?: Persona): Rol => p?.rol ?? (p?.owner ? 'dueno' : 'equipo');
export const puestosDe = (p?: Persona): Puesto[] =>
  rolDe(p) === 'dueno' ? ['caja', 'cocina', 'domicilios', 'negocio'] : p?.puestos?.length ? p.puestos : ['caja', 'cocina', 'domicilios'];
export const puedeAutorizar = (p?: Persona) => rolDe(p) !== 'equipo';

export const anotar = (tipo: Registro['tipo'], detalle: string, x: Partial<Registro> = {}) =>
  guardar('registro', { id: uid(), at: Date.now(), by: ajustes.personId, sede: ajustes.sede, equipo: ajustes.deviceName, tipo, detalle, ...x });

export const hoy = () => diaDe(Date.now(), verNegocio().dayCutoffHour);

export function useCarta(): Producto[] {
  const l = useTabla('products');
  return useMemo(() => {
    const o = new Map(CATEGORIAS.map((c, i) => [c.id, i]));
    return l.filter((p) => !p.deleted).sort((a, b) => (o.get(a.category) ?? 99) - (o.get(b.category) ?? 99) || a.sort - b.sort);
  }, [l]);
}

// PIN: PBKDF2 con sal por persona. Con SHA simple, los 10.000 PIN posibles se probaban en un instante.
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function derivar(pin: string, sal: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 210000 }, k, 256));
}
export async function hashPin(pin: string): Promise<string> {
  const sal = hex(crypto.getRandomValues(new Uint8Array(12)));
  return `v2$${sal}$${await derivar(pin, sal)}`;
}
async function coincide(clave: string, g = '') {
  const [, sal, h] = g.split('$');
  return !!h && (await derivar(clave, sal)) === h;
}
export async function pinCorrecto(pin: string, p: Persona): Promise<boolean> {
  const g = p.pinHash ?? '';
  if (g.startsWith('v2$')) return coincide(pin, g);
  const viejo = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('prenzao:' + pin))) === g;
  if (viejo) void hashPin(pin).then((pinHash) => cambiar('people', p.id, { pinHash })); // se fortalece solo al usarlo
  return viejo;
}

// Código de recuperación del dueño: 8 caracteres sin letras que se confundan (nada de O/0 ni I/1)
export function codigoNuevo() {
  const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const c = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => L[b % L.length]).join('');
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}
const llano = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashCodigo = (c: string) => hashPin(llano(c));
export const codigoCorrecto = (c: string, p: Persona) => coincide(llano(c), p.recHash);

// Cinco intentos y espera creciente: probar los 10.000 PIN deja de ser posible. Se guarda para que reiniciar no lo borre.
const LL = 'pz.intentos';
type Intentos = Record<string, { n: number; hasta: number }>;
const leerInt = (): Intentos => {
  try {
    return JSON.parse(localStorage.getItem(LL) ?? '{}');
  } catch {
    return {};
  }
};
const ponerInt = (x: Intentos) => {
  try {
    localStorage.setItem(LL, JSON.stringify(x));
  } catch {
    /* sin almacenamiento */
  }
};
export const esperaPin = (id: string) => Math.max(0, Math.ceil(((leerInt()[id]?.hasta ?? 0) - Date.now()) / 1000));
export function anotarIntento(id: string, bien: boolean) {
  const x = leerInt();
  if (bien) delete x[id];
  else {
    const n = (x[id]?.n ?? 0) + 1;
    x[id] = { n, hasta: n >= 5 ? Date.now() + Math.min(900, 30 * 2 ** (n - 5)) * 1000 : 0 };
    if (n === 5) void anotar('seguridad', `Cinco PIN equivocados para ${mem.people.m.get(id)?.name ?? 'alguien'}`);
  }
  ponerInt(x);
}
