// Lo que falta en este momento, en orden de urgencia y con el botón que lo resuelve. Cada quien ve solo lo que puede hacer.
import { precioEn } from '../nucleo/carta';
import { desdeCocina, sinPagar } from '../nucleo/cuentas';
import { PRACTICA, puestosDe, useCarta, useNegocio, usePersonas, useSede, useTabla, useYo } from '../nucleo/datos';
import { diaDe, minutos, plural } from '../nucleo/formato';
import { useAhora, useEtiquetas, usePedidos } from '../nucleo/hooks';
import { decir } from '../nucleo/inventario';
import { turnoAbierto } from '../nucleo/pedidos';
import { bajar } from '../nucleo/redaccion';
import { useSincro } from '../nucleo/sync/estado';
import type { Inventario } from '../nucleo/usoInv';
import { useLista } from '../pantallas/Lista';
import type { Falta } from './saber';

const lista = (l: string[], n = 3) => l.slice(0, n).join(', ') + (l.length > n ? ` y ${l.length - n} más` : '');
export function usePendientes(inv: Inventario): Falta[] {
  const mios = puestosDe(useYo()),
    n = useNegocio(),
    sede = useSede(),
    ahora = useAhora(),
    st = useSincro(),
    carta = useCarta(),
    gente = usePersonas();
  const { cocina, listos, porCobrar, porAceptar } = usePedidos(),
    et = useEtiquetas(),
    turno = turnoAbierto(useTabla('turnos'), sede.id),
    abrir = useLista();
  const f: Falta[] = [],
    caja = mios.includes('caja'),
    dueno = mios.includes('negocio') && !PRACTICA, // en la práctica solo cuentan los pedidos
    hay = (x: boolean | number, y: Falta) => {
      if (x) f.push(y);
    };
  const tarde = cocina.filter((o) => minutos(desdeCocina(o), ahora) >= n.prepTargetMin),
    mano = listos.filter((o) => o.channel !== 'domicilio'),
    dom = listos.filter((o) => o.channel === 'domicilio');
  const deben = porCobrar.filter((o) => o.channel !== 'domicilio' || o.status === 'entregado' || sinPagar(o));
  hay(!!st.sinPase, {
    t: 'Este equipo perdió el permiso',
    d: 'Vuelve a conectarlo con un código nuevo',
    b: 'Conectarlo',
    va: { p: 'negocio', v: 'equipos' },
    peso: 100,
  });
  hay(caja && porAceptar.length, {
    t: `${plural(porAceptar.length, 'pedido', 'pedidos')} de la página por aceptar`,
    d: 'El cliente está esperando',
    peso: 95,
  });
  hay(mios.includes('cocina') && tarde.length, {
    t: `${plural(tarde.length, 'pedido va tarde', 'pedidos van tarde')} en cocina`,
    d: lista(tarde.map(et)),
    b: 'Ver cocina',
    va: { p: 'cocina' },
    peso: 90,
  });
  hay(caja && mano.length, {
    t: `${plural(mano.length, 'pedido listo', 'pedidos listos')} por entregar`,
    d: lista(mano.map(et)),
    b: 'Entregar',
    va: { p: 'caja' },
    peso: 80,
  });
  hay(mios.includes('domicilios') && dom.length, {
    t: `${plural(dom.length, 'domicilio listo', 'domicilios listos')} para llevar`,
    d: lista(dom.map(et)),
    b: 'Llevar',
    va: { p: 'domicilios' },
    peso: 75,
  });
  hay(caja && !!turno && diaDe(turno.openedAt, n.dayCutoffHour) !== diaDe(ahora, n.dayCutoffHour), {
    t: 'La caja de otro día sigue abierta',
    b: 'Cerrarla',
    va: { p: 'caja', v: 'plata' },
    peso: 71,
  });
  hay(caja && !turno, { t: 'La caja está sin abrir', b: 'Abrirla', va: { p: 'caja', v: 'plata' }, peso: 70 });
  const va = { p: dueno ? ('negocio' as const) : ('cocina' as const), v: 'inventario' };
  if (dueno || mios.includes('cocina')) {
    const ya = inv.l.filter((e) => e.p.nivel === 'nada' || e.p.nivel === 'hoy'),
      pedir = inv.l.filter((e) => e.p.nivel === 'pedir'),
      viejo = inv.l.filter((e) => e.p.hay == null || ahora - (e.p.contado ?? 0) > 7 * 86400_000);
    for (const e of ya.slice(0, 3))
      f.push({
        t: e.p.nivel === 'nada' ? `Ya no hay ${bajar(e.i.nombre)}` : `${e.i.nombre}: no alcanza hoy`,
        d: decir(e.i, e.p),
        b: 'Ver inventario',
        va,
        peso: e.p.nivel === 'nada' ? 66 : 65,
      });
    hay(pedir.length, {
      t: `Hay que pedir ${plural(pedir.length, 'insumo', 'insumos')}`,
      d: lista(pedir.map((e) => e.i.nombre)),
      b: 'Ver la lista',
      va,
      peso: 40,
    });
    hay(viejo.length, {
      t: `Falta contar ${plural(viejo.length, 'insumo', 'insumos')}`,
      d: 'Con un conteo por semana los avisos salen exactos',
      b: 'Contar',
      va,
      peso: 10,
    });
  }
  hay(caja && deben.length, {
    t: `${plural(deben.length, 'pedido', 'pedidos')} sin cobrar`,
    d: lista(deben.map(et)),
    b: 'Cobrar',
    va: { p: 'caja' },
    peso: 60,
  });
  if (dueno) {
    for (const x of abrir)
      if (!x.ok && !x.luego && x.k !== 'caja')
        f.push({
          t: x.t,
          d: x.sub,
          b: 'Arreglarlo',
          va: x.k === 'hora' || x.k === 'llave' ? { p: 'negocio', v: 'sedes' } : x.k === 'pagina' ? { p: 'negocio', v: 'pagina' } : undefined,
          peso: 50,
        });
    const sinP = carta.filter((p) => p.active && !precioEn(p, sede.id)),
      sinR = carta.filter((p) => p.active && p.porConfirmar),
      pin = gente.filter((p) => !p.pinHash);
    hay(sinR.length, {
      t: `${plural(sinR.length, 'plato', 'platos')} por confirmar qué lleva`,
      d: 'La página no muestra sus ingredientes hasta que los apruebes',
      b: 'Revisar',
      va: { p: 'negocio', v: 'revisar' },
      peso: 31,
    });
    hay(sinP.length, {
      t: `${plural(sinP.length, 'producto', 'productos')} sin precio`,
      d: lista(sinP.map((p) => p.short)),
      b: 'Ponerlo',
      va: { p: 'negocio', v: 'carta' },
      peso: 30,
    });
    hay(!n.legal?.nit, {
      t: 'Faltan los datos legales de la página',
      d: 'La ley pide mostrar quién vende',
      b: 'Ponerlos',
      va: { p: 'negocio', v: 'legal' },
      peso: 28,
    });
    hay(pin.length, {
      t: `${plural(pin.length, 'persona', 'personas')} sin PIN`,
      d: lista(pin.map((p) => p.name)),
      b: 'Ver equipo',
      va: { p: 'negocio', v: 'equipo' },
      peso: 20,
    });
  }
  return f.sort((a, b) => b.peso - a.peso);
}
