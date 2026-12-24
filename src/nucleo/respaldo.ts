import { valorUnidad } from './cuentas';
import { db, mem, sinDisco, verSede } from './datos';
import { hora } from './formato';
import { blobToDataURL, dataURLToBlob } from './imagen';
import { fusionar } from './fusion';
import { cierreATurno, normalizar } from './migrar';
import { guardarArchivo } from './plataforma';
import { TABLAS, type Gasto, type NombreTabla, type Pedido, type Sinc } from './tipos';

const sello = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};
const todo = async <T>(t: NombreTabla): Promise<T[]> => (sinDisco ? (mem[t].todos() as unknown as T[]) : db.table(t).toArray());

export async function textoRespaldo(fotos = true) {
  const data: Record<string, unknown> = { app: 'prenzao', version: 3, exportedAt: Date.now() };
  for (const t of TABLAS) data[t] = await todo(t);
  data.expenses = await Promise.all(
    (data.expenses as Gasto[]).map(async (e) => ({ ...e, photo: fotos && e.photo ? await blobToDataURL(e.photo) : undefined })),
  );
  return JSON.stringify(data);
}
export const exportarRespaldo = async () => guardarArchivo(`prenzao-respaldo-${sello()}.json`, await textoRespaldo(), 'application/json');

/** Restaura fusionando: nunca pisa algo más nuevo que ya esté en el equipo. Lee también respaldos de la v0.2. */
export async function importarRespaldo(f: File): Promise<number> {
  let data: any;
  try {
    data = JSON.parse(await f.text());
  } catch {
    throw new Error('Ese archivo no se puede leer');
  }
  if (data?.app !== 'prenzao') throw new Error('Ese archivo no es un respaldo de Prenzao');
  if (data.closes) data.turnos = [...(data.turnos ?? []), ...data.closes.map(cierreATurno)];
  let n = 0;
  for (const t of TABLAS) {
    let filas = ((data[t] as Sinc[]) ?? []).map((r) => normalizar(t, r) as Sinc);
    if (t === 'expenses')
      filas = await Promise.all(
        (filas as unknown as (Gasto & { photo?: unknown })[]).map(async (e) => ({
          ...e,
          photo: typeof e.photo === 'string' ? await dataURLToBlob(e.photo) : undefined,
        })),
      );
    if (!filas.length) continue;
    await db.transaction('rw', db.table(t), db.table('outbox'), async () => {
      const locales = await db.table(t).bulkGet(filas.map((r) => r.id));
      await db.table(t).bulkPut(filas.map((r, i) => fusionar(t, locales[i] as Sinc | undefined, r)));
      await db.table('outbox').bulkPut(filas.map((r) => ({ key: `${t}/${r.id}`, table: t, id: r.id, at: 1 })));
    });
    n += filas.length;
  }
  location.reload();
  return n;
}

const celda = (v: unknown) => {
  const s = v == null ? '' : String(v);
  // un texto que empieza como fórmula no se ejecuta al abrirlo en Excel
  const x = typeof v === 'string' && /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n;]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
};
const csv = (filas: unknown[][]) => '\ufeff' + filas.map((f) => f.map(celda).join(',')).join('\n');

export async function exportarVentas() {
  const os = (await todo<Pedido>('orders')).sort((a, b) => a.createdAt - b.createdAt);
  const filas: unknown[][] = [
    [
      'sede',
      'dia',
      'pedido',
      'hora',
      'canal',
      'estado',
      'producto',
      'extras',
      'cantidad',
      'precio',
      'subtotal',
      'nota',
      'domicilio',
      'descuento',
      'total_pedido',
      'pago',
      'efectivo',
      'transferencia',
      'cliente',
      'telefono',
      'direccion',
      'origen',
    ],
  ];
  for (const o of os)
    o.items.forEach((r, i) => {
      const v = o.payments.filter((p) => !p.anulado);
      const m = (t: string) => v.filter((p) => p.metodo === t).reduce((a, p) => a + p.monto, 0);
      // los valores del pedido van solo en su primera fila, para que la suma en Excel dé bien
      const una = (x: unknown) => (i ? '' : x);
      filas.push([
        verSede(o.sede).nombre,
        o.dayKey,
        o.number,
        hora(o.createdAt),
        o.channel,
        o.status,
        r.name,
        r.extras?.map((e) => e.name).join(' + '),
        r.qty,
        valorUnidad(r),
        r.qty * valorUnidad(r),
        r.note,
        una(o.deliveryFee),
        una(o.descuento ?? 0),
        una(o.total),
        o.payStatus,
        una(m('efectivo')),
        una(m('transferencia')),
        o.customer?.name,
        o.customer?.phone,
        o.customer?.address,
        o.source,
      ]);
    });
  await guardarArchivo(`prenzao-ventas-${sello()}.csv`, csv(filas), 'text/csv');
}
export async function exportarGastos() {
  const gs = (await todo<Gasto>('expenses')).filter((g) => !g.deleted).sort((a, b) => a.createdAt - b.createdAt);
  await guardarArchivo(
    `prenzao-gastos-${sello()}.csv`,
    csv([
      ['sede', 'dia', 'hora', 'categoria', 'tipo', 'proveedor_o_persona', 'valor', 'metodo', 'salio_de_caja', 'nota'],
      ...gs.map((g) => [
        verSede(g.sede).nombre,
        g.dayKey,
        hora(g.createdAt),
        g.category,
        g.kind,
        g.supplier,
        g.amount,
        g.method,
        g.fromCash ? 'si' : 'no',
        g.note,
      ]),
    ]),
    'text/csv',
  );
}
