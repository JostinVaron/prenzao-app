// Nombre, celular y dirección de los clientes se guardan cerrados con llave en el disco de cada equipo.
// Quien copie los archivos del teléfono ve pedidos y precios, no personas. En Android la llave la guarda el almacén de llaves del teléfono;
// en el navegador, una llave que ni siquiera la página puede sacar.
import Dexie, { type DBCore, type DBCoreCursor, type DBCoreMutateRequest, type DBCoreTable, type Middleware } from 'dexie';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { abrirLlave, cerrarLlave } from './boveda';
import { platform } from './plataforma';

let llave: Uint8Array | null = null;
/** La llave de antes ya no abre (restauraron el teléfono): lo cerrado se vuelve a pedir a los otros equipos. */
export let cofrePerdido = false;
const te = new TextEncoder(),
  td = new TextDecoder();
const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
const de64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function cerrar(x: unknown): string {
  const n = crypto.getRandomValues(new Uint8Array(24)),
    c = xchacha20poly1305(llave!, n).encrypt(te.encode(JSON.stringify(x))),
    t = new Uint8Array(24 + c.length);
  t.set(n);
  t.set(c, 24);
  return `z1:${b64(t)}`;
}
export function abrir<T>(s: string): T | undefined {
  try {
    const t = de64(s.slice(3));
    return JSON.parse(td.decode(xchacha20poly1305(llave!, t.subarray(0, 24)).decrypt(t.subarray(24)))) as T;
  } catch {
    return undefined;
  }
}
/** Para un archivo entero, como la copia diaria. Sin llave queda como estaba: vender va primero. */
export const sellar = (texto: string) => (llave ? cerrar(texto) : texto);
export const romperSello = (texto: string) => (cerrado(texto) ? abrir<string>(texto) : texto);
const cerrado = (x: unknown): x is string => typeof x === 'string' && x.startsWith('z1:');
/** El celular es la llave primaria del cliente: en el disco queda una marca que no se puede devolver. */
const marca = (id: unknown) => (typeof id === 'string' && !id.startsWith('t:') ? `t:${b64(hmac(sha256, llave!, te.encode(id))).slice(0, 24)}` : id);

type F = Record<string, unknown>;
interface Regla {
  k?: (k: unknown) => unknown;
  mete: (f: F) => F;
  saca: (f: F) => F | undefined;
}
const CLI = 'customers/';
export const REGLAS: Record<string, Regla> = {
  orders: {
    mete: (f) => (f.customer && !cerrado(f.customer) ? { ...f, customer: cerrar(f.customer) } : f),
    saca: (f) => (cerrado(f.customer) ? { ...f, customer: abrir(f.customer) } : f),
  },
  customers: {
    k: marca,
    mete: (f) => (f.z ? f : { id: marca(f.id), lastAt: f.lastAt, z: cerrar(f) }),
    saca: (f) => (cerrado(f.z) ? abrir<F>(f.z) : f),
  },
  outbox: {
    k: (k) => (typeof k === 'string' && k.startsWith(CLI) ? CLI + String(marca(k.slice(CLI.length))) : k),
    mete: (f) => (f.table === 'customers' && !f.z ? { key: CLI + String(marca(f.id)), table: f.table, at: f.at, z: cerrar(f.id) } : f),
    saca: (f) => {
      if (!cerrado(f.z)) return f;
      const id = abrir<string>(f.z);
      return id ? { key: CLI + id, table: f.table, id, at: f.at } : undefined;
    },
  },
};

const envolver = (t: DBCoreTable, r: Regla): DBCoreTable => {
  const k = r.k ?? ((x: unknown) => x),
    saca = (f: unknown) => (f && typeof f === 'object' ? r.saca(f as F) : f);
  return {
    ...t,
    mutate: (q) =>
      t.mutate(
        q.type === 'add' || q.type === 'put'
          ? ({ ...q, keys: q.keys?.map(k), values: q.values.map((v) => r.mete(v as F)) } as DBCoreMutateRequest)
          : q.type === 'delete'
            ? { ...q, keys: q.keys.map(k) }
            : q,
      ),
    get: (q) => t.get({ ...q, key: k(q.key) }).then(saca),
    getMany: (q) => t.getMany({ ...q, keys: q.keys.map(k) }).then((l) => l.map(saca)),
    query: (q) => t.query(q).then((x) => (q.values ? { ...x, result: x.result.map(saca).filter((y) => y !== undefined) } : x)),
    openCursor: (q) =>
      t.openCursor(q).then(
        (c) =>
          c &&
          (Object.create(c, {
            value: { get: () => saca(c.value) },
            key: { get: () => c.key },
            primaryKey: { get: () => c.primaryKey },
          }) as DBCoreCursor),
      ),
  };
};
export const conCofre: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'cofre',
  create: (c) => ({
    ...c,
    table: (n) => {
      const t = c.table(n),
        r = REGLAS[n];
      return r && llave ? envolver(t, r) : t;
    },
  }),
};

// ------------------------------------------------------------------ la llave
const LL = 'pz.cofre';
/** En el navegador la llave queda envuelta por otra que el propio navegador no deja leer. */
async function delNavegador(): Promise<{ k: Uint8Array; nueva: boolean }> {
  const d = new Dexie('prenzao-cofre');
  d.version(1).stores({ l: 'id' });
  try {
    const f = await d.table('l').get('k');
    if (f) return { k: new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: f.iv }, f.w, f.c)), nueva: false };
    const w = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
      k = crypto.getRandomValues(new Uint8Array(32)),
      iv = crypto.getRandomValues(new Uint8Array(12));
    await d.table('l').put({ id: 'k', w, iv, c: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, w, k) });
    return { k, nueva: true };
  } finally {
    d.close();
  }
}
async function deAndroid(): Promise<{ k: Uint8Array; nueva: boolean }> {
  const g = localStorage.getItem(LL),
    v = g ? await abrirLlave(g) : undefined;
  if (v) return { k: de64(v), nueva: false };
  const k = crypto.getRandomValues(new Uint8Array(32));
  localStorage.setItem(LL, await cerrarLlave(b64(k)));
  return { k, nueva: true };
}

/** Antes de abrir la base: trae la llave y cierra lo que quedó sin cerrar de versiones anteriores. */
export async function prepararCofre(base: string): Promise<void> {
  try {
    const { k, nueva } = platform === 'android' ? await deAndroid() : await delNavegador();
    llave = k;
    if (!(await Dexie.exists(base))) return;
    if (nueva || localStorage.getItem('pz.cofre.ok') !== '1') {
      await cerrarLoViejo(base);
      localStorage.setItem('pz.cofre.ok', '1');
    }
  } catch (e) {
    console.warn('cofre', e);
    llave = null;
  } // sin dónde guardar la llave se trabaja como antes: vender va primero
}
async function cerrarLoViejo(base: string) {
  const d = await new Dexie(base).open(),
    hay = new Set(d.tables.map((t) => t.name));
  try {
    for (const n of ['customers', 'outbox', 'orders']) {
      if (!hay.has(n)) continue;
      const r = REGLAS[n],
        t = d.table(n),
        pk = t.schema.primKey.keyPath as string;
      let desde: unknown = undefined;
      for (;;) {
        const l = (await (desde === undefined ? t.toCollection() : t.where(':id').above(desde)).limit(400).toArray()) as F[];
        if (!l.length) break;
        desde = l[l.length - 1][pk];
        // lo que cerró una llave que ya no existe no se puede leer: se quita y se vuelve a pedir
        const muertos = l.filter((f) => (cerrado(f.z) && !abrir(f.z)) || (cerrado(f.customer) && !abrir(f.customer)));
        if (muertos.length) cofrePerdido = true;
        const vivos = l.filter((f) => !muertos.includes(f)),
          y = vivos.map((f) => r.mete(f)),
          fuera = [...muertos.filter((f) => n !== 'orders').map((f) => f[pk]), ...vivos.filter((f, i) => y[i][pk] !== f[pk]).map((f) => f[pk])];
        const cambian = [...y.filter((f, i) => f !== vivos[i]), ...muertos.filter(() => n === 'orders').map((f) => ({ ...f, customer: undefined }))];
        await d.transaction('rw', t, async () => {
          if (fuera.length) await t.bulkDelete(fuera as string[]);
          if (cambian.length) await t.bulkPut(cambian);
        });
        if (l.length < 400) break;
      }
    }
  } finally {
    d.close();
  }
}
