// Lo que se entiende sin IA: un cambio, una cuenta, un pedido dictado, un total. Sale al instante, sin internet y sin gastar el cupo del día.
// «seguro» son frases que no tienen otra lectura; lo demás solo se usa cuando la IA no está.
import { historia, mem } from '../nucleo/datos';
import { precioEn } from '../nucleo/carta';
import { dinero, moverDia } from '../nucleo/formato';
import { leerWhatsApp } from '../nucleo/lector';
import { llano } from '../nucleo/texto';
import { numero } from './calculo';
import type { Dicho } from './charla';
import { fechasHumanas, type Args } from './fechas';
import { buscarAyuda, cual, type Saber } from './saber';
import { esDueno, usar, type Hecho } from './usar';
import type { Velo } from './velo';

const PLATA = String.raw`\$?\s?(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*(mil(?:lon(?:es)?)?|k|lucas|barras)?`;
export function plata(t: string): number | undefined {
  const m = llano(t).match(new RegExp(PLATA));
  if (!m) return;
  const n = numero(m[1]),
    u = m[2] ?? '';
  return u.startsWith('millon') ? n * 1e6 : u ? n * 1e3 : n;
}
const PER: [RegExp, string][] = [
  [/\bantier\b|\bayer\b/, 'ayer'],
  [/semana pasada|la otra semana/, 'semana_pasada'],
  [/(esta|la) semana|en la semana/, 'esta_semana'],
  [/mes pasado/, 'mes_pasado'],
  [/(este|el|del|al) mes|mensual/, 'este_mes'],
  [/7 dias|siete dias|ultimos dias/, 'ultimos_7'],
  [/30 dias|treinta dias/, 'ultimos_30'],
  [/\bhoy\b|llevamos|llevo|vamos/, 'hoy'],
];
const DIAS = /\b(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?\b/;
const periodoDe = (k: string, si: string) => PER.find(([r]) => r.test(k))?.[1] ?? k.match(DIAS)?.[1] ?? si;

interface Orden {
  n: string;
  a: Args;
  t?: (h: Hecho) => string;
  seguro?: boolean;
}
export function entender(q: string, s: Saber): Orden | null {
  const k = llano(q)
      .replace(/[¿?¡!]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    corta = k.length < 110,
    piensa = /por que|consej|idea|conviene|deberia|que tal si|explica|redact|escribe|estrategia|promo/.test(k);
  if (!corta || piensa) return null;
  let m = k.match(
    /^(?:oye |parce |ya |uy )?(?:se (?:nos )?acab(?:o|aron|a)|no (?:hay|queda|tenemos) mas|no (?:hay|queda)) (?:el |la |los |las |mas )*(.+)$/,
  );
  if (
    m &&
    !/internet|luz|agua|gas|plata|efectivo|cambio|sencillo|ventas|pedidos|^(un |una |algun )?(ingrediente|plato|producto|algo|insumo)s?$/.test(m[1])
  )
    return { n: 'proponer', a: { accion: 'se_acabo', que: m[1] }, seguro: true, t: () => 'Toca el botón y dejan de venderse por hoy.' };
  m = k.match(/^(?:ya (?:hay|llego|llegaron|tenemos|volvio)) (?:el |la |los |las |mas )*(.+)$/);
  if (m && !/pedido|cliente|domicili/.test(m[1]))
    return { n: 'proponer', a: { accion: 'ya_hay', que: m[1] }, seguro: true, t: () => 'Toca el botón y vuelven a la carta.' };
  if (/^(?:anota|apunta|registra|pon|agrega)\w* .*\bgast|^gast(?:e|amos) /.test(k)) {
    const v = plata(k),
      en = k.match(/\ben (?!efectivo|la caja)(?:el |la |los |las |un |una )?([a-zñ ]+?)(?: de | por |$)/)?.[1];
    if (v)
      return {
        n: 'proponer',
        a: { accion: 'anotar_gasto', valor: v, que: en ?? '' },
        seguro: true,
        t: () => 'Revisa y toca el botón para anotarlo.',
      };
  }
  m = k.match(
    /^(?:sube|subele|baja|bajale|cambia|cambiale|pon|ponle|deja)(?:le)? (?:el precio )?(?:a |al |del |de |el |la )*(.+?) (?:a|en|por) \$?(.+)$/,
  );
  if (m && plata(m[2]) && /precio|^(?:sube|baja|cambia|pon|deja)/.test(k) && !/minut/.test(k))
    return {
      n: 'proponer',
      a: { accion: 'cambiar_precio', que: m[1].replace(/^(precio|valor) (de|del|a|al) /, ''), valor: plata(m[2]) },
      seguro: true,
      t: () => 'Revisa el precio y toca el botón.',
    };
  if (/^(pausa|para|cierra|apaga)\w* (la pagina|los pedidos de la pagina|prenzao\.?com)/.test(k))
    return { n: 'proponer', a: { accion: 'pausar_pagina' }, seguro: true, t: () => 'Toca el botón para pausarla.' };
  if (/^(abre|activa|prende|vuelve a abrir)\w* (la pagina|los pedidos de la pagina|prenzao\.?com)/.test(k))
    return { n: 'proponer', a: { accion: 'abrir_pagina' }, seguro: true, t: () => 'Toca el botón para abrirla.' };

  const it = leerWhatsApp(q, mem.products.todos(), s.sede.id),
    hay = it.items.length > 0,
    con = k.match(/(?:pag(?:a|an|o|aron)|me da(?:n)?|billete de|con un(?:o)? de)(?: con)? (.+)$/),
    pct = k.match(/(\d+(?:,\d+)?) ?(?:%|por ?ciento)/),
    entre = k.match(/entre (\d+|dos|tres|cuatro|cinco|seis)\b/),
    NUM: Record<string, number> = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
  if (
    hay &&
    /^(me pid|pid(?:en|ieron|io)|arma|toma|hazme|anota|pedido)|para llevar|a domicilio|para comer aqui/.test(k) &&
    !/cuanto|pag(?:a|an) con|lleva\b/.test(k.replace(/para llevar/g, ''))
  )
    return {
      n: 'preparar_pedido',
      a: { pedido: q, canal: /domicilio/.test(k) ? 'domicilio' : /llevar/.test(k) ? 'llevar' : 'aqui' },
      seguro: true,
      t: () => 'Revísalo y pásalo a la caja.',
    };
  if (
    hay &&
    !/vend|lleva\b|tiene|pedid|receta|alerg|quit|gana|libre|cuest\w+ hacer/.test(k) &&
    (con || pct || entre || /cuanto (es|son|vale|valen|cuesta|cuestan|seria|suma)|^\d|^(un|una|dos|tres|cuatro|cinco) /.test(k))
  )
    return {
      n: 'cuenta',
      a: {
        productos: q,
        paga_con: con ? plata(con[1]) : undefined,
        descuento_porcentaje: pct ? numero(pct[1]) : undefined,
        entre: entre ? (NUM[entre[1]] ?? Number(entre[1])) : undefined,
      },
      seguro: true,
      t: (h) => (h.ver?.k === 'cuenta' ? `Son ${h.ver.total[1]}.` : h.d),
    };
  if (/^(quien|quienes) (esta|estan|hay|trabaja)|cuantas horas (lleva|llevo|hemos)/.test(k))
    return { n: 'equipo', a: { periodo: periodoDe(k, 'hoy') }, seguro: true };
  if ((m = k.match(/pedido (?:numero |#)?#?(w?\d+[a-z]?)\b|^#(w?\d+[a-z]?)$/))) return { n: 'pedidos', a: { numero: m[1] ?? m[2] } };
  if ((m = k.match(/(?:pedido|domicilio) de (?:la |el |don |dona )?([a-zñ]{3,})/)) && !/pagina|hoy|ayer|whatsapp/.test(m[1]))
    return { n: 'pedidos', a: { cliente: m[1] } };
  if (/(voy|vamos|espero|esperamos|puedo|van) a? ?(?:a )?vender|pronostic|cuanto se va a vender/.test(k))
    return {
      n: 'pronostico',
      a: { dia: k.match(DIAS)?.[1] ?? (/manana/.test(k) ? 'manana' : 'hoy') },
      t: (h) => h.d.replace(/^ESTIMADO/, 'Estimado').replace(/ Di que es un estimado\.$/, ''),
    };
  if (/gastad|gastos|gastamos|hemos gastado/.test(k)) return { n: 'gastos', a: { periodo: periodoDe(k, 'este_mes') } };
  if (
    /vend|ventas|cuanto (llevamos|hicimos|hemos hecho)|factur|entro|entraron|cuantos pedidos|hora pico|horas pico|a que horas? .*(mas|mucho)|dia .*(fuerte|flojo)|mejor dia|mas pedid|como vamos/.test(
      k,
    )
  ) {
    const por = /a que horas?|horas? pico/.test(k)
      ? 'hora'
      : /que dia|dia .*(mas|menos)|mejor dia/.test(k)
        ? 'dia_semana'
        : /plato|producto|que (es lo que )?(mas|menos) se vende|mas vendid|menos vendid|lo (que )?(mas|menos)/.test(k)
          ? 'plato'
          : /pagina|whatsapp/.test(k)
            ? 'origen'
            : /nequi|efectivo|transferencia|medios? de pago/.test(k)
              ? 'pago'
              : /domicilio|para llevar|comer aqui/.test(k)
                ? 'canal'
                : /sede|express|tunal|trailer/.test(k)
                  ? 'sede'
                  : '';
    return {
      n: 'ventas',
      // un total solo no hay que pensarlo; por hora, por plato o comparado, sí
      seguro: !por && /^(cuanto|cuantos|como vamos|ventas|total)/.test(k) && !/mas que|menos que|contra|compar|por que|deber|falta|gan/.test(k),
      a: {
        periodo: periodoDe(k, por ? 'ultimos_30' : 'hoy'),
        por,
        comparar: /mas que|menos que|contra|compar|que (el|la) (pasad|anterior)|crec|subi|baj/.test(k),
        menos: /menos (se )?vend|menos pedid/.test(k),
        orden: /plata|dinero|pesos/.test(k) ? 'plata' : undefined,
      },
      t: (h) => h.h ?? h.d.split('\n').slice(0, 2).join(' '),
    };
  }
  if ((m = k.match(/\bsin ([a-zñ]+)/)) && /que |cual|plato|client|ofre|hay/.test(k))
    return { n: 'carta', a: { sin: m[1], hasta: /menos de|maximo|hasta/.test(k) ? plata(k.split(/menos de|maximo|hasta/)[1] ?? '') : undefined } };
  if ((m = k.match(/(?:que|cual\w*) .*(?:llevan?|con|tienen?) ([a-zñ]{4,})$/)) && !hay) return { n: 'carta', a: { con: m[1] } };
  return null;
}
/** «Si subo el mexicano a 18.500 y vendo lo mismo, ¿cuánto más entra?». Cambia el precio en el papel, no en la carta. */
async function siCambia(q: string, s: Saber): Promise<Dicho | null> {
  const m = llano(q).match(
    /\bsi (?:le )?(?:subo|subimos|sube|bajo|bajamos|pongo|ponemos|dejo|dejamos|vendo|vendemos|cobro|cobramos) (.+?) (?:a|en) (\$?\s?\d.*)$/,
  );
  if (!m || !/cuant|entra|gan|vend/.test(m[2]) || /conviene|deberia|que tal|recomiend/.test(m[2])) return null; // un consejo sí lo piensa la IA
  const nuevo = plata(m[2]),
    p = cual(m[1], s.carta, (x) => x.name, ['prenzao', 'hamburguesa']);
  if (!nuevo || nuevo < 1000 || !p) return null;
  if (!esDueno(s)) return { t: 'Las ventas solo las ven los dueños.', ver: [] };
  const l = await historia('orders', moverDia(s.dia, -30), moverDia(s.dia, -1));
  let n = 0,
    dif = 0;
  for (const o of l)
    if (!o.deleted && o.status !== 'cancelado' && o.status !== 'nuevo')
      for (const x of o.items)
        if (x.productId === p.id) {
          n += x.qty;
          dif += (nuevo - precioEn(p, o.sede)) * x.qty;
        }
  if (!n) return { t: `En los últimos 30 días no se vendió ${p.name}, así que no hay con qué calcularlo.`, ver: [] };
  return {
    t: `${dif >= 0 ? 'Entrarían' : 'Dejarían de entrar'} unos ${dinero(Math.abs(dif))} ${dif >= 0 ? 'más ' : ''}al mes. En los últimos 30 días se vendieron ${n} de ${p.name}, que hoy vale ${dinero(precioEn(p, s.sede.id))}; la cuenta es con ${dinero(nuevo)} y vendiendo lo mismo. Es un estimado: con otro precio puede cambiar cuánto se vende.`,
    ver: [],
  };
}
const PORQUE = /[,.;]?\s*(?:y |e )?¿?por ?qu[eé](?=[\s,.?!]|$).*$/i;
export async function sinPensar(q: string, s: Saber, v: Velo, soloSeguro: boolean): Promise<Dicho | null> {
  const si = await siCambia(q, s);
  if (si) return si;
  // la IA no está: se contesta el dato y se dice que el porqué queda faltando
  const medio = !soloSeguro && PORQUE.test(q) && q.replace(PORQUE, '').trim().length > 8;
  const o = entender(medio ? q.replace(PORQUE, '') : q, s);
  if (!o) return null;
  if (!esDueno(s) && ['ventas', 'gastos', 'pronostico'].includes(o.n)) return { t: 'Las ventas solo las ven los dueños.', ver: [] }; // no hay nada que pensar
  if (soloSeguro && !o.seguro) return null;
  const h = await usar(o.n, o.a, s, v);
  if (o.seguro && !h.ver && !['equipo', 'ventas'].includes(o.n)) {
    if (soloSeguro) return null; // no salió como se esperaba: que lo piense la IA
  }
  const t = o.t && (h.ver || !['proponer', 'preparar_pedido'].includes(o.n)) ? o.t(h) : h.d.replace(/^1 pedido\.\n/, '');
  return {
    t: `${fechasHumanas(v.destapar(t))}${medio ? ' El porqué necesito pensarlo con internet, y ahora no contesta.' : ''}`,
    ver: h.ver ? [h.ver] : [],
  };
}
/** Lo que dice el manual, cuando de verdad se parece a lo que preguntaron. */
export function delManual(q: string): Dicho | null {
  if (!/como|donde|que hago|que pasa|puedo|para que|no (me )?(deja|sale|suena|abre|funciona|aparece)|perdi|olvid/.test(llano(q))) return null;
  const l = buscarAyuda(q);
  return l[0]?.n >= 0.55 ? { t: l[0].r, ver: [] } : null;
}
