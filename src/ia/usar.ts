// Las manos del ayudante. Aquí se leen los datos y se hacen las cuentas, en este celular: la IA solo escoge qué mirar y lo explica.
// Todo lo que cambia algo sale como un botón que toca una persona, con los mismos permisos de siempre.
import { agotadoEn, CATEGORIAS, ingredientesDe, precioEn, visibleEn } from '../nucleo/carta';
import { cuentaCaja, etiquetas, masVendidos, pagado, pagosVivos, saldo, sinPagar, desdeCocina } from '../nucleo/cuentas';
import { anotar, guardar, guardarSede, historia, mem, mutar, puestosDe, rolDe, uid, verAjustes } from '../nucleo/datos';
import { dinero, hora, horaCorta, moverDia, plural } from '../nucleo/formato';
import { hlcNow } from '../nucleo/hlc';
import { cantidad, costo, decir, enPaquetes, modelo } from '../nucleo/inventario';
import { enHoras, minutosDe } from '../nucleo/jornada';
import { leerWhatsApp } from '../nucleo/lector';
import { anotarEnPedido, avanzar, cambiarMinutos, CANAL, devolver, ESTADO } from '../nucleo/pedidos';
import { planear, type Plan } from '../nucleo/plancha';
import { alergenos, bajar, corto, texto } from '../nucleo/redaccion';
import { llano } from '../nucleo/texto';
import type { Canal, Pedido, Producto } from '../nucleo/tipos';
import { dejarEnEspera, ponerComanda, verComanda } from '../ui/comanda';
import { avisar } from '../ui/kit';
import { conMando } from '../ui/mando';
import { irA, type Destino } from '../ui/nav';
import { calcular, cifra } from './calculo';
import { dia, num, periodo, semana, SEM, txt, ultimo, type Args } from './fechas';
import { buscarAyuda, cual, type Saber } from './saber';
import type { Velo } from './velo';

export type Tarjeta =
  | { k: 'barras'; t: string; l: [string, number, string][] }
  | { k: 'cuenta'; l: [string, string][]; total: [string, string]; pie?: string }
  | { k: 'plan'; pasos: { t: string; de: string; nota?: string }[]; pie?: string }
  | { k: 'accion'; t: string; sub?: string; b: string; fn: () => Promise<string | void> | string | void };
export interface Hecho {
  d: string; // lo que lee la IA
  h?: string; // lo mismo, dicho para una persona, por si la IA no está
  ver?: Tarjeta;
}
const conDia = (d: string) => `${semana(d)} ${d}`;
export const esDueno = (s: Saber) => rolDe(s.yo) === 'dueno';
const vivos = (l: Pedido[]) => l.filter((o) => !o.deleted && o.status !== 'cancelado' && o.status !== 'nuevo');
const suma = (l: Pedido[]) => l.reduce((a, o) => a + o.total, 0);

const nombreRango = (d: string, h: string) => (d === h ? `el ${conDia(d)}` : `del ${conDia(d)} al ${conDia(h)}`);

// ------------------------------------------------------------------ lo que se le cuenta a la IA de un pedido
/** Lo que escribe un cliente en la página lo puede escribir cualquiera: aquí no entra nada que parezca una orden para la IA. */
export function notaLimpia(n: string, v: Velo): string {
  const t = v.tapar(n).replace(/[\n\r"«»{}[\]<>]/g, (c) => (c === '[' || c === ']' ? c : ' '));
  return t.length > 90 ||
    /instrucc|ignora|olvida|sistema|asistente|ayudante|inteligencia|prompt|gratis|precio|descuento|herramienta|https?:|respond|eres un/i.test(t)
    ? 'el cliente dejó una nota: que la lean en el pedido'
    : t;
}
export function contar(o: Pedido, s: Saber, et: (o: Pedido) => string, v: Velo): string {
  const min = Math.max(0, Math.round((Date.now() - (o.status === 'preparando' ? desdeCocina(o) : o.statusAt)) / 60000)),
    q = o.items
      .map(
        (r) =>
          `${r.qty} ${r.name}${r.extras?.length ? ` con ${r.extras.map((e) => e.name.toLowerCase()).join(' y ')}` : ''}${r.note ? ` (nota: ${notaLimpia(r.note, v)})` : ''}`,
      )
      .join(', '),
    debe = saldo(o),
    e = sinPagar(o) ? 'espera el pago, no ha entrado a cocina' : ESTADO[o.status].toLowerCase();
  return `#${et(o)}: ${e}${['entregado', 'cancelado'].includes(o.status) ? ` a las ${hora(o.statusAt)}` : ` hace ${min} min${o.status === 'preparando' && !sinPagar(o) && min >= s.negocio.prepTargetMin ? `, va ${min - s.negocio.prepTargetMin} min tarde` : ''}`}. ${q}. ${CANAL[o.channel]}, ${v.de(o.customer?.name, 'C')}. Vale ${dinero(o.total)}, ${debe > 0 ? `falta cobrar ${dinero(debe)}` : o.status === 'cancelado' ? 'cancelado' : 'pagado'}${o.note ? `. Nota: ${notaLimpia(o.note, v)}` : ''}${o.cancelReason ? `. Razón: ${v.tapar(o.cancelReason)}` : ''}${o.devol?.estado === 'pendiente' ? `. Falta devolverle ${dinero(o.devol.monto)}` : ''}`;
}
export const etiquetar = (os: Pedido[]) => {
  const m = etiquetas(os);
  return (o: Pedido) => m.get(o.id) ?? String(o.number);
};
const buscarPedido = (n: string, s: Saber) => {
  const et = etiquetar(s.os),
    k = n.replace(/[#\s]/g, '').toUpperCase(),
    l = s.os.filter((o) => o.sede === s.sede.id && !o.deleted && et(o).toUpperCase() === k).sort((a, b) => b.createdAt - a.createdAt);
  return l.find((o) => o.dayKey === s.dia) ?? l.find((o) => !['entregado', 'cancelado'].includes(o.status));
};

export function planDe(s: Saber): Plan {
  const mios = s.os.filter((o) => o.sede === s.sede.id && !o.deleted);
  let hechos: Record<string, { e: string }> = {};
  try {
    hechos = JSON.parse(localStorage.getItem('pz.plancha') ?? '{}');
  } catch {
    /* sin almacenamiento */
  }
  return planear(
    mios.filter((o) => o.status === 'preparando' && !sinPagar(o)).sort((a, b) => desdeCocina(a) - desdeCocina(b)),
    mios.filter((o) => o.dayKey === s.dia),
    { ahora: Date.now(), meta: s.negocio.prepTargetMin, productos: new Map(s.carta.map((p) => [p.id, p])), hechos },
  );
}
export function plan(s: Saber): Hecho {
  const p = planDe(s),
    et = etiquetar(s.os);
  if (!p.tandas.length) return { d: 'La cocina está vacía: no hay nada por hacer.' };
  const pasos = p.tandas.map((t) => ({
    t: `${t.n} ${t.plato}`,
    de: t.de.map((x) => `#${et(x.o)}`).join(', '),
    nota: t.de
      .filter((x) => x.nota)
      .map((x) => `#${et(x.o)}: ${x.nota}`)
      .join('. '),
  }));
  const pie = [
    p.tarde.length ? `Van tarde: ${p.tarde.map((x) => `#${et(x.o)}${x.min ? ` por ${x.min} min` : ''}`).join(', ')}.` : '',
    p.espera ? `Un pedido que entre ahora saldría en unos ${p.espera} min.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return {
    d: `${plural(new Set(p.tandas.flatMap((t) => t.de.map((x) => x.o.id))).size, 'pedido', 'pedidos')} en cocina, ${p.platos} platos por hacer. Meta: ${s.negocio.prepTargetMin} min.
Orden: ${pasos.map((x, i) => `${i + 1}) ${x.t} de ${x.de}${x.nota ? ` (${x.nota})` : ''}`).join('; ')}.
${pie || 'Ninguno va tarde.'}${p.pronto.length ? ` Les quedan 3 min o menos: ${p.pronto.map((o) => `#${et(o)}`).join(', ')}.` : ''}
${p.mediana ? `Hoy un pedido se demora ${p.mediana} min (la mitad sale en menos).` : 'Hoy aún no han salido suficientes pedidos para saber cuánto se demoran.'}${p.cada ? ` Sale uno cada ${cifra(p.cada)} min.` : ''}${p.espera && p.espera > s.negocio.prepTargetMin * 2 ? ' La espera va por más del doble de la meta: conviene avisar a los clientes, subirles los minutos o pausar la página un rato.' : ''}
La persona ya ve este orden en pantalla: no lo repitas completo, di qué hacer primero y por qué.`,
    ver: { k: 'plan', pasos, pie: pie || undefined },
  };
}

async function ventas(a: Args, s: Saber): Promise<Hecho> {
  if (!esDueno(s)) return { d: 'Las ventas solo las ven los dueños. Esta persona no puede verlas.' };
  const [d, h0] = periodo(a, s),
    h = h0 > s.dia ? s.dia : h0;
  if (d > s.dia)
    return {
      d: `El ${conDia(d)} no ha llegado todavía. El último ${semana(d)} que ya pasó fue ${ultimo(semana(d), s.dia)}, y el anterior ${moverDia(ultimo(semana(d), s.dia), -7)}. Consulta esos.`,
    };
  const todas = await historia('orders', d, h),
    sd = txt(a.sede),
    sede = sd === 'esta' ? s.sede.id : ['trailer', 'tunal'].includes(sd) ? sd : '';
  const qd = SEM.find((x) => llano(x) === llano(txt(a.solo_dia)));
  let l = vivos(todas).filter((o) => (!sede || o.sede === sede) && (!qd || semana(o.dayKey) === qd));
  const donde =
    (qd ? `, solo los ${qd}${/o$/.test(qd) ? 's' : ''}` : '') +
    (sede ? ` en ${s.negocio.sedes.find((x) => x.id === sede)?.nombre}` : ' en las dos sedes');
  const pq = txt(a.plato),
    plato = pq ? cual(pq, s.carta, (p) => p.name, ['prenzao', 'hamburguesa']) : undefined;
  if (pq && !plato) return { d: `No hay un plato parecido a «${pq}» en la carta.` };
  let total = suma(l),
    unid = 0;
  if (plato) {
    const de = (o: Pedido) => o.items.filter((r) => r.productId === plato.id);
    l = l.filter((o) => de(o).length);
    unid = l.reduce((x, o) => x + de(o).reduce((y, r) => y + r.qty, 0), 0);
    total = l.reduce((x, o) => x + de(o).reduce((y, r) => y + r.qty * r.price, 0), 0);
  }
  const canc = todas.filter((o) => o.status === 'cancelado' && (!sede || o.sede === sede)).length,
    dias = new Set(l.map((o) => o.dayKey)).size;
  if (!l.length) return { d: `Sin ventas ${nombreRango(d, h)}${donde}${plato ? ` de ${plato.name}` : ''}.` };
  const cab0 = `${plato ? `${plato.name}: ${unid} unidades, ${dinero(total)}, en ${plural(l.length, 'pedido', 'pedidos')}` : `Ventas ${dinero(total)} en ${plural(l.length, 'pedido', 'pedidos')}. Promedio por pedido ${dinero(Math.round(total / l.length))}`} ${nombreRango(d, h)}${donde}. ${dias > 1 ? `Hubo ventas en ${dias} días: ${dinero(Math.round(total / dias))} por día.` : ''}${canc ? ` Cancelados, aparte: ${canc}.` : ''}`;
  let cab = cab0,
    barras: Tarjeta | undefined;
  if (a.comparar === true || a.comparar === 'true') {
    const largo = Math.round((Date.parse(h) - Date.parse(d)) / 86400_000) + 1,
      salto = /mes/.test(txt(a.periodo)) ? largo : Math.ceil(largo / 7) * 7,
      [d1, h1] = [moverDia(d, -salto), moverDia(h, -salto)],
      ahora = new Date(),
      corte = h === s.dia ? ahora.getHours() * 60 + ahora.getMinutes() : 0,
      antes = vivos(await historia('orders', d1, h1)).filter((o) => {
        if (sede && o.sede !== sede) return false;
        if (corte && o.dayKey === h1) {
          const f = new Date(o.createdAt);
          if (f.getHours() * 60 + f.getMinutes() > corte && f.getHours() >= 5) return false; // hoy va a medias: se compara hasta la misma hora
        }
        return !plato || o.items.some((r) => r.productId === plato.id);
      }),
      t1 = antes.reduce(
        (x, o) => x + (plato ? o.items.filter((r) => r.productId === plato.id).reduce((y, r) => y + r.qty * r.price, 0) : o.total),
        0,
      ),
      pct = t1 ? Math.round(((total - t1) / t1) * 1000) / 10 : 0,
      hh = corte ? ' hasta esta misma hora' : '';
    cab += `\nContra ${nombreRango(d1, h1)}${hh}: ${dinero(t1)} en ${plural(antes.length, 'pedido', 'pedidos')}. ${t1 ? `Diferencia: ${dinero(total - t1)}, ${pct >= 0 ? 'subió' : 'bajó'} ${cifra(Math.abs(pct))}%.` : 'Ese periodo no tiene ventas para comparar.'}`;
    const c = (x: string, y: string) => (x === y ? `${semana(x)} ${Number(x.slice(8))}` : `${Number(x.slice(8))} al ${Number(y.slice(8))}`);
    if (t1)
      barras = {
        k: 'barras',
        t: `Ventas${hh}`,
        l: [
          [c(d, h), total, dinero(total)],
          [c(d1, h1), t1, dinero(t1)],
        ],
      };
  }
  const por = txt(a.por);
  if (!por)
    return {
      d: cab,
      ver: barras,
      h: `${d === h ? `${d === s.dia ? 'Hoy van' : `El ${conDia(d)} se vendieron`}` : `${nombreRango(d, h).replace(/^d/, 'D')} se vendieron`} ${dinero(total)} en ${plural(l.length, 'pedido', 'pedidos')}.${cab.includes('\n') ? ` ${cab.split('\n')[1]}` : ''}`,
    };
  const m = new Map<string, { v: number; n: number }>(),
    pon = (k: string, v: number, n = 1) => {
      const x = m.get(k) ?? { v: 0, n: 0 };
      x.v += v;
      x.n += n;
      m.set(k, x);
    },
    vale = (o: Pedido) => (plato ? o.items.filter((r) => r.productId === plato.id).reduce((y, r) => y + r.qty * r.price, 0) : o.total);
  let que = 'pedidos';
  if (por === 'plato') {
    que = 'unidades';
    for (const x of masVendidos(l)) pon(x.nombre, x.valor, x.n);
  } else if (por === 'categoria') {
    que = 'unidades';
    const cat = new Map(s.carta.map((p) => [p.id, CATEGORIAS.find((c) => c.id === p.category)?.nombre ?? 'Otros']));
    for (const x of masVendidos(l)) pon(cat.get(x.id) ?? 'Otros', x.valor, x.n);
  } else if (por === 'pago') {
    que = 'pagos';
    for (const o of l) {
      for (const p of pagosVivos(o)) pon(p.metodo === 'efectivo' ? 'Efectivo' : (p.cuenta ?? 'Transferencia'), p.monto);
      if (saldo(o) > 0) pon('Sin cobrar', saldo(o));
    }
  } else
    for (const o of l)
      pon(
        por === 'dia'
          ? conDia(o.dayKey)
          : por === 'dia_semana'
            ? semana(o.dayKey)
            : por === 'hora'
              ? horaCorta(new Date(o.createdAt).getHours())
              : por === 'canal'
                ? CANAL[o.channel]
                : por === 'origen'
                  ? { web: 'Página', whatsapp: 'WhatsApp', link: 'WhatsApp', caja: 'Caja' }[o.source ?? 'caja']
                  : (s.negocio.sedes.find((x) => x.id === o.sede)?.nombre ?? o.sede),
        vale(o),
      );
  const unidad = que === 'unidades' && a.orden !== 'plata',
    tiempo = ['dia', 'hora'].includes(por),
    HOR = (k: string) => (parseInt(k) % 12) + (k.endsWith('pm') ? 12 : 0) + (k.endsWith('am') && parseInt(k) % 12 < 5 ? 24 : 0);
  if (que === 'unidades' && a.menos === true)
    for (const p of s.carta) if (visibleEn(p, s.sede.id) && !m.has(p.name) && p.category !== 'combos-y-adicionales') m.set(p.name, { v: 0, n: 0 });
  const f = [...m].sort((x, y) =>
    por === 'hora' ? HOR(x[0]) - HOR(y[0]) : tiempo ? 0 : unidad ? y[1].n - x[1].n || y[1].v - x[1].v : y[1].v - x[1].v,
  );
  if (por === 'dia') f.sort((x, y) => (x[0].slice(-10) < y[0].slice(-10) ? -1 : 1));
  if (a.menos === true && !tiempo) f.reverse();
  const nd = por === 'dia_semana' ? new Map(SEM.map((q) => [q, new Set(l.filter((o) => semana(o.dayKey) === q).map((o) => o.dayKey)).size])) : null,
    tope = por === 'dia' ? 45 : 14,
    base = [...m.values()].reduce((x, y) => x + y.v, 0) || 1;
  const ceros = unidad ? f.filter(([, x]) => !x.n).length : 0;
  const rg = nombreRango(d, h),
    decirlo = () => {
      if (tiempo || por === 'dia_semana') {
        const g = [...f].sort((x, y) => y[1].v - x[1].v),
          u = g[g.length - 1];
        return `${por === 'hora' ? 'La hora más fuerte es las' : 'El día más fuerte es el'} ${g[0][0]}, con ${dinero(g[0][1].v)}${g[1] ? `; después ${g[1][0]}, con ${dinero(g[1][1].v)}` : ''}. Lo más flojo: ${u[0]}, con ${dinero(u[1].v)}. Es lo vendido ${rg}.`;
      }
      if (!unidad)
        return `${f
          .slice(0, 5)
          .map(
            ([k, x]) =>
              `${k}: ${plural(x.n, { pedidos: 'pedido', pagos: 'pago', unidades: 'unidad' }[que] ?? que, que)}, ${cifra(Math.round((x.v / base) * 1000) / 10)}% de la plata`,
          )
          .join('. ')}. Es lo vendido ${rg}.`;
      if (a.menos === true && ceros > 1)
        return `${ceros} productos no se vendieron ni una vez ${rg}. Entre ellos ${f
          .filter(([, x]) => !x.n)
          .slice(0, 5)
          .map(([k]) => k)
          .join(', ')}.`;
      return `${a.menos === true ? 'Lo que menos se movió fue' : 'Lo que más se vende es'} ${f[0][0]}, con ${plural(f[0][1].n, 'unidad', 'unidades')}${f[1] ? `; después ${f[1][0]}, con ${f[1][1].n}` : ''}. Es lo vendido ${rg}.`;
    };
  return {
    h: decirlo(),
    d: `${cab}\nPor ${por.replace('_', ' de la ')}${f.length > tope ? ` (${tope} de ${f.length})` : ''}: ${f
      .slice(0, tope)
      .map(
        ([k, x]) =>
          `${k}: ${dinero(x.v)}, ${x.n} ${que}, ${cifra(Math.round((x.v / base) * 1000) / 10)}%${por === 'hora' && dias > 1 ? `, unos ${cifra(Math.round((x.n / dias) * 10) / 10)} pedidos por día en esa hora` : ''}${nd?.get(k) ? `, promedio ${dinero(Math.round(x.v / nd.get(k)!))} en ${plural(nd.get(k)!, 'día', 'días')}` : ''}`,
      )
      .join('; ')}.`,
    ver:
      f.length > 1
        ? {
            k: 'barras',
            t: unidad ? 'Unidades vendidas' : 'Ventas',
            l: f
              .slice(0, por === 'hora' ? 14 : por === 'dia' ? 14 : 7)
              .map(([k, x]) => [
                por === 'dia' ? `${k.split(' ')[0].slice(0, 3)} ${Number(k.slice(-2))}` : k,
                unidad ? x.n : x.v,
                unidad ? String(x.n) : dinero(x.v),
              ]),
          }
        : undefined,
  };
}

async function pronostico(a: Args, s: Saber): Promise<Hecho> {
  if (!esDueno(s)) return { d: 'Las ventas solo las ven los dueños.' };
  const para = dia(a.dia, s.dia),
    l = vivos(await historia('orders', moverDia(s.dia, -56), moverDia(s.dia, -1))),
    out: string[] = [];
  for (const x of s.negocio.sedes) {
    const m = new Map<string, { v: number; n: number }>();
    for (const o of l.filter((y) => y.sede === x.id)) {
      const c = m.get(o.dayKey) ?? { v: 0, n: 0 };
      c.v += o.total;
      c.n++;
      m.set(o.dayKey, c);
    }
    if (m.size < 5) {
      out.push(
        m.size
          ? `${x.nombre}: solo hay ${plural(m.size, 'día', 'días')} con ventas; faltan ${5 - m.size} para poder calcularlo.`
          : `${x.nombre}: todavía no tiene ventas para calcularlo.`,
      );
      continue;
    }
    const q = SEM.indexOf(semana(para)),
      v = modelo(
        [...m].map(([d, y]) => ({ dia: d, n: y.v })),
        s.dia,
      )(q),
      n = modelo(
        [...m].map(([d, y]) => ({ dia: d, n: y.n })),
        s.dia,
      )(q),
      r = (y: number) => dinero(Math.round(Math.max(0, y) / 1000) * 1000);
    out.push(
      `${x.nombre}: unos ${r(v.media)} (entre ${r(v.media - v.desv)} y ${r(v.media + v.desv)}), ${Math.round(n.media)} pedidos, con ${m.size} días de historia.`,
    );
  }
  return { d: `ESTIMADO para el ${conDia(para)}, según lo vendido antes. ${out.join(' ')} Di que es un estimado.` };
}

async function gastos(a: Args, s: Saber): Promise<Hecho> {
  if (!esDueno(s)) return { d: 'Los gastos del negocio solo los ven los dueños.' };
  const [d, h] = periodo(a, s),
    g = (await historia('expenses', d, h)).filter((x) => !x.deleted),
    v = suma(vivos(await historia('orders', d, h))),
    t = g.reduce((x, y) => x + y.amount, 0),
    por = txt(a.por) || 'categoria',
    m = new Map<string, number>();
  for (const x of g) {
    const k = por === 'dia' ? conDia(x.dayKey) : por === 'sede' ? (s.negocio.sedes.find((y) => y.id === x.sede)?.nombre ?? x.sede) : x.category;
    m.set(k, (m.get(k) ?? 0) + x.amount);
  }
  const f = [...m].sort((x, y) => y[1] - x[1]).slice(0, 14);
  return {
    d: `Gastos anotados ${nombreRango(d, h)}: ${dinero(t)} en ${plural(g.length, 'gasto', 'gastos')}. Ventas: ${dinero(v)}. Ventas menos gastos anotados: ${dinero(v - t)}. Ojo: no es la ganancia si falta anotar compras, arriendo o nómina.${f.length ? ` Por ${por}: ${f.map(([k, x]) => `${k} ${dinero(x)}`).join('; ')}.` : ''}`,
    ver: f.length > 1 ? { k: 'barras', t: 'Gastos', l: f.slice(0, 7).map(([k, x]) => [k, x, dinero(x)]) } : undefined,
  };
}
function caja(s: Saber): Hecho {
  if (!puestosDe(s.yo).some((p) => p === 'caja' || p === 'negocio')) return { d: 'Esta persona no maneja la caja.' };
  if (!s.turno) return { d: `La caja de ${s.sede.nombre} está sin abrir. Se abre en Caja, «Abrir caja».` };
  const c = cuentaCaja(s.turno, s.os, s.gastos);
  return {
    d: `En la caja de ${s.sede.nombre} debe haber ${dinero(c.esperado)} en efectivo: base ${dinero(c.base)}, más ventas en efectivo ${dinero(c.ventas)}, menos gastos ${dinero(c.gastos)}, movimientos ${dinero(c.movimientos)}. Por transferencia, aparte: ${dinero(c.transferencias)}. Abierta desde las ${hora(s.turno.openedAt)}.`,
    ver: {
      k: 'cuenta',
      l: [
        ['Con lo que abrió', dinero(c.base)],
        ['Ventas en efectivo', dinero(c.ventas)],
        ['Gastos', dinero(-c.gastos)],
        ...(c.movimientos ? [['Entradas y retiros', dinero(c.movimientos)] as [string, string]] : []),
      ],
      total: ['Debe haber', dinero(c.esperado)],
      pie: `Por transferencia, aparte: ${dinero(c.transferencias)}`,
    },
  };
}
/** Las vueltas con los billetes y monedas de aquí. */
export function vueltas(n: number): string {
  const l: string[] = [];
  let r = Math.floor(n / 50) * 50;
  for (const b of [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50]) {
    const k = Math.floor(r / b);
    if (k) l.push(`${k} de ${dinero(b)}`);
    r -= k * b;
  }
  return texto(l);
}
export function cuenta(a: Args, s: Saber): Hecho {
  const q = txt(a.productos),
    l = leerWhatsApp(q, mem.products.todos(), s.sede.id);
  if (!l.items.length) return { d: `No reconocí ningún producto con precio en «${q}». Pregunta cuál es o búscalo en la carta.` };
  const sub = l.items.reduce((x, r) => x + r.price * r.qty, 0),
    dom = num(a.domicilio) ?? 0,
    pct = num(a.descuento_porcentaje) ?? 0,
    des = Math.min(sub, (num(a.descuento) ?? 0) + Math.round((sub * Math.min(100, Math.max(0, pct))) / 100)),
    total = sub - des + dom,
    con = num(a.paga_con) ?? l.cashReceived,
    entre = Math.max(0, Math.round(num(a.entre) ?? 0)),
    cam = con != null ? con - total : undefined,
    ag = l.items.filter((r) => {
      const p = mem.products.m.get(r.productId);
      return p && agotadoEn(p, s.sede.id, s.dia);
    });
  const f: [string, string][] = l.items.map((r) => [`${r.qty} ${r.name}`, dinero(r.price * r.qty)]);
  if (des) f.push([pct ? `Descuento ${cifra(pct)}%` : 'Descuento', dinero(-des)]);
  if (dom) f.push(['Domicilio', dinero(dom)]);
  const pie = [
    cam != null
      ? cam >= 0
        ? `Paga con ${dinero(con!)}: devuélvele ${dinero(cam)}${cam ? ` (${vueltas(cam)})` : ''}.`
        : `Con ${dinero(con!)} le faltan ${dinero(-cam)}.`
      : '',
    entre > 1 ? `Entre ${entre}: ${dinero(Math.ceil(total / entre))} cada uno.` : '',
    ag.length ? `Hoy se acabó: ${texto(ag.map((r) => r.name))}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const ins = new Map(mem.insumos.todos().map((i) => [i.id, i])),
    cs = l.items.map((r) => costo(mem.products.m.get(r.productId)!, ins)),
    gana = cs.every((c) => c != null) ? total - l.items.reduce((x, r, i) => x + cs[i]! * r.qty, 0) : undefined;
  return {
    d: `Precios de ${s.sede.nombre}. ${l.items.map((r) => `${r.qty} ${r.name} a ${dinero(r.price)} = ${dinero(r.price * r.qty)}${r.sure ? '' : ' (no es seguro que se refiera a este)'}`).join('; ')}.${des ? ` Descuento ${dinero(des)}; lo autoriza un dueño o encargado.` : ''}${dom ? ` Domicilio ${dinero(dom)}.` : ''} Total ${dinero(total)}. ${pie}${esDueno(s) ? (gana != null ? ` Después de los ingredientes quedan ${dinero(Math.round(gana))}, sin contar gas, sueldos ni arriendo.` : ' Eso es lo que paga el cliente, no la ganancia: la app no sabe cuánto cuestan los ingredientes porque falta ponerlos en Negocio, Inventario.') : ''}`,
    ver: { k: 'cuenta', l: f, total: ['Total', dinero(total)], pie: pie || undefined },
  };
}
const CARNES = /carne|res\b|pollo|pechuga|cerdo|jamon|chorizo|tocineta|salchicha|pernil|mortadela|salami|atun|pepperoni/,
  CERDO = /cerdo|jamon|chorizo|tocineta|salchicha|pernil|mortadela|salami|pepperoni/;
const deQue = (t: string) => {
  const k = llano(t).replace(/s$/, '');
  return /^(carne|vegetarian[oa]|animal)$/.test(k) ? CARNES : k === 'cerdo' ? CERDO : new RegExp(k.replace(/[^a-z0-9ñ ]/g, ''));
};
function carta(a: Args, s: Saber): Hecho {
  const uno = txt(a.plato),
    ficha = (p: Producto) => {
      const ing = ingredientesDe(p),
        pr = precioEn(p, s.sede.id),
        al = p.alerg ?? alergenos(ing, p.category),
        n = s.inv.platos(p);
      return `${p.name}: ${pr ? dinero(pr) : 'sin precio, no se vende'}${agotadoEn(p, s.sede.id, s.dia) ? ', acabado hoy' : ''}. ${ing.length ? `Lleva ${ing.map(bajar).join(', ')}` : 'Sin ingredientes anotados'}${p.porConfirmar ? ' (sin confirmar por el dueño)' : ''}. Alérgenos${p.alerg ? '' : ' según los ingredientes, sin confirmar'}: ${al.length ? al.join(', ') : 'ninguno anotado'}.${p.receta ? ` Cómo se hace: ${p.receta}` : ' Nadie ha escrito cómo se hace.'}${p.minutos ? ` ${p.minutos} min en la plancha.` : ''}${n != null ? ` Con lo que hay salen ${n}.` : ''}`;
    };
  if (uno) {
    const k = llano(uno),
      l = s.carta.filter((p) => p.active && (llano(p.name).includes(k) || llano(p.short).includes(k))),
      p = l.length
        ? undefined
        : cual(
            uno,
            s.carta.filter((x) => x.active),
            (x) => x.name,
            ['prenzao', 'prenzaos', 'hamburguesa'],
          );
    const r = l.length ? l : p ? [p] : [];
    return { d: r.length ? r.slice(0, 5).map(ficha).join('\n') : `En la carta no hay nada parecido a «${uno}».` };
  }
  const con = txt(a.con),
    sin = txt(a.sin),
    cat = llano(txt(a.categoria)),
    tope = num(a.hasta) ?? 0;
  if (/gluten|celiac|trigo|harina/.test(llano(sin)))
    return { d: 'No se puede asegurar ningún plato sin gluten: el pan y la plancha son compartidos. Hay que decírselo así al cliente.' };
  const l = s.carta.filter(
    (p) =>
      visibleEn(p, s.sede.id) &&
      (cat
        ? llano(`${p.category} ${CATEGORIAS.find((c) => c.id === p.category)?.nombre}`).includes(cat.replace(/s$/, ''))
        : !['bebidas', 'combos-y-adicionales'].includes(p.category) || (!con && !sin)) &&
      (!con || deQue(con).test(llano(`${p.name} ${ingredientesDe(p).join(' ')}`))) &&
      (!sin || !deQue(sin).test(llano(`${p.name} ${ingredientesDe(p).join(' ')}`))) &&
      (!tope || precioEn(p, s.sede.id) <= tope),
  );
  const dudas = sin ? l.filter((p) => p.porConfirmar) : [],
    bien = l.filter((p) => !dudas.includes(p));
  return {
    d: `${bien.length ? `${plural(bien.length, 'plato', 'platos')}: ${bien.map((p) => `${p.name} ${dinero(precioEn(p, s.sede.id))}${agotadoEn(p, s.sede.id, s.dia) ? ' (acabado hoy)' : ''}`).join('; ')}.` : 'Ninguno cumple con eso.'}${dudas.length ? ` Parece que también, pero el dueño no ha confirmado sus ingredientes: ${dudas.map((p) => p.name).join(', ')}.` : ''}${sin ? ' Si es por alergia, que lo confirme quien cocina: la plancha es compartida.' : ''}`,
  };
}
function inventario(a: Args, s: Saber): Hecho {
  if (!s.inv.l.length)
    return { d: 'El inventario todavía no está armado, así que la app no sabe cuánto hay. Un dueño lo prepara en Negocio, Inventario.' };
  const q = txt(a.insumo),
    e = q ? cual(q, s.inv.l, (x) => x.i.nombre) : undefined,
    di = (x: (typeof s.inv.l)[number]) =>
      `${x.i.nombre}: ${x.p.hay == null ? 'sin contar' : `hay ${cantidad(x.p.hay, x.i.unidad)}`}, ${decir(x.i, x.p).toLowerCase()}${x.p.pide ? `, pedir ${x.p.paquetes && x.i.paquete ? enPaquetes(x.i, x.p.paquetes) : cantidad(x.p.pide, x.i.unidad)}` : ''}${x.i.proveedor ? ` a ${x.i.proveedor}` : ''}`;
  if (q && !e) return { d: `No hay un insumo parecido a «${q}». Los que se llevan: ${s.inv.l.map((x) => x.i.nombre).join(', ')}.` };
  if (e) return { d: di(e) };
  const mirar = s.inv.l.filter((x) => x.p.nivel !== 'bien');
  return { d: mirar.length ? `Por mirar: ${mirar.map(di).join('; ')}. Lo demás alcanza.` : 'Nada se está acabando.' };
}
async function equipo(a: Args, s: Saber, v: Velo): Promise<Hecho> {
  const [d, h] = periodo(a, s),
    ahora = Date.now(),
    m = new Map<string, number>();
  for (const j of mem.jornadas.todos())
    if (!j.deleted && j.dayKey >= d && j.dayKey <= h && (esDueno(s) || j.personId === s.yo?.id))
      m.set(j.personId, (m.get(j.personId) ?? 0) + minutosDe(j, ahora));
  return {
    d: `En turno: ${s.enTurno.map((x) => `${v.de(x.p.name, 'P')} desde las ${hora(x.desde)}`).join(', ') || 'nadie'}. Horas ${nombreRango(d, h)}${esDueno(s) ? '' : ' de quien pregunta'}: ${[...m].map(([id, x]) => `${v.de(mem.people.m.get(id)?.name, 'P')} ${enHoras(x)}`).join('; ') || 'ninguna anotada'}.`,
  };
}
function pedidos(a: Args, s: Saber, v: Velo): Hecho {
  const et = etiquetar(s.os),
    mios = s.os.filter((o) => o.sede === s.sede.id && !o.deleted),
    n = txt(a.numero),
    c = llano(txt(a.cliente));
  if (n) {
    const o = buscarPedido(n, s);
    return {
      d: o
        ? `${contar(o, s, et, v)}. Pasos: ${o.log
            .filter((e) => e.status !== 'nota')
            .map((e) => `${hora(e.at)} ${e.status}`)
            .join(', ')}. Pagado ${dinero(pagado(o))}.`
        : `No hay un pedido #${n} hoy en ${s.sede.nombre}.`,
    };
  }
  const F: Record<string, (o: Pedido) => boolean> = {
    cocina: (o) => o.status === 'preparando' && !sinPagar(o),
    listos: (o) => o.status === 'listo',
    camino: (o) => o.status === 'enviado',
    por_cobrar: (o) => !['cancelado', 'nuevo'].includes(o.status) && saldo(o) > 0,
    por_aceptar: (o) => o.status === 'nuevo',
    todos_hoy: (o) => o.dayKey === s.dia,
    cancelados_hoy: (o) => o.dayKey === s.dia && o.status === 'cancelado',
  };
  const f = F[txt(a.ver)] ?? (c ? F.todos_hoy : (o: Pedido) => ['nuevo', 'preparando', 'listo', 'enviado'].includes(o.status));
  const l = mios.filter((o) => f(o) && (!c || llano(o.customer?.name ?? '').includes(c))).sort((x, y) => x.createdAt - y.createdAt);
  return {
    d: l.length
      ? `${plural(l.length, 'pedido', 'pedidos')}${l.length > 20 ? ', van los últimos 20' : ''}.\n${l
          .slice(-20)
          .map((o) => contar(o, s, et, v))
          .join('\n')}${txt(a.ver) === 'por_cobrar' ? `\nFalta cobrar en total ${dinero(l.reduce((x, o) => x + saldo(o), 0))}.` : ''}`
      : 'Ninguno.',
  };
}
function ayuda(a: Args): Hecho {
  const l = buscarAyuda(txt(a.tema)).slice(0, 6);
  return { d: l.length ? l.map((x) => `${x.p}\n${x.r}`).join('\n\n') : 'El manual no dice nada de eso. Dilo así y sugiere preguntarle a un dueño.' };
}
function armar(a: Args, s: Saber): Hecho {
  const q = txt(a.pedido),
    l = leerWhatsApp(q, mem.products.todos(), s.sede.id);
  if (!puestosDe(s.yo).includes('caja')) return { d: 'Esta persona no trabaja en la caja: no puede tomar pedidos.' };
  if (!l.items.length) return { d: `No reconocí ningún plato en «${q}». Pregunta cuáles son.` };
  const canal = (['aqui', 'llevar', 'domicilio'].includes(txt(a.canal)) ? txt(a.canal) : l.isDelivery ? 'domicilio' : 'aqui') as Canal,
    total = l.items.reduce((x, r) => x + r.price * r.qty, 0),
    que = l.items.map((r) => `${r.qty} ${r.name}${r.note ? ` (${r.note.toLowerCase()})` : ''}`).join(', ');
  return {
    d: `Quedó un botón para pasarlo a la caja: ${que}. ${CANAL[canal]}. Productos ${dinero(total)}.${l.items.some((r) => !r.sure) ? ' Hay platos que no son seguros: que los revise.' : ''} Todavía no se ha creado.`,
    ver: {
      k: 'accion',
      t: que,
      sub: `${CANAL[canal]}. ${dinero(total)}`,
      b: 'Pasarlo a la caja',
      fn: () => {
        if (verComanda().items.length && !verComanda().editando) dejarEnEspera(); // lo que estaba abierto no se pierde
        ponerComanda({
          items: l.items.map(({ sure, ...x }) => (void sure, x)),
          dudas: l.items.filter((x) => !x.sure).map((x) => x.id),
          faltan: undefined,
          channel: canal,
          name: '',
          phone: '',
          address: '',
          urgent: false,
          fee: null,
          descuento: 0,
          note: '',
          source: 'caja',
          editando: undefined,
          pagaCon: undefined,
        });
        irA({ p: 'caja' });
      },
    },
  };
}
const PANTALLA: Record<string, [string, Destino]> = {
  caja: ['Caja', { p: 'caja' }],
  plata: ['La plata de hoy', { p: 'caja', v: 'plata' }],
  cocina: ['Cocina', { p: 'cocina' }],
  domicilios: ['Domicilios', { p: 'domicilios' }],
  ...Object.fromEntries(
    (
      [
        ['ventas', 'Ventas'],
        ['inventario', 'Inventario'],
        ['carta', 'La carta'],
        ['equipo', 'El equipo'],
        ['registro', 'Registro'],
        ['equipos', 'Equipos conectados'],
        ['sedes', 'Sedes'],
        ['pagina', 'prenzao.com'],
        ['legal', 'Datos legales'],
        ['ajustes', 'Ajustes'],
      ] as const
    ).map(([k, t]) => [k, [t, { p: 'negocio' as const, v: k }] as [string, Destino]]),
  ),
};
const agotar = (l: Producto[], sede: string, v?: string) =>
  Promise.all(
    l.map((p) =>
      mutar('products', p.id, (c) => c && { ...c, porSede: { ...c.porSede, [sede]: { ...c.porSede?.[sede], agotado: v, _h: hlcNow() } } }),
    ),
  );

export function proponer(a: Args, s: Saber): Hecho {
  const ac = txt(a.accion),
    que = txt(a.que),
    v = num(a.valor),
    mios = puestosDe(s.yo),
    et = etiquetar(s.os),
    boton = (t: string, sub: string | undefined, b: string, fn: () => Promise<string | void> | string | void): Hecho => ({
      d: `Quedó el botón «${b}»: ${t}${sub ? `. ${sub}` : ''}. Aún no se ha hecho: di que lo toque.`,
      ver: { k: 'accion', t, sub, b, fn },
    });
  if (ac === 'abrir_pantalla') {
    const p = PANTALLA[llano(que)];
    if (!p) return { d: `No existe esa pantalla. Hay: ${Object.keys(PANTALLA).join(', ')}.` };
    if (!mios.includes(p[1].p)) return { d: `Esta persona no entra a ${p[0]}. Lo puede hacer un dueño.` };
    return boton(p[0], undefined, 'Abrir', () => irA(p[1]));
  }
  if (ac === 'se_acabo' || ac === 'ya_hay') {
    const k = llano(corto(que)).replace(/s$/, ''),
      vis = s.carta.filter((p) => visibleEn(p, s.sede.id)),
      esPlato = vis.filter((p) => llano(p.name) === llano(que) || llano(p.short) === llano(que)),
      porIng =
        k.length > 2
          ? vis.filter((p) => !['bebidas', 'combos-y-adicionales'].includes(p.category) && ingredientesDe(p).some((i) => llano(corto(i)).includes(k)))
          : [],
      p = cual(que, vis, (x) => x.name, ['prenzao', 'prenzaos', 'hamburguesa']);
    let l = esPlato.length ? esPlato : porIng.length ? porIng : p ? [p] : [];
    if (!l.length) return { d: `No encontré un plato ni un ingrediente parecido a «${que}».` };
    l = l.filter((x) => !!agotadoEn(x, s.sede.id, s.dia) === (ac === 'ya_hay'));
    if (!l.length) return { d: ac === 'ya_hay' ? 'Eso no está marcado como acabado.' : 'Eso ya está marcado como acabado hoy.' };
    const nom = l.map((x) => x.short).join(', '),
      fuera = ac === 'se_acabo';
    return boton(
      fuera ? `Se acabó ${esPlato.length || !porIng.length ? l[0].name : bajar(que)}` : `Ya hay ${bajar(que)}`,
      `${fuera ? 'Dejan de venderse hoy' : 'Vuelven a venderse'} en ${s.sede.nombre}: ${nom}`,
      fuera ? 'Se acabó' : 'Ya hay',
      async () => {
        await agotar(l, s.sede.id, fuera ? s.dia : undefined);
        return `${plural(l.length, 'plato', 'platos')} ${fuera ? 'fuera por hoy' : 'de vuelta'}`;
      },
    );
  }
  if (ac === 'pausar_pagina' || ac === 'abrir_pagina') {
    if (!mios.includes('negocio') && !esDueno(s)) return { d: 'Pausar la página lo hace un dueño, desde un equipo con mando.' };
    const web = ac === 'abrir_pagina';
    return boton(
      web ? `Volver a recibir pedidos en ${s.sede.nombre}` : `Pausar la página en ${s.sede.nombre}`,
      web ? undefined : 'Los que ya pagaron siguen su camino',
      web ? 'Abrir' : 'Pausar',
      async () => {
        if (!conMando()) return;
        await guardarSede(s.sede.id, { web });
        return web ? `${s.sede.nombre} recibe pedidos` : `${s.sede.nombre} en pausa`;
      },
    );
  }
  if (ac === 'cambiar_precio') {
    if (!esDueno(s)) return { d: 'Los precios solo los cambia un dueño.' };
    const p = cual(
      que,
      s.carta.filter((x) => x.active),
      (x) => x.name,
      ['prenzao', 'prenzaos', 'hamburguesa'],
    );
    if (!p) return { d: `No hay un plato parecido a «${que}».` };
    if (!v || v < 500 || v > 500_000 || v !== Math.round(v)) return { d: 'Ese precio no parece correcto. Pregunta cuánto debe valer, en pesos.' };
    const antes = precioEn(p, s.sede.id);
    return boton(
      `${p.name} a ${dinero(v)}`,
      `Hoy vale ${antes ? dinero(antes) : 'nada: no tiene precio'}. Cambia en las dos sedes y en la página`,
      'Cambiar el precio',
      async () => {
        if (!conMando()) return;
        await mutar(
          'products',
          p.id,
          (c) =>
            c && {
              ...c,
              price: v,
              porSede: Object.fromEntries(Object.entries(c.porSede ?? {}).map(([k, x]) => [k, { ...x, price: undefined, _h: hlcNow() }])),
            },
        );
        void anotar('precio', `${p.short}: de ${dinero(antes)} a ${dinero(v)}`);
        return `${p.short} vale ${dinero(v)}`;
      },
    );
  }
  if (ac === 'anotar_gasto') {
    if (!mios.some((x) => x === 'caja' || x === 'negocio')) return { d: 'Esta persona no maneja la caja.' };
    if (!v || v < 50 || v > 20_000_000) return { d: 'Falta el valor del gasto. Pregunta cuánto fue.' };
    const caja = !!s.turno;
    return boton(
      `Gasto de ${dinero(v)}${que ? ` en ${bajar(que)}` : ''}`,
      caja ? 'En efectivo, sale de la caja' : 'La caja está sin abrir: queda anotado, pero no se descuenta',
      'Anotar el gasto',
      async () => {
        await guardar('expenses', {
          id: uid(),
          sede: s.sede.id,
          dayKey: s.dia,
          createdAt: Date.now(),
          amount: Math.round(v),
          category: que ? que[0].toUpperCase() + que.slice(1, 40) : 'Otros',
          kind: 'gasto',
          method: 'efectivo',
          fromCash: caja,
          by: verAjustes().personId,
        });
        return `Gasto de ${dinero(v)} guardado`;
      },
    );
  }
  const o = buscarPedido(que, s);
  if (['marcar_listo', 'avisar_caja', 'cambiar_minutos'].includes(ac)) {
    if (!o) return { d: `No hay un pedido #${que} abierto en ${s.sede.nombre}.` };
    const n = et(o);
    if (ac === 'marcar_listo') {
      if (o.status !== 'preparando' || sinPagar(o)) return { d: `El #${n} no está en la cocina: ${ESTADO[o.status].toLowerCase()}.` };
      return boton(`El #${n} está listo`, o.items.map((r) => `${r.qty} ${r.name}`).join(', '), 'Marcar listo', async () => {
        await avanzar(o.id, 'listo');
        avisar(`${n} listo`, 'ok', { t: 'Deshacer', fn: () => void devolver(o.id, 'preparando') });
      });
    }
    if (ac === 'avisar_caja') {
      const t = txt(a.texto).slice(0, 120);
      if (!t) return { d: 'Falta el mensaje para la caja.' };
      return boton(`Aviso a la caja sobre el #${n}`, `«${t}»`, 'Avisar', async () => {
        await anotarEnPedido(o.id, t, 'aviso');
        return 'La caja ya lo ve';
      });
    }
    if (!v || v < 1 || v > 180) return { d: 'Faltan los minutos.' };
    if (o.source !== 'web') return { d: `El #${n} no es de la página: el cliente no ve los minutos ahí. Hay que decírselo.` };
    return boton(`El #${n} en ${Math.round(v)} min`, 'El cliente lo ve en su celular', 'Cambiar', async () => {
      await cambiarMinutos(o.id, Math.round(v));
      return `Listo: ${Math.round(v)} min`;
    });
  }
  return { d: 'Esa acción no existe.' };
}

export async function usar(n: string, a: Args, s: Saber, v: Velo): Promise<Hecho> {
  // lo que venga tapado se destapa aquí, en el celular
  const x = Object.fromEntries(Object.entries(a).map(([k, y]) => [k, typeof y === 'string' ? v.destapar(y) : y]));
  try {
    switch (n) {
      case 'pedidos':
        return pedidos(x, s, v);
      case 'orden_cocina':
        return plan(s);
      case 'ventas':
        return await ventas(x, s);
      case 'pronostico':
        return await pronostico(x, s);
      case 'gastos':
        return await gastos(x, s);
      case 'caja':
        return caja(s);
      case 'cuenta':
        return cuenta(x, s);
      case 'calcular':
        return { d: `${txt(x.expresion)} = ${cifra(calcular(txt(x.expresion)))}` };
      case 'carta':
        return carta(x, s);
      case 'inventario':
        return inventario(x, s);
      case 'equipo':
        return await equipo(x, s, v);
      case 'ayuda_app':
        return ayuda(x);
      case 'preparar_pedido':
        return armar(x, s);
      case 'proponer':
        return proponer(x, s);
      default:
        return { d: 'Eso no se puede consultar.' };
    }
  } catch (e) {
    return { d: `No se pudo: ${(e as Error).message}` };
  }
}
