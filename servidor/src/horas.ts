// Bogotá no cambia de hora: siempre UTC−5
export const bogota = (t = Date.now()) => new Date(t - 5 * 3600000);
export const diaDe = (corte: number, t = Date.now()) =>
  bogota(t - corte * 3600000)
    .toISOString()
    .slice(0, 10);
export function enHorario(abre?: string, cierra?: string, t = Date.now()) {
  if (!abre || !cierra) return true;
  const d = bogota(t),
    m = d.getUTCHours() * 60 + d.getUTCMinutes();
  const n = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const a = n(abre),
    c = n(cierra);
  return a <= c ? m >= a && m < c : m >= a || m < c;
}

/** Cuándo vuelve a abrir: para dejar listo un pedido hecho fuera de horario. */
export function abreA(abre: string, t = Date.now()) {
  const d = bogota(t),
    m = Number(abre.slice(0, 2)) * 60 + Number(abre.slice(3, 5)),
    hoy = d.getUTCHours() * 60 + d.getUTCMinutes();
  return t - (hoy * 60_000 + d.getUTCSeconds() * 1000 + d.getUTCMilliseconds()) + m * 60_000 + (hoy < m ? 0 : 86400_000);
}
