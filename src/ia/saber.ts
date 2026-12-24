// Lo que el ayudante sabe sin internet y sin IA: sale de los datos de este celular, así que es exacto.
import { AYUDA, LECCIONES } from '../ayuda/textos';
import { agotadoEn, ingredientesDe, precioEn } from '../nucleo/carta';
import { cuentaCaja, masVendidos } from '../nucleo/cuentas';
import { historia, puedeAutorizar } from '../nucleo/datos';
import { dinero, hora, moverDia, plural, primerNombre } from '../nucleo/formato';
import { cantidad, decir } from '../nucleo/inventario';
import { alergenos, bajar, distancia, texto } from '../nucleo/redaccion';
import { llano } from '../nucleo/texto';
import type { Gasto, Negocio, Pedido, Persona, Producto, Sede, Turno } from '../nucleo/tipos';
import type { Inventario } from '../nucleo/usoInv';
import type { Destino } from '../ui/nav';

export interface Saber {
  tema?: string;
  yo?: Persona;
  sede: Sede;
  negocio: Negocio;
  dia: string;
  carta: Producto[];
  os: Pedido[];
  gastos: Gasto[];
  turno?: Turno;
  enTurno: { p: Persona; desde: number }[];
  inv: Inventario;
  faltan: Falta[];
}
export interface Falta {
  t: string;
  d?: string;
  b?: string;
  va?: Destino;
  peso: number;
}
export interface Respuesta {
  t: string;
  filas?: [string, string][];
  va?: { t: string; d: Destino }[];
  ia?: boolean;
}

const hay = (q: string, ...p: string[]) => p.some((x) => new RegExp(`(^|\\s)${x}`).test(q));
const VACIAS = new Set(
  'el la los las un una de del en y o a al que qué se me lo le por para con sin es son hay como cómo cuanto cuánto cual cuál mi tu su esta está este ese hoy yo si no ya mas más puedo hago hacer donde dónde cuando cuándo'
    .split(' ')
    .map(llano),
);
const palabras = (t: string) =>
  llano(t)
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .split(/\s+/)
    .filter((x) => x.length > 2 && !VACIAS.has(x));
const parece = (a: string, b: string) =>
  a === b || (a.length > 4 && b.length > 4 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1)) || distancia(a, b, 1) <= 1));

/** El plato o insumo del que hablan. Gana el que más palabras comparte; con empate, el nombre más corto. */
function cual<T>(q: string, l: T[], n: (x: T) => string, comunes: string[] = []): T | undefined {
  const w = palabras(q);
  let m: T | undefined,
    k = 0,
    largo = 99;
  for (const x of l) {
    const z = palabras(n(x)).filter((y) => !comunes.includes(y) || w.length === 1),
      c = z.filter((y) => w.some((v) => parece(v, y))).length;
    if (c && c / z.length > 0.45 && (c > k || (c === k && z.length < largo))) {
      m = x;
      k = c;
      largo = z.length;
    }
  }
  return m;
}
const vivos = (os: Pedido[]) => os.filter((o) => !o.deleted && o.status !== 'cancelado' && o.status !== 'nuevo');
const suma = (os: Pedido[]) => os.reduce((a, o) => a + o.total, 0);

export async function responder(pregunta: string, s: Saber): Promise<Respuesta | null> {
  const q = llano(pregunta)
      .replace(/[¿?¡!.,]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    plata = puedeAutorizar(s.yo);
  const plato = cual(
      q,
      s.carta.filter((p) => p.active),
      (p) => p.name,
      ['prenzao', 'prenzaos', 'hamburguesa', 'pan'],
    ),
    insumo = cual(q, s.inv.l, (e) => e.i.nombre);
  // si preguntan justo lo que ya está escrito en la ayuda, esa es la respuesta
  const ayuda = buscarAyuda(pregunta, s.tema);
  if (ayuda[0]?.n >= 0.99 && palabras(pregunta).length > 1) return { t: ayuda[0].r };
  if (hay(q, 'que falta', 'que hago', 'que sigue', 'pendiente', 'por hacer', 'todo bien', 'como vamos con todo', 'que me falta'))
    return s.faltan.length
      ? {
          t: s.faltan.length === 1 ? 'Hay una cosa por resolver.' : `Hay ${s.faltan.length} cosas por resolver. Empieza por la primera.`,
          filas: s.faltan.slice(0, 6).map((f) => [f.t, f.d ?? '']),
          va: s.faltan
            .filter((f) => f.va)
            .slice(0, 3)
            .map((f) => ({ t: f.b ?? 'Ir', d: f.va! })),
        }
      : { t: 'Todo está al día. No hay pedidos atrasados ni nada por revisar.' };

  if (hay(q, 'caja', 'efectivo', 'cuadr', 'base') && !hay(q, 'abro', 'abrir', 'cierro', 'cerrar', 'como')) {
    if (!s.turno) return { t: `La caja de ${s.sede.nombre} está sin abrir.`, va: [{ t: 'Ir a la caja', d: { p: 'caja' } }] };
    const c = cuentaCaja(s.turno, s.os, s.gastos);
    return {
      t: `En la caja de ${s.sede.nombre} debe haber ${dinero(c.esperado)}.`,
      filas: [
        ['Con lo que abrió', dinero(c.base)],
        ['Ventas en efectivo', dinero(c.ventas)],
        ['Gastos', dinero(-c.gastos)],
        ['Por transferencia, aparte', dinero(c.transferencias)],
      ],
    };
  }
  // un consejo o un porqué no sale de una cuenta: eso lo piensa la IA
  if (
    hay(
      q,
      'por que',
      'porque',
      'explic',
      'consej',
      'idea',
      'suger',
      'sugier',
      'recomiend',
      'mejorar',
      'aument',
      'subir',
      'como vend',
      'como hacer para',
      'redact',
      'escrib',
    )
  )
    return null;

  if (hay(q, 'vend', 'venta', 'ventas', 'cuanto llev', 'cuanta plata', 'mas pedido', 'gana')) {
    if (hay(q, 'mas vendid', 'mas pedido', 'que se vende', 'mejor plato', 'mas se vende', 'mas venden') || /menos (vend|se vende|pedid)/.test(q)) {
      const l = masVendidos(await historia('orders', moverDia(s.dia, -14), s.dia));
      if (!l.length) return { t: 'Todavía no hay ventas para comparar.' };
      const men = /menos/.test(q),
        x = men ? [...l].reverse() : l;
      return { t: `${men ? 'Lo que menos' : 'Lo que más'} se ha vendido en 14 días:`, filas: x.slice(0, 5).map((y) => [y.nombre, String(y.n)]) };
    }
    if (!plata) return { t: 'Las ventas las ven los dueños y encargados. Pregúntale a quien esté a cargo.' };
    const [d, h, n] = hay(q, 'ayer')
      ? [moverDia(s.dia, -1), moverDia(s.dia, -1), 'Ayer']
      : hay(q, 'semana', 'siete dias', '7 dias')
        ? [moverDia(s.dia, -6), s.dia, 'En los últimos 7 días']
        : hay(q, 'mes', '30 dias')
          ? [moverDia(s.dia, -29), s.dia, 'En los últimos 30 días']
          : [s.dia, s.dia, 'Hoy'];
    const l = vivos(await historia('orders', d, h)),
      filas = s.negocio.sedes.map((x) => [x.nombre, dinero(suma(l.filter((o) => o.sede === x.id)))] as [string, string]);
    let mas = '';
    if (n === 'Hoy') {
      const a = vivos(await historia('orders', moverDia(s.dia, -7), moverDia(s.dia, -7))),
        ya = new Date(),
        antes = a.filter((o) => {
          const f = new Date(o.createdAt);
          return f.getHours() * 60 + f.getMinutes() <= ya.getHours() * 60 + ya.getMinutes();
        });
      if (antes.length > 4) mas = ` Hace una semana, a esta hora, iban ${dinero(suma(antes))}.`;
    }
    return {
      t: `${n} ${n === 'Hoy' ? 'van' : 'se vendieron'} ${dinero(suma(l))} en ${plural(l.length, 'pedido', 'pedidos')}.${mas}`,
      filas,
      va: [{ t: 'Ver ventas', d: { p: 'negocio', v: 'ventas' } }],
    };
  }
  if (hay(q, 'quien esta', 'quien trabaja', 'en turno', 'quienes'))
    return {
      t: s.enTurno.length
        ? `En turno: ${texto(s.enTurno.map((x) => `${primerNombre(x.p.name)} desde las ${hora(x.desde)}`))}.`
        : 'Nadie ha empezado turno.',
    };

  const no = q.match(/\b(?:sin|no (?:come|lleve|tenga|lleva|tiene)|alergic[oa] a(?:l| la)?)\s+(?:el |la )?([a-zñ]+)/);
  if (no && hay(q, 'que ', 'cual', 'plato', 'client', 'ofre')) {
    const k = no[1],
      CARNES = /carne|pollo|pechuga|cerdo|jamon|chorizo|tocineta|salchicha|pernil|mortadela|salami|res\b/,
      r = /^carnes?$/.test(k)
        ? CARNES
        : k === 'cerdo'
          ? /cerdo|jamon|chorizo|tocineta|salchicha|pernil|mortadela|salami/
          : new RegExp(k.replace(/s$/, ''));
    const l = s.carta.filter(
      (p) =>
        p.active &&
        precioEn(p, s.sede.id) > 0 &&
        !['bebidas', 'combos-y-adicionales'].includes(p.category) &&
        !p.porConfirmar &&
        !r.test(llano(ingredientesDe(p).join(' '))) &&
        !(k === 'gluten'),
    );
    return {
      t:
        k === 'gluten'
          ? 'No podemos asegurar platos sin gluten: el pan y la plancha son compartidos. Díselo así al cliente.'
          : l.length
            ? `Según las recetas confirmadas, sin ${k}: ${texto(l.map((p) => p.name))}. Si es por alergia, confírmalo con quien cocina.`
            : `No hay platos confirmados sin ${k}. Se le puede quitar a uno que lo lleve, si no es por alergia.`,
    };
  }
  // el inventario: primero lo que preguntan por nombre
  if (
    hay(q, 'acab', 'queda', 'quedan', 'inventario', 'insumo', 'comprar', 'pedir', 'proveedor', 'alcanza', 'cuanto hay', 'cuanta hay', 'hay ') ||
    (insumo && !plato)
  ) {
    if (!s.inv.l.length) {
      if (hay(q, 'acab', 'inventario', 'insumo', 'comprar', 'queda'))
        return {
          t: 'El inventario todavía no está armado. Un dueño lo prepara en Negocio, Inventario.',
          va: [{ t: 'Armarlo', d: { p: 'negocio', v: 'inventario' } }],
        };
    } else if (insumo) {
      const { i, p } = insumo;
      return {
        t: p.hay == null ? `${i.nombre}: falta el primer conteo.` : `Hay ${cantidad(p.hay, i.unidad)} de ${bajar(i.nombre)}. ${decir(i, p)}.`,
        filas: p.pide
          ? [['Conviene pedir', p.paquetes && i.paquete ? `${p.paquetes} ${i.paquete.nombre.toLowerCase()}` : cantidad(p.pide, i.unidad)]]
          : undefined,
        va: [{ t: 'Ver inventario', d: { p: 'negocio', v: 'inventario' } }],
      };
    } else if (!plato) {
      const l = s.inv.l.filter((e) => ['nada', 'hoy', 'pedir'].includes(e.p.nivel));
      return l.length
        ? {
            t: 'Esto es lo que hay que mirar:',
            filas: l.slice(0, 7).map((e) => [e.i.nombre, decir(e.i, e.p)]),
            va: [{ t: 'Ver inventario', d: { p: 'negocio', v: 'inventario' } }],
          }
        : { t: 'Nada se está acabando.' };
    }
  }
  if (plato) {
    const ing = ingredientesDe(plato),
      pr = precioEn(plato, s.sede.id),
      nom = plato.name,
      va = [{ t: `Ver ${plato.short}`, d: { p: 'negocio' as const, v: 'cat', id: plato.category } }];
    if (hay(q, 'alergi', 'alerge', 'gluten', 'leche', 'lactosa', 'huevo', 'soya', 'mani', 'celiac', 'intoler')) {
      const a = plato.alerg ?? alergenos(ing, plato.category);
      return {
        t: `${nom} ${a.length ? `contiene ${texto(a).toLowerCase()}` : 'no tiene alérgenos anotados'}${plato.alerg ? '' : ', según sus ingredientes, pero nadie lo ha confirmado'}. Antes de decirle que sí a un cliente, confírmalo con quien cocina: la plancha es compartida.`,
      };
    }
    if (hay(q, 'cuesta', 'vale', 'precio', 'valor'))
      return {
        t: pr
          ? `${nom} vale ${dinero(pr)} en ${s.sede.nombre}.${agotadoEn(plato, s.sede.id, s.dia) ? ' Hoy está marcado como acabado.' : ''}`
          : `${nom} no tiene precio en ${s.sede.nombre}, por eso no sale a la venta.`,
        va: pr ? undefined : va,
      };
    if (hay(q, 'como se hace', 'preparo', 'preparar', 'receta', 'como hago'))
      return {
        t: plato.receta ? plato.receta : `Nadie ha escrito cómo se hace ${nom}. Lleva ${texto(ing.map(bajar)).toLowerCase()}.`,
        va: plato.receta ? undefined : va,
      };
    if (hay(q, 'lleva', 'ingrediente', 'tiene', 'trae', 'que es'))
      return {
        t: `${nom} lleva ${texto(ing.map(bajar)).replace(/^./, (c) => c.toLowerCase())}.${plato.porConfirmar ? ' Ojo: el dueño todavía no ha confirmado estos ingredientes.' : ''}`,
      };
    if (hay(q, 'alcanza', 'cuantos', 'cuantas', 'queda')) {
      const n = s.inv.platos(plato);
      if (n != null) return { t: `Con lo que hay salen ${n} más de ${nom}.` };
    }
  }
  if (hay(q, 'horario', 'abrimos', 'cerramos', 'hora') && !hay(q, 'puerta'))
    if (!hay(q, 'caja', 'turno'))
      return { t: s.negocio.sedes.map((x) => `${x.nombre} abre a las ${h12(x.abre)} y cierra a las ${h12(x.cierra)}`).join('. ') + '.' };
  if (hay(q, 'cocina', 'demora', 'tarda', 'atrasad')) {
    const t = s.os
      .filter((o) => o.dayKey === s.dia && o.sede === s.sede.id)
      .map((o) => {
        const a = o.entro ?? o.createdAt,
          b = o.log.find((x) => x.status === 'listo')?.at;
        return b ? (b - a) / 60000 : 0;
      })
      .filter((x) => x > 0 && x < 120)
      .sort((a, b) => a - b);
    if (t.length > 2 && !hay(q, 'como'))
      return { t: `Hoy la mitad de los pedidos sale en ${Math.round(t[t.length >> 1])} minutos o menos. La meta es ${s.negocio.prepTargetMin}.` };
  }

  const a = ayuda[0];
  if (a && a.n >= 0.6) return { t: a.r };
  return null;
}
const h12 = (x = '') => {
  const [h, m] = x.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};

/** Lo que ya está escrito en la ayuda, ordenado por parecido. */
export function buscarAyuda(t: string, tema?: string): { p: string; r: string; n: number }[] {
  const w = palabras(t);
  if (!w.length) return [];
  const l = Object.entries(AYUDA).flatMap(([k, a]) => a.l.map(([p, r]) => ({ p: `${a.titulo}: ${p}`, r, mia: k === tema ? 0.02 : 0 })));
  for (const x of Object.values(LECCIONES))
    l.push({ mia: 0, p: `Lección ${x.nombre}`, r: x.pasos.map((y) => [y.t, y.d].filter(Boolean).join('. ')).join('. ') });
  return l
    .map((x) => {
      const a = palabras(x.p),
        b = palabras(x.r);
      return { ...x, n: w.reduce((s, y) => s + (a.some((z) => parece(y, z)) ? 1 : b.some((z) => parece(y, z)) ? 0.45 : 0), 0) / w.length + x.mia };
    })
    .filter((x) => x.n > 0.1)
    .sort((a, b) => b.n - a.n);
}
/** El resumen que ve la IA. Sin nombres de clientes, celulares ni direcciones. */
export function resumen(s: Saber): string {
  const hoy = vivos(s.os.filter((o) => o.dayKey === s.dia)),
    mia = hoy.filter((o) => o.sede === s.sede.id),
    l: string[] = [
      `Sede: ${s.sede.nombre}. Fecha: ${s.dia}. Hora: ${hora(Date.now())}. Quien pregunta es ${{ dueno: 'dueño', encargado: 'encargado', equipo: 'del equipo' }[s.yo?.rol ?? (s.yo?.owner ? 'dueno' : 'equipo')]}.`,
      ...s.negocio.sedes.map((x) => `${x.nombre}: abre ${x.abre}, cierra ${x.cierra}, ${x.direccion ?? ''}.`),
      `Pedidos hoy en esta sede: ${mia.length}. En cocina: ${mia.filter((o) => o.status === 'preparando').length}. Listos: ${mia.filter((o) => o.status === 'listo').length}. En camino: ${mia.filter((o) => o.status === 'enviado').length}.`,
    ];
  if (puedeAutorizar(s.yo)) l.push(`Ventas de hoy: ${dinero(suma(hoy))}.`);
  l.push(`Por resolver: ${s.faltan.map((f) => `${f.t}${f.d ? ` (${f.d})` : ''}`).join('; ') || 'nada'}.`);
  if (s.inv.l.length)
    l.push(
      `Inventario: ${s.inv.l.map((e) => `${e.i.nombre} ${e.p.hay == null ? 'sin contar' : cantidad(e.p.hay, e.i.unidad)}, ${decir(e.i, e.p)}`).join('; ')}.`,
    );
  l.push(
    'Carta:',
    ...s.carta
      .filter((p) => p.active)
      .map(
        (p) =>
          `${p.name}: ${precioEn(p, s.sede.id) ? dinero(precioEn(p, s.sede.id)) : 'sin precio'}. ${p.porConfirmar ? 'Ingredientes sin confirmar.' : ingredientesDe(p).join(', ')}`,
      ),
  );
  return l.join('\n').slice(0, 5900);
}
