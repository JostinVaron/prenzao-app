import { describe, expect, it } from 'vitest';
import {
  alcanza,
  costo,
  curva,
  demanda,
  existencia,
  gastado,
  pronosticar,
  propuestos,
  realidad,
  usoDe,
  type Uso,
  uno,
} from '../src/nucleo/inventario';
import { CARTA } from '../src/nucleo/carta';
import type { Insumo, MovInv, Pedido, Producto } from '../src/nucleo/tipos';

const ins = (x: Partial<Insumo> = {}): Insumo => ({ id: 'q', nombre: 'Queso mozzarella', unidad: 'g', sort: 0, active: true, ...x });
const pan = ins({ id: 'p', nombre: 'Pan de prenzao', unidad: 'und' });
const plato = (gasta: Producto['gasta']): Producto => ({
  id: 'x',
  name: 'X',
  short: 'X',
  category: 'prenzados',
  price: 1,
  description: '',
  sort: 0,
  active: true,
  gasta,
});
const ped = (x: Partial<Pedido> = {}): Pedido => ({
  id: 'o',
  sede: 'tunal',
  number: 1,
  dayKey: '2026-12-01',
  createdAt: 100,
  updatedAt: 100,
  channel: 'llevar',
  items: [{ id: 'r', productId: 'x', name: 'X', price: 1, qty: 2 }],
  subtotal: 0,
  deliveryFee: 0,
  total: 0,
  status: 'preparando',
  statusAt: 0,
  payments: [],
  payStatus: 'pagado',
  log: [],
  ...x,
});
const mov = (x: Partial<MovInv>): MovInv => ({ id: Math.random().toString(), at: 0, sede: 'tunal', insumo: 'q', tipo: 'conteo', n: 0, ...x });
const P = new Map([
    [
      'x',
      plato([
        { i: 'q', n: 80 },
        { i: 'p', n: 1 },
      ]),
    ],
  ]),
  I = new Map([
    ['q', ins()],
    ['p', pan],
    ['b', ins({ id: 'b', nombre: 'Bolsa kraft', unidad: 'und', porPedido: ['llevar', 'domicilio'] })],
  ]);
const azar = (s: number) => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

describe('lo que gasta un pedido', () => {
  it('descuenta por receta, y una bolsa por pedido', () => {
    const u = usoDe(gastado(ped())!, P, I);
    expect(u.get('q')).toBe(160);
    expect(u.get('p')).toBe(2);
    expect(u.get('b')).toBe(1);
  });
  it('«sin queso» no gasta queso', () => {
    const o = ped();
    o.items[0].note = 'Sin queso mozzarella, bien tostado';
    const u = usoDe(gastado(o)!, P, I);
    expect(u.get('q')).toBeUndefined();
    expect(u.get('p')).toBe(2);
  });
  it('en la mesa no gasta bolsa', () => expect(usoDe(gastado(ped({ channel: 'aqui' }))!, P, I).get('b')).toBeUndefined());
  it('lo que nadie cocinó no gasta', () => {
    expect(gastado(ped({ status: 'nuevo' }))).toBeNull();
    expect(gastado(ped({ status: 'cancelado' }))).toBeNull();
    expect(gastado(ped({ espera: 1, total: 5 }))).toBeNull();
  });
  it('cancelado cuando ya estaba hecho, sí', () => expect(gastado(ped({ status: 'cancelado', log: [{ status: 'listo', at: 1 }] }))).not.toBeNull());
});
describe('cuánto hay', () => {
  const g = (at: number, n: number) => ({ at, sede: 'tunal', u: new Map([['q', n]]) as Uso });
  it('sin contar no se inventa', () => expect(existencia(ins(), 'tunal', [mov({ tipo: 'compra', n: 500 })], [])).toBeNull());
  it('último conteo, más lo que llegó, menos lo vendido y lo dañado', () =>
    expect(
      existencia(
        ins(),
        'tunal',
        [mov({ at: 1, n: 9999 }), mov({ at: 10, n: 1000 }), mov({ at: 20, tipo: 'compra', n: 500 }), mov({ at: 30, tipo: 'merma', n: 100 })],
        [g(5, 777), g(15, 160), g(25, 80)],
      )!.hay,
    ).toBe(1160));
  it('un traslado sale de una sede y entra a la otra', () => {
    const m = [mov({ at: 1, n: 1000 }), mov({ at: 1, sede: 'trailer', n: 200 }), mov({ at: 2, tipo: 'traslado', n: 300, a: 'trailer' })];
    expect(existencia(ins(), 'tunal', m, [])!.hay).toBe(700);
    expect(existencia(ins(), 'trailer', m, [])!.hay).toBe(500);
  });
  it('el orden en que lleguen los cambios no importa', () => {
    const m = [mov({ at: 10, n: 1000 }), mov({ at: 20, tipo: 'compra', n: 500 }), mov({ at: 30, tipo: 'merma', n: 100 })];
    const a = existencia(ins(), 'tunal', m, [g(15, 60)]),
      b = existencia(ins(), 'tunal', [...m].reverse(), [g(15, 60)]);
    expect(a).toEqual(b);
  });
});
describe('el pronóstico, medido contra 60 negocios inventados de 10 semanas', () => {
  // cada negocio tiene su venta base, sus días fuertes, su tendencia y su azar; el sistema no los conoce
  const PESO = [1.5, 0.7, 0.75, 0.85, 1, 1.5, 1.9];
  const negocio = (k: number) => {
    const r = azar(k * 7919 + 13),
      base = 1500 + r() * 6000,
      tend = 1 + (r() - 0.4) * 0.006,
      ruido = 0.12 + r() * 0.18;
    const l: { dia: string; n: number }[] = [];
    for (let d = 0; d < 70; d++) {
      const f = new Date(2026, 9, 1 + d),
        z = Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r());
      l.push({
        dia: `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`,
        n: Math.max(0, base * PESO[f.getDay()] * tend ** d * (1 + z * ruido)),
      });
    }
    return l;
  };
  it('acierta la venta de mañana mejor que repetir el promedio de la semana', () => {
    let e = 0,
      p = 0,
      n = 0;
    for (let k = 0; k < 60; k++) {
      const l = negocio(k);
      for (let d = 28; d < 70; d++) {
        const h = l.slice(0, d),
          hoy = l[d],
          q = new Date(`${hoy.dia}T12:00`).getDay(),
          y = demanda(h, q, hoy.dia).media,
          s = h.slice(-7).reduce((a, x) => a + x.n, 0) / 7;
        e += Math.abs(y - hoy.n) / hoy.n;
        p += Math.abs(s - hoy.n) / hoy.n;
        n++;
      }
    }
    console.info(`error medio: ${((100 * e) / n).toFixed(1)} %; con el promedio de 7 días: ${((100 * p) / n).toFixed(1)} %`);
    expect(e / n).toBeLessThan((p / n) * 0.75);
  });
  it('pidiendo cuando avisa, no se queda sin producto', () => {
    let sin = 0,
      dias = 0,
      vueltas = 0,
      media = 0;
    const i = ins({ entrega: 1, cubre: 3, paquete: { nombre: 'Bloque', trae: 2500 } }),
      c = curva(Array(24).fill(0), { abre: '13:00', cierra: '22:00' });
    for (let k = 0; k < 60; k++) {
      const l = negocio(k);
      let hay = l[20].n * 4,
        llega = 0;
      for (let d = 21; d < 70; d++) {
        hay += llega;
        llega = 0;
        const t = new Date(`${l[d].dia}T21:59:00`).getTime();
        hay -= l[d].n;
        if (hay < 0) {
          sin++;
          hay = 0;
        }
        const p = pronosticar(i, { hay }, l.slice(0, d), { hoy: l[d].dia, ahora: t, usadoHoy: l[d].n, curva: c, sede: 'tunal' });
        if (p.pide && p.nivel !== 'bien') {
          llega = p.pide;
          vueltas++;
        }
        media += hay / l[d].n;
        dias++;
      }
    }
    console.info(
      `días sin producto: ${sin} de ${dias} (${((100 * sin) / dias).toFixed(2)} %); pedidos al proveedor: ${((vueltas / dias) * 7).toFixed(1)} por semana; en nevera, en promedio: ${(media / dias).toFixed(1)} días`,
    );
    expect(sin / dias).toBeLessThan(0.02);
  });
  it('dice a qué hora se acaba, con menos de una hora de error', () => {
    let e = 0,
      n = 0;
    const c = curva([], { abre: '13:00', cierra: '22:00' });
    for (let k = 0; k < 60; k++) {
      const l = negocio(k),
        d = 60,
        dia = l[d],
        total = dia.n,
        a = 17,
        ido = total * c(a),
        hay0 = total * 0.8,
        hay = hay0 - ido;
      if (hay <= 0) continue;
      const real = 13 + 9 * 0.8,
        p = pronosticar(ins(), { hay }, l.slice(0, d), {
          hoy: dia.dia,
          ahora: new Date(`${dia.dia}T17:00:00`).getTime(),
          usadoHoy: ido,
          curva: c,
          sede: 'tunal',
        });
      if (p.nivel === 'hoy') {
        const f = new Date(p.fin!);
        e += Math.abs(f.getHours() + f.getMinutes() / 60 - real);
        n++;
      }
    }
    console.info(`error de la hora: ${((60 * e) / n).toFixed(0)} min, en ${n} de 60 casos avisó`);
    expect(e / n).toBeLessThan(1);
    expect(n).toBeGreaterThan(45);
  });
  it('con pocos días no adivina: usa el mínimo y dice que está aprendiendo', () => {
    const p = pronosticar(ins({ minimo: { tunal: 1000 } }), { hay: 900 }, [{ dia: '2026-12-01', n: 500 }], {
      hoy: '2026-12-02',
      ahora: new Date('2026-12-02T18:00').getTime(),
      usadoHoy: 0,
      curva: () => 0.5,
      sede: 'tunal',
    });
    expect(p.nivel).toBe('pedir');
    expect(p.aprende).toBe(4);
  });
});
describe('lo demás', () => {
  it('nota que se gasta más de lo que dice la receta', () => {
    const m = [mov({ at: 1, n: 5000 }), mov({ at: 100, n: 1700 })],
      g = [{ at: 50, sede: 'tunal', u: new Map([['q', 3000]]) as Uso }];
    expect(realidad(ins(), 'tunal', m, g)!.factor).toBeCloseTo(1.1);
  });
  it('para cuántos alcanza, y cuánto cuesta', () => {
    const p = plato([
      { i: 'q', n: 80 },
      { i: 'p', n: 1 },
    ]);
    expect(alcanza(p, (i) => (i === 'q' ? 500 : 20))).toBe(6);
    const m = new Map([
      ['q', ins({ paquete: { nombre: '', trae: 1000, precio: 30000 } })],
      ['p', ins({ id: 'p', paquete: { nombre: '', trae: 10, precio: 12000 } })],
    ]);
    expect(costo(p, m)).toBe(3600);
    m.get('p')!.paquete = undefined;
    expect(costo(p, m)).toBeNull();
  });
  it('saca los insumos de la carta real, con pan y bolsa', () => {
    const l = propuestos(CARTA),
      n = l.map((x) => x.nombre);
    console.info(l.map((x) => `${x.nombre} (${x.unidad}, ${x.platos.length})`).join(', '));
    for (const x of ['Pan de prenzao', 'Queso mozzarella', 'Lechuga', 'Tocineta', 'Bolsa kraft']) expect(n).toContain(x);
    expect(new Set(n).size).toBe(n.length);
  });
});

it('un paquete se dice en singular', () => {
  const l = {
    Bloques: 'bloque',
    Cartones: 'cartón',
    Costales: 'costal',
    Canastas: 'canasta',
    Moldes: 'molde',
    Unidades: 'unidad',
    Paquetes: 'paquete',
    Libras: 'libra',
    Panes: 'pan',
  };
  for (const [v, u] of Object.entries(l)) expect(uno(v)).toBe(u);
});
