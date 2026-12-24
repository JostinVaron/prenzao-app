// Datos de práctica: para aprender a usar la app sin tocar la plata de verdad.
// Todo es inventado y vive en una base aparte que nunca se sincroniza.
import { CARTA, COMBO, deFabrica } from './carta';
import { estadoPago, subtotalDe, totalDe } from './cuentas';
import { ajustar, db, mem, sinDisco } from './datos';
import { diaDe, inicioDelDia } from './formato';
import { hlcNow } from './hlc';
import { NEGOCIO } from './migrar';
import type { Canal, Estado, Gasto, Pago, Pedido, Persona, Renglon, Turno } from './tipos';

let semilla = 20261222;
const azar = () => (semilla = (semilla * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const de = <T>(l: T[]): T => l[Math.floor(azar() * l.length)];
const NOMBRES = ['Laura', 'Camilo', 'Doña Rosa', 'Andrés', 'Valentina', 'Julián', 'Paola', 'Mateo', 'Sandra', 'Felipe'];
const NOTAS = ['Sin cebolla', 'Salsas aparte', 'Sin tomate', 'Bien tostado'];

export async function sembrarPractica() {
  if (mem.people.m.size) return;
  const ahora = Date.now();
  const dia = diaDe(ahora);
  const abre = Math.max(inicioDelDia(dia) + 60000, ahora - 5.2 * 3600000);
  const venden = CARTA.filter((p) => p.price > 0 && p.category !== 'combos-y-adicionales');
  const gente: Persona[] = [
    { id: 'p1', name: 'Dueña (práctica)', owner: true, rol: 'dueno', tono: 0, active: true, createdAt: 1 },
    { id: 'p2', name: 'Cocina (práctica)', owner: false, tono: 1, dailyRate: 60000, active: true, createdAt: 2 },
    { id: 'p3', name: 'Caja (práctica)', owner: false, tono: 2, dailyRate: 60000, active: true, createdAt: 3 },
  ];
  const pedidos: Pedido[] = [];
  const hacer = (sede: string, number: number, at: number, status: Estado, canal: Canal, paga: boolean): Pedido => {
    const items: Renglon[] = Array.from({ length: 1 + Math.floor(azar() * 2.4) }, (_, k) => {
      const p = azar() < 0.55 ? de(venden.filter((x) => x.category === 'prenzados')) : de(venden);
      const combo = azar() < 0.3 ? deFabrica(COMBO)! : null;
      return {
        id: `r${k}`,
        productId: p.id,
        name: p.name,
        price: p.price,
        qty: azar() < 0.2 ? 2 : 1,
        note: azar() < 0.2 ? de(NOTAS) : undefined,
        extras: combo ? [{ productId: combo.id, name: combo.name, price: combo.price }] : undefined,
      };
    });
    const fee = canal === 'domicilio' ? 3000 : 0;
    const total = totalDe(items, fee);
    const ef = azar() < 0.6;
    const payments: Pago[] = paga
      ? [
          {
            id: `g${number}${sede}`,
            metodo: ef ? 'efectivo' : 'transferencia',
            cuenta: ef ? undefined : de(['Nequi', 'Daviplata']),
            monto: total,
            at: at + 30000,
            by: 'p3',
          },
        ]
      : [];
    const listo = at + (5 + azar() * 8) * 60000;
    const o: Pedido = {
      id: `${sede}-${number}`,
      sede,
      number,
      dayKey: dia,
      createdAt: at,
      updatedAt: at,
      createdBy: 'p3',
      device: 'practica',
      channel: canal,
      items,
      subtotal: subtotalDe(items),
      deliveryFee: fee,
      total,
      customer:
        canal === 'domicilio'
          ? { name: de(NOMBRES), phone: '3000000000', address: 'Calle de práctica 12 # 34-56' }
          : azar() < 0.6
            ? { name: de(NOMBRES) }
            : undefined,
      status,
      statusAt: status === 'preparando' ? at : Math.min(ahora - 60000, listo),
      payments,
      payStatus: 'pendiente',
      source: azar() < 0.25 ? 'whatsapp' : 'caja',
      log: [
        { status: 'preparando', at, by: 'p3' },
        ...(status !== 'preparando' ? [{ status: 'listo' as const, at: Math.min(ahora - 60000, listo), by: 'p2' }] : []),
      ],
      _hlc: hlcNow(),
    };
    o.payStatus = estadoPago(o);
    return o;
  };
  for (const [sede, n] of [
    ['tunal', 26],
    ['trailer', 17],
  ] as const) {
    const tramo = Math.max(1, ahora - 26 * 60000 - abre);
    for (let i = 0; i < n; i++)
      pedidos.push(
        hacer(sede, i + 1, abre + tramo * ((i + azar() * 0.6) / n), 'entregado', de(['aqui', 'llevar', 'llevar', 'domicilio'] as Canal[]), true),
      );
    const vivos: [number, Estado, Canal, boolean][] = [
      [14, 'enviado', 'domicilio', false],
      [13, 'listo', 'llevar', true],
      [11.5, 'listo', 'aqui', false],
      [10.4, 'preparando', 'aqui', true],
      [7.2, 'preparando', 'domicilio', false],
      [3.1, 'preparando', 'llevar', true],
      [0.8, 'preparando', 'aqui', true],
    ];
    vivos.forEach(([min, e, c, p], i) => pedidos.push(hacer(sede, n + i + 1, ahora - min * 60000, e, c, p)));
  }
  const gastos: Gasto[] = [
    {
      id: 'x1',
      sede: 'tunal',
      dayKey: dia,
      createdAt: abre + 1200000,
      amount: 38000,
      category: 'Pan',
      supplier: 'Panadería (práctica)',
      method: 'efectivo',
      fromCash: true,
      by: 'p3',
    },
    {
      id: 'x2',
      sede: 'trailer',
      dayKey: dia,
      createdAt: abre + 1500000,
      amount: 24500,
      category: 'Verduras',
      supplier: 'Plaza (práctica)',
      method: 'efectivo',
      fromCash: true,
      by: 'p3',
    },
  ];
  const turnos: Turno[] = ['tunal', 'trailer'].map((sede) => ({
    id: `t-${sede}`,
    sede,
    base: 100000,
    desde: inicioDelDia(dia),
    openedAt: abre,
    openedBy: 'p3',
    moves: [],
  }));
  const negocio = { ...NEGOCIO, sedes: NEGOCIO.sedes.map((s) => ({ ...s, meta: 900000, domicilio: 3000, whatsapp: '3000000000' })) };
  if (!sinDisco) {
    await db.table('people').bulkPut(gente);
    await db.table('orders').bulkPut(pedidos);
    await db.table('expenses').bulkPut(gastos);
    await db.table('turnos').bulkPut(turnos);
    await db.table('config').put(negocio);
  }
  mem.people.poner(gente);
  mem.orders.poner(pedidos);
  mem.expenses.poner(gastos);
  mem.turnos.poner(turnos);
  mem.config.poner([negocio]);
  await ajustar({ onboarded: true, sede: 'tunal', personId: 'p1', bloqueoMin: 0 });
}
