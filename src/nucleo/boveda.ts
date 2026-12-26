// La llave del negocio, cerrada con el almacén de llaves de Android: no sale del teléfono ni copiando sus archivos.
import { registerPlugin } from '@capacitor/core';
import { platform } from './plataforma';

const B = registerPlugin<{ cerrar(o: { v: string }): Promise<{ v: string }>; abrir(o: { v: string }): Promise<{ v: string }> }>('Boveda');
/** Se cierra, se vuelve a abrir para comprobar, y solo entonces se cambia: nunca se pierde la llave en el intento. */
export async function cerrarLlave(v: string): Promise<string> {
  if (platform !== 'android') return v;
  try {
    const c = (await B.cerrar({ v })).v;
    return c.startsWith('b1:') && (await B.abrir({ v: c })).v === v ? c : v;
  } catch {
    return v;
  }
}
/** Si el teléfono ya no la puede abrir (restauraron una copia en otro equipo), este equipo queda sin conectar y se une otra vez con el código. */
export async function abrirLlave(v: string): Promise<string | undefined> {
  try {
    return (await B.abrir({ v })).v;
  } catch {
    return undefined;
  }
}
