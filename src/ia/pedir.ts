// Hablar con la IA del servidor. Va por la misma puerta que los equipos: sin credencial no contesta.
import { bajar, frase, verdad } from '../nucleo/redaccion';
import { PRACTICA } from '../nucleo/datos';
import { motor } from '../nucleo/sync/estado';
import { llano } from '../nucleo/texto';

const pedir = async (b: object) => (PRACTICA ? null : ((await (await motor()).sala<{ r: string }>('ia', b, 25_000))?.r ?? null));
export const preguntar = (t: string, datos: string, ayuda: string) => pedir({ que: 'ayuda', t, datos, ayuda });

const PROHIBIDO =
  /delicios|exquisit|\bric[oa]s?\b|el mejor|la mejor|[uú]nic|incre[ií]ble|experiencia|explosi[oó]n|fusi[oó]n|artesanal|caser|saludable|no es solo/i;
/** La IA propone y aquí se revisa: lo que nombre un ingrediente que el plato no lleva se bota. */
export async function masIdeas(nombre: string, ing: string[], cat: string, vuelta: number): Promise<string[]> {
  const r = await pedir({
    que: 'carta',
    t: `Plato: ${nombre}. Tipo: ${cat}. Ingredientes: ${ing.map(bajar).join(', ')}. Propuesta número ${vuelta}, distinta a las anteriores.`,
  });
  if (!r) return [];
  const tiene = llano(`${ing.join(' ')} ${nombre}`),
    COMIDA = [
      'pollo',
      'res',
      'cerdo',
      'tocineta',
      'chorizo',
      'jamon',
      'queso',
      'mozzarella',
      'cheddar',
      'tomate',
      'lechuga',
      'cebolla',
      'piña',
      'maiz',
      'ajo',
      'bbq',
      'teriyaki',
      'huevo',
      'platano',
      'maduro',
      'champiñon',
      'jalapeño',
      'aguacate',
      'guacamole',
      'hogao',
      'papa',
      'pimenton',
      'pepinillo',
      'mostaza',
      'miel',
      'limon',
      'cilantro',
      'salami',
      'pernil',
    ].map(llano);
  return r
    .split('\n')
    .map((x) =>
      x
        .replace(/^[\s\d.)•-]+/, '')
        .replace(/^["«]|["»]$/g, '')
        .trim(),
    )
    .filter((x) => {
      const k = llano(x);
      return (
        x.length >= 20 &&
        x.length <= 95 &&
        !PROHIBIDO.test(x) &&
        verdad(x, ing, nombre) &&
        COMIDA.every((c) => !new RegExp(`\\b${c}`).test(k) || tiene.includes(c))
      );
    })
    .map((x) => frase(x))
    .slice(0, 4);
}
