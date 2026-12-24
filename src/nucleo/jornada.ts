import { useMemo } from 'react';
import { guardar, hoy, mem, mutar, uid, useAjustes, useTabla, verAjustes, verSede } from './datos';
import { useAhora } from './hooks';
import type { Jornada } from './tipos';

export const abiertaDe = (l: Jornada[], personId?: string) =>
  l.filter((j) => j.personId === personId && !j.fin && !j.deleted).sort((a, b) => b.inicio - a.inicio)[0];
export function useMiJornada() {
  const l = useTabla('jornadas');
  const { personId } = useAjustes();
  return useMemo(() => abiertaDe(l, personId), [l, personId]);
}
export async function empezarJornada() {
  const personId = verAjustes().personId!;
  const ya = abiertaDe(mem.jornadas.todos(), personId);
  return ya ?? guardar('jornadas', { id: uid(), personId, sede: verSede().id, dayKey: hoy(), inicio: Date.now() });
}
export const terminarJornada = (id: string, fin = Date.now()) =>
  mutar('jornadas', id, (j) => (j && !j.fin ? { ...j, fin: Math.max(j.inicio, fin) } : undefined));
export const minutosDe = (j: Jornada, ahora: number) => Math.max(0, Math.floor(((j.fin ?? ahora) - j.inicio) / 60000));
export const enHoras = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
export function useJornadas(desde: string) {
  const l = useTabla('jornadas');
  const ahora = useAhora();
  return useMemo(() => {
    const m = new Map<string, number>();
    for (const j of l) if (!j.deleted && j.dayKey >= desde) m.set(j.personId, (m.get(j.personId) ?? 0) + minutosDe(j, ahora));
    return m;
  }, [l, desde, ahora]);
}
