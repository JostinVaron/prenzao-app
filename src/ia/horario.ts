import type { Sede } from '../nucleo/tipos';
const h12 = (x = '') => {
  const [h, m] = x.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
};
export const horasDe = (s: Sede) =>
  s.abre && s.cierra ? `Abre ${h12(s.abre)}, cierra ${h12(s.cierra)}.${s.web === false ? ' La página está en pausa.' : ''}` : 'Sin horario puesto.';
