// Una copia de todo, cada día, en el espacio privado de la app. Quedan las últimas siete.
import { daIgual } from './calma';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { PRACTICA } from './datos';
import { platform } from './plataforma';
import { textoRespaldo } from './respaldo';
import { guardarArchivo } from './plataforma';

export interface Copia {
  nombre: string;
  at: number;
  peso: number;
}
const DIR = 'copias',
  hoy = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
export async function copias(): Promise<Copia[]> {
  if (platform !== 'android') return [];
  try {
    return (await Filesystem.readdir({ path: DIR, directory: Directory.Data })).files
      .filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f.name))
      .map((f) => ({ nombre: f.name, at: f.mtime ?? Date.parse(f.name.slice(0, 10)), peso: f.size }))
      .sort((a, b) => (a.nombre < b.nombre ? 1 : -1));
  } catch {
    return [];
  }
}
/** Se escribe con otro nombre y se cambia al final: si se apaga a la mitad, la copia anterior sigue buena. */
export async function hacerCopia(ya = false) {
  if (platform !== 'android' || PRACTICA) return;
  const n = `${hoy()}.json`,
    l = await copias();
  if (!ya && l.some((c) => c.nombre === n)) return;
  const p = { directory: Directory.Data };
  await Filesystem.writeFile({ ...p, path: `${DIR}/nueva.tmp`, data: await textoRespaldo(false), encoding: Encoding.UTF8, recursive: true });
  await Filesystem.deleteFile({ ...p, path: `${DIR}/${n}` }).catch(daIgual);
  await Filesystem.rename({ from: `${DIR}/nueva.tmp`, to: `${DIR}/${n}`, ...p });
  for (const v of (await copias()).slice(7)) await Filesystem.deleteFile({ ...p, path: `${DIR}/${v.nombre}` }).catch(daIgual);
}
export async function sacarCopia(c: Copia) {
  const { data } = await Filesystem.readFile({ path: `${DIR}/${c.nombre}`, directory: Directory.Data, encoding: Encoding.UTF8 });
  await guardarArchivo(`prenzao-copia-${c.nombre}`, String(data), 'application/json');
}
