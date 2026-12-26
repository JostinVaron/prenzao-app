import { describe, expect, it } from 'vitest';
import { cruzar, entro, esNombre } from '../src/nucleo/plata';
const at = Date.now();
const p = (id: string, total: number, x: object = {}) =>
  ({
    id,
    total,
    status: 'preparando',
    payments: [],
    createdAt: at - 60000,
    pagaCon: { metodo: 'transferencia', cuenta: 'Llave Bre-B' },
    ...x,
  }) as never;
describe('leer el aviso del banco', () => {
  it('entiende lo que entra', () => {
    expect(entro('Recibiste plata. Laura Gómez te envió $24.500 a tu llave')).toBe(24500);
    expect(entro('¡Te llegó plata! $3,200 de JUAN')).toBe(3200);
    expect(entro('Bancolombia: Recibiste una transferencia por $17.000,00 de MARIA')).toBe(17000);
    expect(entro('Bancolombia le informa consignacion por $ 1.250.000')).toBe(1250000);
    expect(entro('Recibiste 50.000 pesos')).toBe(50000);
    expect(entro('Abono por $24.500 en tu cuenta. Compra segura con nosotros')).toBe(24500);
  });
  it('no confunde lo que sale ni la publicidad', () => {
    for (const t of [
      'Pagaste $24.500 en Éxito',
      'Enviaste $24.500 a Laura',
      'Compra aprobada por $24.500',
      'Retiro por $50.000',
      'Tu cuota de $80.000 vence mañana',
      'Pide hasta $5.000.000 ya',
      'Rechazamos la transferencia de $24.500, no recibiste',
      'Tu clave dinámica es 123456',
    ])
      expect(entro(t), t).toBeNull();
  });
});
describe('saber de cuál pedido es', () => {
  const a = { texto: 'Laura Gómez te envió $24.500', at };
  it('uno solo: ese', () => expect(cruzar(a, 24500, [p('1', 24500), p('2', 17000)])).toEqual({ id: '1' }));
  it('dos iguales: por el nombre', () =>
    expect(cruzar(a, 24500, [p('1', 24500, { customer: { name: 'Laura' } }), p('2', 24500, { customer: { name: 'Pedro' } })])).toEqual({ id: '1' }));
  it('dos iguales sin nombre: pregunta', () => expect(cruzar(a, 24500, [p('1', 24500), p('2', 24500)])).toEqual({ dudas: ['1', '2'] }));
  it('iba a pagar en efectivo: pregunta', () =>
    expect(cruzar(a, 24500, [p('1', 24500, { pagaCon: { metodo: 'efectivo' } })])).toEqual({ dudas: ['1'] }));
  it('ya pagado, cancelado, viejo o posterior: no', () =>
    expect(
      cruzar(a, 24500, [
        p('1', 24500, { payments: [{ monto: 24500 }] }),
        p('2', 24500, { status: 'cancelado' }),
        p('3', 24500, { createdAt: at - 9 * 3600000 }),
        p('4', 24500, { createdAt: at + 600000 }),
      ]),
    ).toEqual({ dudas: [] }));
});

describe('lo que alguien puede intentar', () => {
  it('pedir plata no es mandarla', () => {
    for (const t of [
      'Laura te envió una solicitud por $16.999',
      'Laura te envió un cobro de $16.999',
      'Te envió un pago pendiente por aprobar de $16.999',
    ])
      expect(entro(t)).toBeNull();
    expect(entro('Laura te envió $16.999')).toBe(16999);
  });
  it('una palabra del banco no es un nombre; los nombres de verdad sí', () => {
    for (const n of ['recibiste', 'enviaste', 'transferencia', 'llegaron', 'nequi', 'llave', 'por']) expect(esNombre(n)).toBe(false);
    for (const n of ['david', 'davinson', 'susana', 'horacio', 'constanza', 'consuelo', 'delia', 'porfirio', 'paola', 'laura', 'camila'])
      expect(esNombre(n)).toBe(true);
  });
});
