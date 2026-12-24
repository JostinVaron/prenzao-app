import { verSincro } from '../nucleo/sync/estado';
import { avisar } from './kit';
/** Precios, carta, sedes y permisos solo se cambian desde un equipo del dueño. El servidor también lo revisa; aquí se explica antes. */
export function conMando(): boolean {
  if (verSincro().nivel !== 1) return true;
  avisar('Este equipo vende y cocina, pero no cambia esto. Dale mando desde el celular del dueño: Ajustes, Equipos conectados', 'ojo', {
    t: 'Entendido',
    fn: () => {},
  });
  return false;
}
