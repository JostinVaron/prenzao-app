import { useEffect } from 'react';
import { puestosDe, useSede, useYo } from '../nucleo/datos';
import { useHoy } from '../nucleo/hooks';
import { decir } from '../nucleo/inventario';
import { avisarYa, toque } from '../nucleo/plataforma';
import { sonar } from '../nucleo/sonido';
import { useInventario } from '../nucleo/usoInv';
import { avisar } from './kit';
import { irA } from './nav';

/** Avisa una vez por día y por insumo, a quien puede hacer algo: antes de que se acabe y cuando se acaba. */
export function VigiaInsumos() {
  const sede = useSede(),
    inv = useInventario(sede.id),
    dia = useHoy(),
    mios = puestosDe(useYo()),
    quien = mios.includes('negocio') ? 'negocio' : mios.includes('cocina') ? 'cocina' : null;
  const urge = inv.l.filter((e) => e.p.nivel === 'nada' || e.p.nivel === 'hoy'),
    k = urge.map((e) => e.i.id + e.p.nivel).join();
  useEffect(() => {
    if (!quien || !urge.length) return;
    let ya: Record<string, 1> = {};
    const L = `pz.inv.${sede.id}`;
    try {
      const x = JSON.parse(localStorage.getItem(L) ?? '{}');
      if (x.dia === dia) ya = x.ya;
    } catch {
      /* se vuelve a avisar */
    }
    const nuevos = urge.filter((e) => !ya[e.i.id + e.p.nivel]);
    if (!nuevos.length) return;
    for (const e of nuevos) ya[e.i.id + e.p.nivel] = 1;
    try {
      localStorage.setItem(L, JSON.stringify({ dia, ya }));
    } catch {
      /* sin almacenamiento */
    }
    if (document.querySelector('[data-inv]')) return; // ya lo está mirando
    const e = nuevos[0],
      t = e.p.nivel === 'nada' ? `Se acabó: ${e.i.nombre}` : `${e.i.nombre}: ${decir(e.i, e.p).toLowerCase()}`;
    sonar('pendiente');
    toque.warn();
    avisar(nuevos.length > 1 ? `${t}. Y ${nuevos.length - 1} más` : t, 'ojo', { t: 'Ver', fn: () => irA({ p: quien, v: 'inventario' }) });
    void avisarYa(nuevos.length > 1 ? `${nuevos.length} insumos por mirar` : e.i.nombre, t, `inv${e.i.id}`);
  }, [k, dia]);
  return null;
}
