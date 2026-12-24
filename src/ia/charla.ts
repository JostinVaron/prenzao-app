// La conversación. La IA pide datos, este celular los consulta y se los da, y ella explica. Antes de mostrar una cifra se revisa de dónde salió.
import { agotadoEn, precioEn, visibleEn } from '../nucleo/carta';
import { sinPagar } from '../nucleo/cuentas';
import { historia, puestosDe, rolDe } from '../nucleo/datos';
import { dinero, hora, moverDia, plural } from '../nucleo/formato';
import { horasDe } from './horario';
import { cifra, sinRespaldo, soloCuenta } from './calculo';
import { emergencia } from './emergencia';
import { pensar, type Turno } from './pedir';
import { semana } from './fechas';
import type { Saber } from './saber';
import { cuenta, etiquetar, contar, esDueno, plan, planDe, usar, type Tarjeta } from './usar';
import type { Velo } from './velo';

export interface Dicho {
  t: string;
  ver: Tarjeta[];
  ojo?: string;
  ia?: boolean;
}
const MIRO: Record<string, string> = {
  pedidos: 'Mirando los pedidos',
  orden_cocina: 'Ordenando la cocina',
  ventas: 'Sumando las ventas',
  pronostico: 'Comparando con otras semanas',
  gastos: 'Sumando los gastos',
  caja: 'Revisando la caja',
  cuenta: 'Haciendo la cuenta',
  calcular: 'Haciendo la cuenta',
  carta: 'Buscando en la carta',
  inventario: 'Revisando el inventario',
  equipo: 'Mirando los turnos',
  ayuda_app: 'Buscando cómo se hace',
  preparar_pedido: 'Armando el pedido',
  proponer: 'Preparando el cambio',
};

/** La foto del negocio en este instante. Es corta: lo demás lo pide si lo necesita. */
export async function ahora(s: Saber, v: Velo): Promise<string> {
  const et = etiquetar(s.os),
    rol = rolDe(s.yo),
    mios = s.os.filter((o) => o.sede === s.sede.id && !o.deleted),
    abiertos = mios.filter((o) => ['nuevo', 'preparando', 'listo', 'enviado'].includes(o.status)).sort((a, b) => a.createdAt - b.createdAt),
    hoy = mios.filter((o) => o.dayKey === s.dia && !['cancelado', 'nuevo'].includes(o.status)),
    p = planDe(s),
    vis = s.carta.filter((x) => visibleEn(x, s.sede.id)),
    ag = vis.filter((x) => agotadoEn(x, s.sede.id, s.dia));
  const l = [
    `${semana(s.dia)} ${s.dia}, ${hora(Date.now())}. Sede ${s.sede.nombre}. ${horasDe(s.sede)} ${s.negocio.sedes
      .filter((x) => x.id !== s.sede.id)
      .map((x) => `Otra sede: ${x.nombre}. ${horasDe(x)}`)
      .join(' ')}`,
    `CALENDARIO: ${Array.from({ length: 15 }, (_, i) => moverDia(s.dia, -i))
      .map((d, i) => `${semana(d).slice(0, 3)} ${d.slice(5)}${i ? '' : ' es hoy'}`)
      .join(', ')}. Mañana es ${semana(moverDia(s.dia, 1))}.`,
    `Te escribe ${v.de(s.yo?.name, 'P')} (así se escribe su nombre, tal cual, con los corchetes), ${{ dueno: 'dueño: ve todo', encargado: 'encargado: autoriza descuentos y devoluciones, no ve las ventas', equipo: 'del equipo: no ve ventas ni cambia la carta' }[rol]}. Trabaja en: ${puestosDe(s.yo).join(', ')}. Está en la pantalla: ${s.tema ?? 'inicio'}.`,
    s.negocio.oficial ? '' : 'Modo Ensayo: prenzao.com muestra la carta y no recibe pedidos.',
    `Abiertos ahora: ${abiertos.length}. En cocina ${abiertos.filter((o) => o.status === 'preparando' && !sinPagar(o)).length}, tarde ${p.tarde.length}, listos ${abiertos.filter((o) => o.status === 'listo').length}, en camino ${abiertos.filter((o) => o.status === 'enviado').length}. Meta de cocina: ${s.negocio.prepTargetMin} min.${p.espera ? ` Un pedido nuevo saldría en unos ${p.espera} min.` : ''}`,
    p.tandas.length > 2
      ? `Orden sugerido para la cocina: ${p.tandas
          .slice(0, 8)
          .map((t, i) => `${i + 1}) ${t.n} ${t.plato} (${t.de.map((x) => `#${et(x.o)}`).join(' ')})`)
          .join('; ')}.`
      : '',
    ...abiertos.slice(0, 14).map((o) => contar(o, s, et, v)),
    `Pedidos de hoy en esta sede: ${hoy.length}.`,
  ];
  if (esDueno(s)) {
    const todas = (await historia('orders', s.dia, s.dia)).filter((o) => !o.deleted && !['cancelado', 'nuevo'].includes(o.status));
    l.push(
      `Ventas de hoy: ${dinero(todas.reduce((a, o) => a + o.total, 0))} en ${plural(todas.length, 'pedido', 'pedidos')}${s.negocio.sedes.length > 1 ? ` (${s.negocio.sedes.map((x) => `${x.nombre} ${dinero(todas.filter((o) => o.sede === x.id).reduce((a, o) => a + o.total, 0))}`).join(', ')})` : ''}.`,
    );
  }
  l.push(
    `Por resolver: ${
      s.faltan
        .slice(0, 6)
        .map((f) => `${f.t}${f.d ? ` (${v.tapar(f.d)})` : ''}`)
        .join('; ') || 'nada'
    }.`,
    ag.length ? `Acabado hoy: ${ag.map((x) => x.name).join(', ')}.` : '',
    `Carta (precio en ${s.sede.nombre}): ${vis.map((x) => `${x.name} ${precioEn(x, s.sede.id)}`).join('; ')}.`,
  );
  return l.filter(Boolean).join('\n').slice(0, 6900);
}

/** Lo que se sabe sin pensar: un saludo o una cuenta. Sale al instante y sin internet. */
export function alInstante(q: string, s: Saber): Dicho | null {
  const u = emergencia(q);
  if (u) return { ...u, ver: [] };
  const c = soloCuenta(q);
  if (c != null) return { t: cifra(c), ver: [] };
  if (
    /^\W*(ayud[ae](me)? con (la cocina|los pedidos)|(ayuda,? )?(estamos|estoy) (muy )?(bolead[oa]s?|llen[oa]s?|full|colgad[oa]s?|atrasad[oa]s?)( de pedidos)?|por d[oó]nde (empiezo|empezamos)|qu[eé] hago primero|me bole[eé])\W*$/i.test(
      q,
    )
  ) {
    const x = plan(s);
    if (x.ver) return { t: primero(s), ver: [x.ver] };
  }
  return null;
}
/** Qué hacer ya, dicho en una frase y sin IA. */
export function primero(s: Saber): string {
  const p = planDe(s),
    et = etiquetar(s.os),
    t = p.tandas[0];
  if (!t) return 'La cocina está al día.';
  const nums = t.de.map((x) => `#${et(x.o)}`);
  return `Empieza por ${t.n} ${t.plato}${nums.length > 1 ? `: sirven para ${nums.slice(0, -1).join(', ')} y ${nums[nums.length - 1]} de una vez` : `, del ${nums[0]}`}.${p.tarde.length ? ` ${p.tarde.length === 1 ? 'Va' : 'Van'} tarde ${p.tarde.map((x) => `#${et(x.o)}`).join(', ')}.` : ' Ninguno va tarde.'}`;
}

/** Un dato, una cuenta o un cambio puntual no necesita al modelo que más piensa: contesta el rápido. */
const SIMPLE =
  /^(se acab|ya (hay|lleg)|no hay m|anota|apunta|c[aá]mbia|s[uú]be|b[aá]ja|pausa|abre |abrir |marca|av[ií]sa|qui[eé]n est|qu[eé] (lleva|trae|tiene|contiene)|cu[aá]nto (vale|cuesta|es |son |debe|hay)|a qu[eé] hora (abr|cierr)|c[oó]mo (conecto|agrego|abro|cierro|cambio|saco|borro|imprimo|veo|hago para)|d[oó]nde (est|queda|veo)|\d+ )|me pagan con|paga con|entre \d+ personas/i;
export const esSimple = (q: string) =>
  q.length < 90 && SIMPLE.test(q.replace(/^[¿¡\s]+/, '')) && !/por qu[eé]|consej|idea|mejor|organi|convien/i.test(q);

export async function conversar(
  q: string,
  antes: { q: string; t: string }[],
  s: Saber,
  v: Velo,
  avisa: (t: string) => void,
  escribe: (t: string) => void,
): Promise<Dicho | null> {
  const ya = await ahora(s, v),
    m: Turno[] = [
      ...antes.slice(-5).flatMap((x): Turno[] => [
        { role: 'user', content: v.tapar(x.q) },
        { role: 'assistant', content: v.tapar(x.t) },
      ]),
      { role: 'user', content: v.tapar(q) },
    ],
    ver: Tarjeta[] = [];
  let sabe = `${ya}\n${antes.map((x) => `${x.q} ${x.t}`).join('\n')}\n${q}`,
    reparo = false;
  const simple = esSimple(q);
  for (let i = 0; i < 7; i++) {
    const r = await pensar(ya, m, simple, (t) => escribe(v.destapar(t)));
    if (!r) return null;
    if (r.usa.length && i < 6) {
      avisa(MIRO[r.usa[0].n] ?? 'Buscando');
      m.push({
        role: 'assistant',
        content: r.t,
        tool_calls: r.usa.map((u) => ({ id: u.id, type: 'function', function: { name: u.n, arguments: JSON.stringify(u.a) } })),
      });
      for (const u of r.usa) {
        const h = await usar(u.n, u.a, s, v);
        sabe += `\n${h.d}\n${JSON.stringify(u.a)}`;
        if (h.ver && !ver.some((x) => JSON.stringify(x) === JSON.stringify(h.ver))) ver.push(h.ver);
        m.push({ role: 'tool', tool_call_id: u.id, content: h.d });
      }
      continue;
    }
    if (!r.t) return null;
    const sin = sinRespaldo(r.t, sabe);
    if (sin.length && !reparo) {
      reparo = true;
      avisa('Revisando las cifras');
      m.push(
        { role: 'assistant', content: r.t },
        {
          role: 'user',
          content: `(Revisión automática de la app) Estas cifras no salen de los datos: ${sin.join(', ')}. Si son una cuenta, hazla con «calcular». Si son un consejo o un ejemplo, dilo así o quítalas. Contesta otra vez la pregunta, sin mencionar esta revisión.`,
        },
      );
      continue;
    }
    return {
      t: v.destapar(r.t),
      ver: ver.slice(-3),
      ia: true,
      ojo: sin.length ? `No pude comprobar ${sin.join(', ')}. Míralo antes de usarlo.` : undefined,
    };
  }
  return null;
}
export const cuentaLocal = (q: string, s: Saber) => {
  const x = cuenta({ productos: q }, s);
  return x.ver ? { t: 'Con los precios de hoy:', ver: [x.ver] } : null;
};
