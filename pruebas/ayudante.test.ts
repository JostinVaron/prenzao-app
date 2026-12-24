import { describe, expect, it } from 'vitest';
import { calcular, sinRespaldo, soloCuenta } from '../src/ia/calculo';
import { hayAfan, planear } from '../src/nucleo/plancha';
import { emergencia } from '../src/ia/emergencia';
import { periodo } from '../src/ia/fechas';
import { Velo } from '../src/ia/velo';
import type { Pedido, Producto } from '../src/nucleo/tipos';

describe('calculadora', () => {
  const T: [string, number][] = [
    ['15% de 80 mil', 12000],
    ['80.000 - 15%', 68000],
    ['45000*(1-15%)', 38250],
    ['18.900 x 3 + 4.500', 61200],
    ['¿Cuánto es 3 por 18.900?', 56700],
    ['la mitad de 90 mil', 45000],
    ['promedio(12000,18000)', 15000],
    ['redondear(1234/7,50)', 200],
    ['2,5 * 4', 10],
    ['1.5*2', 3],
    ['1,2 millones entre 30', 40000],
    ['-5+2^3', 3],
    ['100000 menos 57.300', 42700],
    ['techo(10/3)', 4],
    ['1 - 20%', 0.8],
    ['(2+3)*4%', 0.2],
  ];
  it.each(T)('%s', (q, r) => expect(calcular(q)).toBeCloseTo(r, 6));
  it.each(['5/0', '2+', 'alert(1)', '(2', '2 2', 'process', '9^9^9^9'])('rechaza %s', (q) => expect(() => calcular(q)).toThrow());
  it('solo es cuenta si no hay nada más', () => {
    expect(soloCuenta('¿cuánto es 12 x 3.500?')).toBe(42000);
    expect(soloCuenta('2 mexicanos y 1 coca')).toBeNull();
    expect(soloCuenta('pedido 12')).toBeNull();
    expect(soloCuenta('hola')).toBeNull();
  });
});
describe('cifras inventadas', () => {
  const f = 'Total $1.234.500 en 41 pedidos. Promedio $30.110. Mexicano 18900';
  it('deja pasar lo consultado', () => expect(sinRespaldo('Van $1.234.500, unos 1,2 millones, a $30.110 cada uno (#112, 6:30).', f)).toEqual([]));
  it('señala lo que nadie dijo', () => expect(sinRespaldo('Subieron 18% y ganaste $400.000', f)).toEqual(['18%', '$400.000']));
});
describe('orden de la cocina', () => {
  const ya = 1_800_000_000_000,
    prod = new Map(['mex', 'mix', 'coca'].map((id) => [id, { id, category: id === 'coca' ? 'bebidas' : 'prenzados' } as Producto] as const)),
    ped = (n: number, min: number, l: [string, number, string?][], x: Partial<Pedido> = {}) =>
      ({
        id: `o${n}`,
        number: n,
        createdAt: ya - min * 60000,
        status: 'preparando',
        items: l.map(([p, qty, note], i) => ({ id: `r${i}`, productId: p, name: p, price: 1, qty, note })),
        log: [],
        ...x,
      }) as unknown as Pedido;
  it('junta lo igual sin dejar atrás al más viejo, y no manda bebidas a la plancha', () => {
    const p = planear(
      [
        ped(1, 14, [
          ['mex', 1],
          ['coca', 1],
        ]),
        ped(2, 9, [['mix', 1]]),
        ped(3, 5, [['mex', 2, 'Sin cebolla']]),
      ],
      [],
      {
        ahora: ya,
        meta: 12,
        productos: prod,
      },
    );
    expect(p.tandas.map((t) => [t.plato, t.n, t.de.map((d) => d.o.number)])).toEqual([
      ['mex', 3, [1, 3]],
      ['mix', 1, [2]],
    ]);
    expect(p.tandas[0].de[1].nota).toBe('Sin cebolla');
    expect(p.tarde).toEqual([{ o: expect.objectContaining({ number: 1 }), min: 2 }]);
    expect(p.pronto.map((o) => o.number)).toEqual([2]);
    expect(p.espera).toBeUndefined(); // sin salidas de hoy no se inventa un tiempo
  });
  it('lo ya hecho no se repite y lo lejano espera su turno', () => {
    const l = [1, 2, 3, 4, 5, 6].map((n) => ped(n, 7 - n, [['mex', 1]]));
    const p = planear(l, [], { ahora: ya, meta: 12, productos: prod, hechos: { 'o1/r0/mex': { e: 'hecho' } } });
    expect(p.tandas[0].de.map((d) => d.o.number)).toEqual([2, 3, 4, 5]);
    expect(p.platos).toBe(5);
  });
  const salio = (n: number, entro: number, listo: number) =>
    ped(n, entro, [['mex', 1]], { log: [{ status: 'listo', at: ya - listo * 60000 }] as Pedido['log'] });
  it('el tiempo de espera sale del ritmo de hoy cuando había fila', () => {
    const p = planear([ped(1, 1, [['mex', 1]])], [salio(91, 48, 40), salio(92, 45, 36), salio(93, 42, 32), salio(94, 40, 28)], {
      ahora: ya,
      meta: 12,
      productos: prod,
    });
    expect([p.mediana, p.cada, p.espera]).toEqual([10, 4, 10]);
  });
  it('los ratos sin clientes no cuentan como demora', () => {
    const hoy = [salio(91, 98, 90), salio(92, 68, 60), salio(93, 38, 30), salio(94, 18, 10)];
    const l = [1, 2, 3, 4].map((n) => ped(n, 1, [['mex', 1]]));
    expect(planear(l, hoy, { ahora: ya, meta: 12, productos: prod }).espera).toBeUndefined();
    expect(planear(l.slice(0, 1), hoy, { ahora: ya, meta: 12, productos: prod }).espera).toBe(8);
  });
  it('ofrece ayuda cuando toca', () => expect([hayAfan(4, 0), hayAfan(5, 0), hayAfan(2, 2)]).toEqual([false, true, true]));
});
describe('periodos', () => {
  const s = { dia: '2026-12-24' }; // jueves
  it.each([
    ['viernes', '2026-12-18', '2026-12-18'],
    ['jueves', '2026-12-24', '2026-12-24'],
    ['esta_semana', '2026-12-21', '2026-12-24'],
    ['semana_pasada', '2026-12-14', '2026-12-20'],
    ['mes_pasado', '2026-11-01', '2026-11-30'],
    ['ultimos_7', '2026-12-18', '2026-12-24'],
  ])('%s', (p, d, h) => expect(periodo({ periodo: p }, s)).toEqual([d, h]));
  it('por fechas, aunque vengan al revés', () =>
    expect(periodo({ periodo: 'fechas', desde: '2026-12-10', hasta: '2026-12-01' }, s)).toEqual(['2026-12-01', '2026-12-10']));
});
describe('nombres tapados', () => {
  it('van con clave y vuelven', () => {
    const v = new Velo();
    expect([v.de('Carlos Pérez', 'C'), v.de('carlos', 'C'), v.de('Rosa', 'P')]).toEqual(['[C1]', '[C1]', '[P1]']);
    expect(v.tapar('¿y el de Carlos?')).toBe('¿y el de [C1]?');
    expect(v.destapar('Dile a [C1] que [P1] ya sale, [C9]')).toBe('Dile a Carlos que Rosa ya sale, esa persona');
  });
});
describe('emergencias, sin internet', () => {
  it.each([
    ['se quemó la mano una compañera', /20 minutos/],
    ['huele a gas', /123/],
    ['un cliente se está ahogando', /5 golpes/],
    ['se prendió la freidora', /nunca le eches agua/],
    ['me corté con el cuchillo', /[Pp]resiona/],
    ['se le está hinchando la cara a un cliente', /epinefrina/],
  ])('%s', (q, r) => expect(emergencia(q)?.t).toMatch(r));
  it.each(['se quemó el pan', 'se cortó la luz', 'se acabó la tocineta', '¿cuánto llevamos?', 'corta la cuenta en dos'])('no confunde «%s»', (q) =>
    expect(emergencia(q)).toBeNull(),
  );
});

it('una pregunta general del manual llega a su página', async () => {
  Object.assign(globalThis, {
    addEventListener: () => {},
    document: { addEventListener: () => {}, documentElement: { dataset: {} } },
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  const { delManual } = await import('../src/ia/directo');
  expect(delManual('como cambio el precio de un plato en la carta')?.t).toMatch(/La carta/);
  expect(delManual('como cambio un pedido')?.t).toMatch(/Pedidos de hoy/);
});
