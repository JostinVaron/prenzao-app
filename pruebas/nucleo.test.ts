import { limitar } from '../src/nucleo/fusion';
import { corto, presentar, verdad } from '../src/nucleo/redaccion';
import { describe, expect, it } from 'vitest';
import { envio } from '../src/nucleo/cerca';
import { billetesProbables, cuentaCaja, estadoPago, etiquetas, saldo, totalDe } from '../src/nucleo/cuentas';
import { canon, enOrden, fusionar } from '../src/nucleo/fusion';
import { CARTA, ingredientesDe, llano, prenzaos, visibleEn } from '../src/nucleo/carta';
import { codigoCorrecto, codigoNuevo, hashCodigo, hashPin, pinCorrecto, puedeAutorizar, puestosDe, rolDe } from '../src/nucleo/datos';
import { normalizar } from '../src/nucleo/migrar';
import { encodeLinkOrder, leerWhatsApp } from '../src/nucleo/lector';
import { diaDe, dinero, limpiar } from '../src/nucleo/formato';
import type { Pago, Pedido, Persona, Producto, Turno } from '../src/nucleo/tipos';

const base = (x: Partial<Pedido> = {}): Pedido => {
  const o: Pedido = {
    id: 'a',
    sede: 'tunal',
    number: 1,
    dayKey: '2026-12-27',
    createdAt: 1000,
    updatedAt: 1000,
    channel: 'aqui',
    items: [{ id: 'r', productId: 'prenzado-mixto', name: 'Mixto', price: 16500, qty: 1 }],
    subtotal: 16500,
    deliveryFee: 0,
    total: 16500,
    status: 'preparando',
    statusAt: 1000,
    payments: [],
    payStatus: 'pendiente',
    log: [{ status: 'preparando', at: 1000 }],
    _hlc: '1',
    _c: '1',
    ...x,
  };
  o.payStatus = estadoPago(o);
  return o;
};
const pago = (id: string, monto: number, x: Partial<Pago> = {}): Pago => ({ id, metodo: 'efectivo', monto, at: 2000, ...x });

describe('fusión', () => {
  it('no pierde nada: uno edita, otro marca listo y otro cobra, todos sin señal', () => {
    const o = base();
    const edita = { ...o, items: [{ ...o.items[0], qty: 2 }], total: 33000, subtotal: 33000, _c: '5', _hlc: '5' };
    const cocina = { ...o, status: 'listo' as const, statusAt: 3000, _hlc: '6' };
    const caja = { ...o, payments: [pago('p', 16500)], payStatus: 'pagado' as const, _hlc: '7' };
    const f = fusionar('orders', fusionar('orders', edita, cocina), caja);
    expect(f.total).toBe(33000);
    expect(f.status).toBe('listo');
    expect(saldo(f)).toBe(16500);
    expect(f.payStatus).toBe('pendiente');
  });
  it('converge igual en cualquier orden (2.000 casos al azar)', () => {
    let s = 7;
    const r = (n: number) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    const est = ['preparando', 'listo', 'enviado', 'entregado', 'cancelado'] as const;
    const v = (): Pedido =>
      base({
        _hlc: String(r(5)),
        _c: String(r(4)),
        total: 10000 + r(3) * 1000,
        status: est[r(5)],
        statusAt: r(6),
        _s: r(3),
        updatedAt: r(9),
        payments: Array.from({ length: r(3) }, () => pago('p' + r(3), 5000, r(3) ? {} : { anulado: { at: r(4) } })).filter(
          (p, i, a) => a.findIndex((q) => q.id === p.id) === i,
        ),
        log: Array.from({ length: r(3) }, () => ({ status: est[r(5)], at: r(5) })),
      });
    for (let i = 0; i < 2000; i++) {
      const [a, b, c] = [v(), v(), v()];
      const x = fusionar('orders', fusionar('orders', a, b), c);
      const y = fusionar('orders', a, fusionar('orders', c, b));
      const z = fusionar('orders', fusionar('orders', c, a), b);
      const lim = (o: Pedido) => canon({ ...o });
      expect(lim(y)).toBe(lim(x));
      expect(lim(z)).toBe(lim(x));
      expect(lim(fusionar('orders', x, a))).toBe(lim(x));
    }
  });
  it('lo que un equipo escribe es lo mismo que les queda a los demás: pagar tarde un pedido que esperaba', async () => {
    const { entrar } = await import('../src/nucleo/pedidos');
    for (const status of ['preparando', 'listo'] as const) {
      const antes = base({ status, espera: 1000, _hlc: '3' });
      const yo = enOrden({ ...entrar({ ...antes, payments: [pago('p', 16500)], payStatus: 'pagado' }, undefined, 9000), _hlc: '4' });
      expect(canon(fusionar('orders', antes, yo))).toBe(canon(yo));
    }
  });
  it('el mismo pago visto por dos equipos queda igual en los dos', () => {
    const a = base({ payments: [pago('x', 16500, { by: 'ana' })], _hlc: '3' }),
      b = base({ payments: [pago('x', 16500, { by: 'luis' })], _hlc: '4' });
    expect(canon(fusionar('orders', a, b))).toBe(canon(fusionar('orders', b, a)));
  });
  it('deshacer gana sobre el estado adelantado de otro equipo', () => {
    const listo = base({ status: 'listo', _hlc: '3' });
    const vuelto = base({ status: 'preparando', _s: 1, _hlc: '4' });
    expect(fusionar('orders', vuelto, listo).status).toBe('preparando');
  });
  it('agotado en el tráiler no agota en El Tunal', () => {
    const p = CARTA[0];
    const a = { ...p, _hlc: '2', porSede: { trailer: { agotado: '2026-12-27', _h: '2' } } } as Producto;
    const b = { ...p, _hlc: '3', porSede: { tunal: { price: 18000, _h: '3' } } } as Producto;
    const f = fusionar('products', a, b);
    expect(f.porSede).toEqual({ trailer: { agotado: '2026-12-27', _h: '2' }, tunal: { price: 18000, _h: '3' } });
  });
});

describe('plata', () => {
  it('caja: base + efectivo − gastos de la caja ± movimientos, por sede', () => {
    const t = { sede: 'tunal', base: 100000, desde: 1000, moves: [{ id: 'm', at: 5, monto: -50000, motivo: 'retiro' }] } as unknown as Turno;
    const ps = [
      base({ payments: [pago('1', 16500)] }),
      base({ id: 'b', payments: [pago('2', 10000), pago('3', 6500, { metodo: 'transferencia', cuenta: 'Nequi' })] }),
      base({ id: 'c', sede: 'trailer', payments: [pago('4', 99999)] }),
      base({ id: 'd', status: 'cancelado', payments: [pago('5', 16500, { anulado: { at: 3000 } })] }),
      base({ id: 'e', payments: [pago('6', 7000, { at: 500 })] }), // antes de abrir
    ];
    const g = [
      { id: 'g', sede: 'tunal', dayKey: '', createdAt: 2000, amount: 8000, category: 'Pan', method: 'efectivo' as const, fromCash: true },
      { id: 'h', sede: 'tunal', dayKey: '', createdAt: 2000, amount: 9000, category: 'Gas', method: 'efectivo' as const, fromCash: false },
    ];
    const c = cuentaCaja(t, ps, g);
    expect(c).toMatchObject({ ventas: 26500, gastos: 8000, transferencias: 6500, esperado: 100000 + 26500 - 8000 - 50000 });
  });
  it('devolver hoy un pago de un turno anterior sale de la caja de hoy', () => {
    const t = { sede: 'tunal', base: 50000, desde: 10000, moves: [] } as unknown as Turno;
    expect(cuentaCaja(t, [base({ status: 'cancelado', payments: [pago('1', 16500, { at: 2000, anulado: { at: 12000 } })] })], []).esperado).toBe(
      33500,
    );
  });
  it('totales con extras, domicilio y descuento', () => {
    expect(
      totalDe([{ id: '1', productId: 'x', name: 'x', price: 16500, qty: 2, extras: [{ productId: 'c', name: 'c', price: 8000 }] }], 3000, 2000),
    ).toBe(50000);
  });
  it('billetes probables', () => {
    expect(billetesProbables(33500)).toEqual([34000, 35000, 40000, 50000, 100000]);
    expect(billetesProbables(20000)).toEqual([50000, 100000]);
  });
  it('dos equipos sin señal con el mismo número: 12 y 12B', () => {
    const e = etiquetas([
      base({ id: 'z', number: 12, createdAt: 5 }),
      base({ id: 'y', number: 12, createdAt: 3 }),
      base({ id: 'w', number: 12, sede: 'trailer' }),
    ]);
    expect([e.get('y'), e.get('z'), e.get('w')]).toEqual(['12', '12B', '12']);
  });
});

describe('carta y migración', () => {
  it('33 productos; los 5 sin precio no se pueden vender', () => {
    expect(CARTA.length).toBe(33);
    expect(
      CARTA.filter((p) => !visibleEn(p))
        .map((p) => p.id)
        .sort(),
    ).toEqual(['gaseosa-cola', 'gaseosa-manzana', 'limonada-natural', 'porcion-papas', 'prenzado-seitan']);
  });
  it('pedido, producto, cierre y negocio de la v0.2 pasan completos', () => {
    const o = normalizar('orders', {
      id: 'o',
      number: 3,
      dayKey: 'd',
      createdAt: 9,
      status: 'entregado',
      channel: 'mostrador',
      items: [{ productId: 'sandwich-mixto', name: 'Sándwich mixto', price: 16500, qty: 1 }],
      total: 16500,
      subtotal: 16500,
      deliveryFee: 0,
      payStatus: 'pagado',
      payMethod: 'transferencia',
      payAccount: 'Nequi',
      paidAt: 10,
      log: [],
      _hlc: 'h',
    });
    expect(o).toMatchObject({
      sede: 'trailer',
      channel: 'llevar',
      payStatus: 'pagado',
      payments: [{ metodo: 'transferencia', cuenta: 'Nequi', monto: 16500, at: 10 }],
    });
    expect(o.items[0].productId).toBe('prenzado-mixto');
    expect(normalizar('orders', o)).toBe(o);
    const p = normalizar('products', {
      id: 'sandwich-mixto',
      name: 'Sándwich mixto',
      category: 'Sándwich',
      price: 17900,
      soldOut: true,
      emoji: 'x',
      active: true,
      _hlc: '99',
    });
    expect(p).toMatchObject({ id: 'prenzado-mixto', category: 'prenzados', price: 17900, porSede: { trailer: { agotado: 'siempre' } } });
    expect(
      normalizar('config', { id: 'business', name: 'P', whatsapp: '300', cashBase: 5, dailyGoal: 7, defaultDeliveryFee: 2 }).sedes[0],
    ).toMatchObject({ id: 'trailer', whatsapp: '300', base: 5, meta: 7, domicilio: 2 });
  });
});

describe('lector de WhatsApp', () => {
  const lee = (t: string) => leerWhatsApp(t, CARTA, 'tunal');
  it('mensaje de la calle', () => {
    const p = lee('buenas, me regala 2 sanduches mixtos y un perro especial sin cebolla, pago con nequi. cra 18 # 70-12 sur bonavista, soy ana');
    expect(p.items.map((i) => [i.productId, i.qty, i.note])).toEqual([
      ['prenzado-mixto', 2, undefined],
      ['hotdog-especial', 1, 'Sin cebolla'],
    ]);
    expect(p.payAccount).toBe('Nequi');
    expect(p.customer.name).toBe('Ana');
    expect(p.customer.address).toMatch(/cra 18 # 70-12/);
  });
  it('variantes', () => {
    expect(lee('un prenzado de pollo y una hamburguesa sencilla').items.map((i) => i.productId)).toEqual(['prenzado-pollo', 'hamburguesa-sencilla']);
    expect(lee('quiero 3 teriyaki y una mazorcada, pago con 100 mil').items.map((i) => [i.productId, i.qty])).toEqual([
      ['prenzado-pollo-teriyaki', 3],
      ['mazorcada', 1],
    ]);
    expect(lee('2 patacones mixtos y un chiripapa').items.map((i) => [i.productId, i.qty])).toEqual([
      ['patacon-mixto', 2],
      ['salchipapa-chiripapa-costeno', 1],
    ]);
    expect(lee('hola, a qué hora abren?').items).toEqual([]);
  });
});

it('mensaje de la página: exacto, con lo que quitó y lo que sumó', () => {
  const p = leerWhatsApp(
    'Hola, soy Ana Gómez. Quiero pedir:\n2 Prenzao Mixto\n1 Prenzao Pollo Teriyaki, sin salteado de cebolla con pimentón, sin salsa de ajo, con papas y gaseosa (bien tostado)\n1 Salchipapa De la Casa, con salsa de ajo\nDomicilio a Edificio Murano, torre 3 apto 402\nNota: timbre dañado\nSon $71.500 más el domicilio.',
    CARTA,
    'tunal',
  );
  expect(p.items.map((i) => [i.productId, i.qty, i.note])).toEqual([
    ['prenzado-mixto', 2, undefined],
    ['prenzado-pollo-teriyaki', 1, 'Sin salteado de cebolla con pimentón, sin salsa de ajo, bien tostado'],
    ['combo-papas-y-gaseosa', 1, undefined],
    ['salchipapa-de-la-casa', 1, undefined],
    ['adicional-salsa-de-ajo', 1, undefined],
  ]);
  expect(p.customer).toEqual({ name: 'Ana Gómez', address: 'Edificio Murano, torre 3 apto 402' });
  expect(p.note).toBe('timbre dañado');
});
it('enlace: avisa lo que ya no se puede vender en vez de tragárselo', () => {
  const carta = CARTA.map((p) => (p.id === 'mazorcada' ? { ...p, active: false } : p));
  const p = leerWhatsApp(
    `hola ${encodeLinkOrder({
      i: [
        ['prenzado-mixto', 2],
        ['mazorcada', 1],
        ['limonada-natural', 1],
      ],
      n: 'Ana',
    })}`,
    carta,
    'tunal',
  );
  expect(p.items.map((i) => [i.productId, i.qty])).toEqual([['prenzado-mixto', 2]]);
  expect(p.faltan).toEqual(['1 Mazorcada', '1 Limonada Natural']);
});

it('un pedido dañado no tumba nada', () => {
  expect(normalizar('orders', { id: 'x', status: 'preparando', total: 0 })).toMatchObject({ items: [], payments: [], log: [] });
});

it('formato', () => {
  expect(dinero(1234567)).toBe('$1.234.567');
  expect(dinero(-900)).toBe('−$900');
  expect(limpiar('Hola 😋 ñandú')).toBe('Hola ñandú');
  expect(diaDe(new Date(2026, 11, 28, 2).getTime(), 4)).toBe('2026-12-27');
});

describe('quién entra y qué puede', () => {
  const p = (x: Partial<Persona> = {}): Persona => ({ id: 'p', name: 'Ana', owner: false, tono: 0, active: true, createdAt: 1, ...x }) as Persona;
  it('quien ya veía la plata queda como dueño; los demás no ven el negocio', () => {
    expect(rolDe(p({ owner: true }))).toBe('dueno');
    expect(puestosDe(p({ owner: true }))).toContain('negocio');
    expect(puestosDe(p())).not.toContain('negocio');
    expect(puestosDe(p({ puestos: ['cocina'] }))).toEqual(['cocina']);
    expect([puedeAutorizar(p()), puedeAutorizar(p({ rol: 'encargado' }))]).toEqual([false, true]);
  });
  it('el PIN lleva sal: dos personas con el mismo PIN no se parecen', async () => {
    const [a, b] = await Promise.all([hashPin('2580'), hashPin('2580')]);
    expect(a).not.toBe(b);
    expect(await pinCorrecto('2580', p({ pinHash: a }))).toBe(true);
    expect(await pinCorrecto('2581', p({ pinHash: a }))).toBe(false);
  });
  it('el código de recuperación sirve en minúscula y sin guion', async () => {
    const c = codigoNuevo(),
      q = p({ recHash: await hashCodigo(c) });
    expect(await codigoCorrecto(c.toLowerCase().replace('-', ''), q)).toBe(true);
    expect(await codigoCorrecto('AAAA-AAAA', q)).toBe(false);
  });
});

describe('ingredientes', () => {
  it('separa por comas y por «y»; en la cocina se lee el nombre corto', () =>
    expect(ingredientesDe({ description: 'Jugoso pollo desmechado, piña en trozos, queso mozzarella y salsa de ajo.' }).map(corto)).toEqual([
      'Pollo desmechado',
      'Piña en trozos',
      'Queso mozzarella',
      'Salsa de ajo',
    ]));
  it('buscar no depende de tildes', () => expect(llano('Champiñón')).toBe('champinon'));
});

describe('domicilio por cercanía', () => {
  const s = { domicilio: 2000, gratisMin: 10, lat: 4.5806, lng: -74.13202 };
  it('cerca va sin costo, lejos se cobra, y muy lejos no se lleva', () => {
    expect(envio(s, { lugar: { lat: 4.5835, lng: -74.1335 } })).toMatchObject({ valor: 0, min: 7 });
    expect(envio(s, { lugar: { lat: 4.6, lng: -74.12 } }).valor).toBe(2000);
    expect(envio({ ...s, maxMin: 15 }, { lugar: { lat: 4.6, lng: -74.12 } }).lejos).toBe(true);
  });
  it('sin ubicación se le cree al cliente, y si la sede no cobra nunca se cobra', () => {
    expect([
      envio(s, { cerca: true }).valor,
      envio(s, {}).valor,
      envio({ ...s, domicilio: 0 }, {}).valor,
      envio({ ...s, gratisMin: 0 }, { cerca: true }).valor,
    ]).toEqual([0, 2000, 0, 2000]);
  });
  it('nunca cobra más de lo que puso la sede, venga lo que venga', () => {
    for (let i = 0; i < 5000; i++) {
      const r = envio(s, { lugar: { lat: (Math.random() - 0.5) * 200, lng: (Math.random() - 0.5) * 400 }, cerca: Math.random() > 0.5 });
      expect(r.valor === 0 || r.valor === 2000).toBe(true);
    }
    expect(envio(s, { lugar: { lat: 'x', lng: null } }).valor).toBe(2000);
  });
});
describe('se llaman prenzaos', () => {
  it('corrige los nombres guardados y no toca lo demás', () => {
    expect([prenzaos('Prenzado Mixto'), prenzaos('Los prenzados'), prenzaos('Pan prensado')]).toEqual([
      'Prenzao Mixto',
      'Los prenzaos',
      'Pan prensado',
    ]);
    expect(CARTA.some((p) => /prenzad/i.test(p.name))).toBe(false);
  });
});

describe('un equipo sin mando', () => {
  const a = {
    id: 'x',
    name: 'Prenzao Mixto',
    short: 'Mixto',
    category: 'prenzados',
    price: 17000,
    description: 'Queso',
    sort: 1,
    active: true,
    porSede: { tunal: { price: 18000, _h: '1' } },
    _hlc: '5',
  } as never;
  it('puede decir que algo se acabó', () => {
    const b = { ...(a as object), porSede: { tunal: { price: 18000, agotado: '2026-12-24', _h: '6' } }, _hlc: '6' } as never;
    expect(limitar('products', a, b)).toEqual({ r: b, corrige: false });
  });
  it('no cambia el precio, y lo que sí podía decir se conserva', () => {
    const b = { ...(a as object), price: 100, porSede: { tunal: { price: 100, agotado: '2026-12-24', _h: '6' } }, _hlc: '6' } as never;
    expect(limitar('products', a, b)).toEqual({
      r: { ...(a as object), porSede: { tunal: { price: 18000, agotado: '2026-12-24', _h: '6' } } },
      corrige: true,
    });
  });
  it('no se vuelve dueño', () => {
    const p1 = { id: 'p', name: 'Laura', rol: 'equipo', active: true, _hlc: '1' } as never,
      p2 = { id: 'p', name: 'Laura', rol: 'dueno', owner: true, pinHash: 'h', active: true, _hlc: '2' } as never;
    const x = limitar('people', p1, p2) as { r: { rol: string; owner?: boolean; pinHash?: string }; corrige: boolean };
    expect(x.corrige).toBe(true);
    expect(x.r.rol).toBe('equipo');
    expect(x.r.owner).toBeUndefined();
    expect(x.r.pinHash).toBe('h');
  });
});

describe('lo que propone la IA', () => {
  const mixto = ['Jugosa carne desmechada', 'Pollo desmechado', 'Queso mozzarella', 'Lechuga', 'Tomate', 'Salsa de ajo'];
  it('bota lo que no es verdad en la plancha', () => {
    for (const x of [
      'Pollo jugoso y lechuga fresca junto a tomate dorado.',
      'Pollo asado al carbón con mozzarella derretida.',
      'Tocineta ahumada y pollo jugoso.',
      'Lechuga derretida sobre carne jugosa.',
      'Carne a fuego lento y salsa de ajo cremosa.',
    ])
      expect(verdad(x, mixto, 'Prenzao Mixto'), x).toBe(false);
  });
  it('deja pasar lo que sí', () => {
    for (const x of [
      'Carne jugosa y pollo desmechado con mozzarella derretida.',
      'Mozzarella derretida, carne jugosa y salsa de ajo cremosa.',
      'Lechuga crujiente, tomate fresco y carne desmechada.',
    ])
      expect(verdad(x, mixto, 'Prenzao Mixto'), x).toBe(true);
  });
  it('y lo que propone la app sola también pasa, en los 28 platos', () => {
    for (const p of CARTA)
      for (const x of presentar(ingredientesDe(p), p.category)) expect(verdad(x, ingredientesDe(p), p.name), `${p.name}: ${x}`).toBe(true);
  });
});
