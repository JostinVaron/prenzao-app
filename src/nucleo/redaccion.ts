// Corrector y consejero de la carta. Trabaja en el celular, sin internet y al instante.
// Corrige lo que está mal escrito (tildes, comas, «de» que faltan) y propone cómo contarlo mejor.
//
// Por qué así: en 137.842 decisiones en cinco comedores, los nombres centrados en el sabor subieron la elección 14 %
// frente a los básicos (Turnwald y otros, Psychological Science, 2019). El efecto dependió de que el plato sí supiera bien,
// así que aquí solo se propone lo que es cierto: lo que es un DATO (de res, ahumada, artesanal) pide confirmación.
import { llano } from './texto';

/** [forma correcta, sensaciones que le pegan, datos que habría que confirmar, alérgenos] */
type Ficha = [string, string[], string[], string[]];
const DIC: Ficha[] = [
  [
    'carne de res desmechada',
    ['Jugosa carne de res desmechada', 'Carne de res desmechada en su jugo'],
    ['Carne de res desmechada, cocinada a fuego lento'],
    [],
  ],
  ['carne desmechada', ['Jugosa carne desmechada'], ['Jugosa carne de res desmechada'], []],
  ['pollo desmechado', ['Jugoso pollo desmechado', 'Pollo desmechado bien jugoso'], ['Pechuga de pollo desmechada'], []],
  ['pechuga de pollo desmenuzada', ['Jugosa pechuga de pollo desmenuzada'], ['Pechuga de pollo a la plancha, desmenuzada'], []],
  ['pechuga de pollo', ['Jugosa pechuga de pollo'], ['Pechuga de pollo a la plancha'], []],
  ['pechuga', ['Jugosa pechuga'], ['Pechuga de pollo a la plancha'], []],
  ['pollo', ['Pollo jugoso'], ['Pechuga de pollo desmechada', 'Pollo a la plancha'], []],
  ['carne de hamburguesa', ['Jugosa carne de hamburguesa'], ['Carne de res a la plancha'], []],
  ['carne artesanal', ['Jugosa carne artesanal'], ['Carne de res artesanal, a la plancha'], []],
  ['carne', ['Carne jugosa'], ['Carne de res a la plancha'], []],
  ['pernil de cerdo ahumado', ['Jugoso pernil de cerdo ahumado', 'Láminas de pernil de cerdo ahumado'], [], []],
  ['pernil', ['Jugoso pernil'], ['Pernil de cerdo ahumado'], []],
  ['jamón de cerdo', ['Jamón de cerdo doradito'], [], []],
  ['jamón de cordero', [], [], []],
  ['jamón', ['Jamón doradito'], ['Jamón de cerdo'], []],
  ['mortadela', [], [], []],
  ['salami', [], [], []],
  ['tocineta', ['Tocineta crocante'], ['Tocineta ahumada crocante'], []],
  ['chorizo mexicano', ['Chorizo mexicano con su picante'], [], []],
  ['chorizo cóctel', ['Chorizo cóctel dorado'], [], []],
  ['chorizo', ['Chorizo dorado'], [], []],
  ['salchicha americana', ['Salchicha americana dorada'], [], []],
  ['salchicha', ['Salchicha dorada'], ['Salchicha americana'], []],
  ['seitán', ['Seitán dorado'], ['Seitán dorado a la plancha'], ['gluten', 'soya']],
  ['queso mozzarella', ['Mozzarella derretida', 'Mozzarella que se estira'], ['Doble mozzarella derretida'], ['leche']],
  ['queso cheddar', ['Cheddar derretido'], [], ['leche']],
  ['queso costeño', ['Queso costeño rallado'], ['Queso costeño asado'], ['leche']],
  ['queso', ['Queso derretido'], ['Queso mozzarella derretido'], ['leche']],
  ['huevo de codorniz', ['Huevitos de codorniz'], [], ['huevo']],
  ['huevo frito', ['Huevo frito de yema blandita'], [], ['huevo']],
  ['huevo', [], ['Huevo frito'], ['huevo']],
  ['champiñones', ['Champiñones dorados'], ['Champiñones salteados en salsa cremosa'], []],
  ['cebolla caramelizada', ['Cebolla caramelizada, dulcecita'], [], []],
  ['cebolla con pimentón', ['Cebolla y pimentón salteados'], [], []],
  ['cebolla y pimentón salteados', [], [], []],
  ['cebolla', ['Cebolla fresca'], ['Cebolla caramelizada', 'Cebolla grillé'], []],
  ['pimentón', ['Pimentón salteado'], [], []],
  ['jalapeños', ['Jalapeños que pican sabroso'], [], []],
  ['maíz tierno', ['Maíz tierno, dulcecito'], ['Maíz tierno a la plancha'], []],
  ['maíz', ['Maíz tierno'], [], []],
  ['plátano maduro', ['Tajadas de maduro'], ['Plátano maduro frito'], []],
  ['platanito maduro', ['Tajadas de maduro'], [], []],
  ['patacón', ['Patacón crocante'], [], []],
  ['piña en trozos', ['Trozos de piña jugosa'], ['Piña caramelizada'], []],
  ['piña', ['Piña jugosa'], ['Piña caramelizada'], []],
  ['lechuga', ['Lechuga fresca', 'Lechuga crujiente'], [], []],
  ['tomate', ['Tomate fresco', 'Rodajas de tomate'], [], []],
  ['vegetales', ['Vegetales frescos'], [], []],
  ['hogao', ['Hogao'], ['Hogao hecho en casa'], []],
  ['guacamole', ['Guacamole cremoso'], ['Guacamole hecho en casa'], []],
  ['papa francesa', ['Papas a la francesa, doradas y crocantes'], [], []],
  ['papas a la francesa', ['Papas a la francesa, doradas y crocantes'], [], []],
  ['papa chip', ['Papita chip crocante'], [], []],
  ['papita chip', ['Papita chip crocante'], [], []],
  ['ripio', ['Ripio crocante'], [], []],
  ['salsa de ajo', ['Salsa de ajo cremosa', 'Nuestra salsa de ajo'], ['Salsa de ajo hecha en casa'], ['huevo', 'leche']],
  ['salsa BBQ', ['Salsa BBQ ahumadita'], [], []],
  ['salsa teriyaki', ['Teriyaki dulce y brillante'], [], ['soya', 'gluten']],
  ['salsa tártara', [], [], ['huevo']],
  ['salsa rosada', [], [], ['huevo']],
  ['salsa de piña', [], [], []],
  ['salsas de la casa', [], [], []],
  ['salsas', ['Nuestras salsas'], ['Salsas de la casa'], []],
  ['pan bimbo', [], ['Pan'], ['gluten']],
  ['pan artesanal', [], ['Pan artesanal recién tostado'], ['gluten']],
  ['pan brioche', ['Pan brioche tostadito'], [], ['gluten', 'leche', 'huevo']],
  ['pan', ['Pan tostadito'], [], ['gluten']],
  ['BBQ', ['Salsa BBQ'], [], []],
  ['mostaza', [], [], ['mostaza']],
  ['maní', [], [], ['maní']],
];
const FICHA = new Map(DIC.map((f) => [llano(f[0]), f]));
const CLAVES = [...FICHA.keys()].sort((a, b) => b.length - a.length);

// Palabras que en una carta casi siempre pierden su tilde o llegan mal escritas
const BIEN = (
  'jamón,pimentón,champiñón,champiñones,limón,maíz,plátano,platanito,piña,jalapeño,jalapeños,seitán,patacón,patacones,cóctel,azúcar,maní,ají,porción,opción,elección,rápido,crujiente,crocante,tocineta,mozzarella,desmechada,desmechado,desmenuzada,desmenuzado,hamburguesa,teriyaki,' +
  'lechuga,tomate,cebolla,salchicha,chorizo,codorniz,salteado,salteados,caramelizada,caramelizado,ahumado,ahumada,pechuga,pollo,carne,queso,salsa,pernil,mortadela,salami,brioche,francesa,mexicano,americana,costeño,artesanal,guacamole,hogao,cheddar,champaña,jugosa,jugoso,cremosa,cremoso,derretido,derretida,' +
  'dorado,dorada,plancha,también,más,además,después,así,aquí,allí,está,están,través,según,único,única,típico,típica,clásico,clásica,exótico,exótica,auténtico,auténtica,fácil,difícil,frágil,sándwich,sándwiches,menú,café,té,sazón,corazón,pasión,combinación,preparación,presentación,tradición,adición,adicional,natural,naturales,vegetales,trozos,gaseosa,limonada,porciones,prenzao,prenzaos,Postobón,Bogotá,Colombia,bebida,refrescante,brócoli,orégano,cilantro,perejil,parmesano,espárragos,rábano,apio,ajo,huevo,pruébalo,pruébala,pídelo,pídela,ármalo,ármala,tierno,maduro,frito,frita,fresco,fresca,frescos,frescas'
).split(',');
const PALABRA = new Map(BIEN.map((p) => [llano(p), p]));
const LARGAS = [...PALABRA.keys()].filter((p) => p.length >= 6);
const PROPIOS: [RegExp, string][] = [
  [/\bbbq\b/gi, 'BBQ'],
  [/\bpostob[oó]n\b/gi, 'Postobón'],
  [/\bcoca[ -]?cola\b/gi, 'Coca-Cola'],
  [/\bbre[ -]?b\b/gi, 'Bre-B'],
  [/\bbogot[aá]\b/gi, 'Bogotá'],
];
const QUIT = /\b(gram|grm)\b\.?/gi;

export function distancia(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...c) > max) return max + 1;
    p = c;
  }
  return p[b.length];
}
/** Una palabra suelta: le pone la tilde, o la arregla si le falta o le sobra una letra. Lo que no conoce lo deja quieto. */
export function palabra(w: string): string {
  const k = llano(w);
  if (!/^[a-zñ]+$/i.test(k)) return w;
  const ya = PALABRA.get(k);
  if (ya) return conCaja(w, ya);
  if (/[cs]ion$/.test(k) && !/ó/.test(w)) return conCaja(w, `${w.toLowerCase().slice(0, -2)}ón`);
  if (k.length < 6) return w;
  let mejor = '',
    d = 3,
    dos = false;
  for (const p of LARGAS) {
    const x = distancia(k, p, k.length >= 9 ? 2 : 1);
    if (x < d) {
      d = x;
      mejor = p;
      dos = false;
    } else if (x === d) dos = true;
  }
  // plurales y géneros válidos no son errores: «jugosos», «quesos»
  if (
    !mejor ||
    dos ||
    d > (k.length >= 9 ? 2 : 1) ||
    k === `${mejor}s` ||
    `${k}s` === mejor ||
    k.slice(0, -1) === mejor.slice(0, -1) ||
    k.replace(/s$/, '').slice(0, -1) === mejor.replace(/s$/, '').slice(0, -1)
  )
    return w;
  return conCaja(w, PALABRA.get(mejor)!);
}
const conCaja = (de: string, a: string) =>
  de === de.toUpperCase() && de.length > 1 ? a.toUpperCase() : /^[A-ZÁÉÍÓÚÑ]/.test(de) ? a[0].toUpperCase() + a.slice(1) : a;
const palabras = (t: string) => t.replace(/[\p{L}]+/gu, palabra);
const mayus = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const propios = (t: string) => PROPIOS.reduce((a, [r, x]) => a.replace(r, x), t);

/** Si en un mismo pedazo hay dos ingredientes pegados («mozzarella lechuga»), los separa. */
function despegar(t: string): string[] {
  const out: string[] = [];
  let resto = t.trim();
  for (let vueltas = 0; resto && vueltas < 8; vueltas++) {
    const k = llano(resto);
    // adjetivo inicial + ingrediente conocido, y lo que siga
    const ini = CLAVES.find((c) =>
      new RegExp(
        `^(?:(?:\\d+ ?(?:g|gramos)(?: de)? |delicios[oa]s? |jugos[oa]s? |cremos[oa]s? |rodajas de |trozos de |trocitos de |doble |nuestras? )*)${c}(?=$| )`,
      ).test(k),
    );
    if (!ini) {
      out.push(resto);
      break;
    }
    const fin = k.indexOf(ini) + ini.length,
      sigue = resto.slice(fin).trim(),
      ks = llano(sigue);
    if (!sigue) {
      out.push(resto);
      break;
    }
    // lo que sigue también es un ingrediente completo → faltaba la coma
    if (CLAVES.some((c) => (c.length > 3 || c === 'pan') && new RegExp(`^(?:jugos[oa] |delicios[oa] )?${c}(?=$| )`).test(ks))) {
      out.push(resto.slice(0, fin).trim());
      resto = sigue;
      continue;
    }
    out.push(resto);
    break;
  }
  return out;
}
const FRASES: [RegExp, string][] = [
  [/\bjam[oó]n (cerdo|cordero|pavo|pollo)\b/gi, 'jamón de $1'],
  [/\bhuevos? codorni(z|ces)\b/gi, 'huevo de codorniz'],
  [/\bqueso (blanco )?mozarella\b/gi, 'queso mozzarella'],
  [/\bsalsa (ajo|piña|tomate)\b/gi, 'salsa de $1'],
  [/(\d+) ?(gramos|grs?|gm)\b\.?/gi, '$1 g'],
  [/\bcebolla y piment[oó]n salteados?\b/gi, 'cebolla y pimentón salteados'],
  [/\bsalteado de verduras cebolla y piment[oó]n\b/gi, 'cebolla y pimentón salteados'],
  [/\bpapa(s?) francesas?\b/gi, 'papas a la francesa'],
  [/\bm[aá]s gaseosa\b/gi, 'y gaseosa'],
];
const JUNTOS = /\b(cebolla y piment[oó]n salteados|postob[oó]n o coca-cola|papas? .{0,30} y gaseosa.*)$/i;

/** «Lechuga queso mazarella y salsa de ajo.» → ['Lechuga', 'Queso mozzarella', 'Salsa de ajo'] */
export function ingredientes(t: string): string[] {
  let s = propios(palabras(t.replace(/\s+/g, ' ').replace(QUIT, ' ').trim()));
  for (const [r, x] of FRASES) s = s.replace(r, x);
  s = s.replace(/\s+/g, ' ').replace(/\s*[.;]+\s*$/, '');
  const guarda: string[] = [];
  s = s.replace(/cebolla y pimentón salteados|Postobón o Coca-Cola/gi, (m) => {
    guarda.push(m);
    return `§${guarda.length - 1}§`;
  });
  // «dorado y crujiente» y «pollo y res desmechados» son una sola cosa: ahí la «y» no separa
  const l = s
    .split(
      /\s*[,;+]\s*|\s+[ye]\s+(?!(?:crocant|crujient|dorad|jugos|cremos|bien |fresc|crocan)\p{L}*|\p{L}+ (?:desmechados|salteados|caramelizados|jugosos|fritos|fundidos)\b)(?=[\p{L}§])/u,
    )
    .map((x) =>
      x
        .replace(/§(\d)§/g, (_, i) => guarda[+i])
        .replace(/^(con|y)\s+/i, '')
        .trim(),
    )
    .filter(Boolean);
  const out: string[] = [];
  for (const x of l)
    for (const y of JUNTOS.test(x) ? [x] : despegar(x)) {
      const z = mayus(propios(y.replace(/^[A-ZÁÉÍÓÚÑ]/, (c) => c.toLowerCase()).replace(/ (Con|De|En|La|Y)\b/g, (m) => m.toLowerCase())));
      if (z.length > 1 && !out.some((q) => llano(q) === llano(z))) out.push(z);
    }
  return out;
}
export const texto = (l: string[]) =>
  l.length < 2
    ? l.join('')
    : `${mayus(
        l
          .slice(0, -1)
          .map((x, i) => (i ? bajar(x) : x))
          .join(', '),
      )} y ${bajar(l[l.length - 1])}`;
export const bajar = (x: string) => (/^(BBQ|Coca|Postob)/.test(x) ? x : x[0].toLowerCase() + x.slice(1));

/** Para frases libres: tildes, mayúscula al empezar, un solo espacio, signos que abren y punto final. */
export function frase(t: string): string {
  let s = propios(palabras(t.replace(/\s+/g, ' ').trim()))
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=[^\s\d])/g, '$1 ')
    .replace(/([!?.])\1+/g, '$1');
  if (!s) return '';
  s = s
    .replace(/(^|[.!?] )([^¡.!?]+)!/g, (m, a, b) => (b.includes('¡') ? m : `${a}¡${b}!`))
    .replace(/(^|[.!?] )([^¿.!?]+)\?/g, (m, a, b) => (b.includes('¿') ? m : `${a}¿${b}?`));
  s = s.replace(/(^[¡¿]?|[.!?] [¡¿]?)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}
export const nombre = (t: string) => mayus(propios(palabras(t.replace(/\s+/g, ' ').trim())));

// ------------------------------------------------------------------ provocar sin mentir
export interface Idea {
  t: string;
  dato?: boolean;
  /** el dato exacto que hay que confirmar */ por?: string;
}
const SENTIDO = /\b(jugos|crocant|crujient|derretid|cremos|dorad|fresc|dulcecit|tostadit|blandit|sabros|ahumadit|que se estira)/i;
export const provoca = (x: string) => SENTIDO.test(x);
/** Cómo contar un ingrediente para que se antoje. Lo que afirma algo nuevo va marcado para confirmarlo. */
export function ideas(x: string): Idea[] {
  const k = llano(x).replace(/^(?:\d+ ?g de |delicios[oa]s? |jugos[oa]s? |cremos[oa]s? )+/, ''),
    f = FICHA.get(k) ?? DIC.find((d) => k.startsWith(`${llano(d[0])} `) || k === llano(d[0]).replace(/s$/, ''));
  const g = x.match(/^\d+ ?g de /)?.[0] ?? '';
  if (!f) return [];
  const pon = (t: string) => (g ? g + bajar(t) : t);
  return [...f[1].map((t) => ({ t: pon(t) })), ...f[2].map((t) => ({ t: pon(t), dato: true, por: nuevo(x, t) }))]
    .filter((i) => llano(i.t) !== llano(x))
    .slice(0, 4);
}
/** El nombre corto que lee la cocina: «Mozzarella que se estira» → «Queso mozzarella». */
export function corto(x: string): string {
  const k = ` ${llano(x)} `;
  if (/mozzarella/.test(k)) return 'Queso mozzarella';
  if (/cheddar/.test(k)) return 'Queso cheddar';
  if (/cebolla y pimenton/.test(k)) return 'Cebolla con pimentón';
  if (/tajadas de maduro|platanitos? maduro|platano maduro/.test(k)) return 'Plátano maduro';
  if (/^ (salsa )?bbq /.test(k)) return 'Salsa BBQ';
  if (/huevitos? de codorniz/.test(k)) return 'Huevo de codorniz';
  if (/^ teriyaki/.test(k)) return 'Salsa teriyaki';
  const c = CLAVES.find((y) => k.includes(` ${y} `) || k.includes(` ${y}s `));
  return c ? mayus(FICHA.get(c)![0]) : x;
}
const nuevo = (de: string, a: string) => {
  const y = new Set(llano(de).split(/\W+/));
  return a
    .split(/\s+/)
    .filter((w) => !SENTIDO.test(w) && !y.has(llano(w).replace(/\W/g, '')))
    .join(' ')
    .replace(/^(a|en|y) (?=\S+$)/, '');
};

const PROTE = /carne|pollo|pechuga|pernil|jam[oó]n|chorizo|salchicha|tocineta|seit[aá]n|mortadela/i,
  QUESO = /queso|mozzarella|cheddar/i,
  SALSA = /salsa|bbq|teriyaki|hogao|guacamole/i;
const EN: Record<string, string> = {
  prenzados: 'en pan prenzao',
  hamburguesas: 'en pan suave',
  hotdogs: 'en pan suave',
  salchipapas: 'sobre papas a la francesa',
  patacones: 'sobre patacón crocante',
  mazorcada: 'en su mazorcada',
};
/** Tres maneras de presentar el plato, hechas solo con lo que de verdad lleva. */
export function presentar(ing: string[], cat = ''): string[] {
  const p = ing.filter((x) => PROTE.test(x)),
    q = ing.find((x) => QUESO.test(x)),
    s = ing.filter((x) => SALSA.test(x) && !/^salsas$/i.test(x)),
    o = ing.filter((x) => !PROTE.test(x) && !QUESO.test(x) && !SALSA.test(x) && !/^pan\b/i.test(x));
  const sabor = (x: string) => bajar(ideas(x).find((i) => !i.dato)?.t ?? x),
    en = EN[cat] ?? '',
    l: string[] = [];
  const queso = q
    ? /cheddar/i.test(q)
      ? 'cheddar derretido'
      : /coste/i.test(q)
        ? 'queso costeño'
        : /mozz/i.test(q)
          ? 'mozzarella derretida'
          : 'queso derretido'
    : '';
  if (p.length) l.push([`${sabor(p[0])}${queso ? ` y ${queso}` : ''}`, en].filter(Boolean).join(', '));
  if (p.length > 1) l.push(`${bajar(p[0])} y ${bajar(p[1])}${s[0] ? `, con ${sabor(s[0])}` : ''}`);
  else if (p[0] && s[0]) l.push(`${sabor(p[0])} con ${bajar(s[0])}${o[0] ? ` y ${bajar(o[0])}` : ''}`);
  if (queso && (s[0] || o[0]))
    l.push(
      `${queso === 'mozzarella derretida' ? 'mozzarella que se estira' : queso} con ${[o[0], s[0]]
        .filter(Boolean)
        .map((x) => bajar(x!))
        .join(' y ')}`,
    );
  if (!l.length && ing.length) l.push(texto(ing.slice(0, 3)));
  return [...new Set(l.map((x) => frase(x)))].slice(0, 3);
}
/** Lo que se nota al leerlo como cliente. Vacío = quedó bien. */
export function revisar(p: { nombre: string; frase?: string; ing: string[] }): string[] {
  const a: string[] = [],
    n = p.ing.filter(provoca).length;
  if (p.frase && p.frase.length > 90) a.push(`La frase tiene ${p.frase.length} letras. Con más de 90 no se lee completa en un celular`);
  if (n > 3) a.push('Hay muchos adjetivos seguidos: cuando todo es jugoso, nada lo es. Deja los dos mejores');
  if (
    /\b(el mejor|la mejor|n[uú]mero uno|inigualable|incre[ií]ble|100 ?%|saludable|sin conservantes|light)\b/i.test(
      `${p.frase ?? ''} ${p.ing.join(' ')}`,
    )
  )
    a.push('Eso habría que poder probarlo. La ley pide que la publicidad sea verdad: mejor cuenta a qué sabe');
  if (/\b(delicios|ric[oa]s?\b|exquisit|espectacular)/i.test(`${p.frase ?? ''} ${p.ing.join(' ')}`))
    a.push('«Delicioso» no dice a qué sabe. Funciona más algo que se pueda imaginar: derretido, crocante, jugoso');
  if (/prenzad/i.test(`${p.nombre} ${p.frase ?? ''} ${p.ing.join(' ')}`)) a.push('Se escribe «prenzao»');
  const pan = p.ing.find((x) => /bimbo/i.test(x));
  if (pan) a.push('Nombra una marca ajena (Bimbo). Si no tienes permiso, escribe solo «pan»');
  return a;
}
export const ALERGENOS = ['gluten', 'leche', 'huevo', 'soya', 'maní', 'mostaza', 'pescado', 'nueces'];
/** Lo que seguramente contiene, según los ingredientes. Es una propuesta: la confirma quien cocina. */
export function alergenos(ing: string[], cat = ''): string[] {
  const s = new Set<string>(['prenzados', 'hamburguesas', 'hotdogs'].includes(cat) ? ['gluten'] : []);
  for (const x of ing) {
    const k = llano(x);
    for (const f of DIC) if (f[3].length && new RegExp(`\\b${llano(f[0])}\\b`).test(k)) f[3].forEach((a) => s.add(a));
    if (/mozzarella|cheddar/.test(k)) s.add('leche');
  }
  return ALERGENOS.filter((a) => s.has(a));
}
/** Para el teclado: lo que ya existe en la carta y empieza parecido. */
export function completar(t: string, usados: string[]): string[] {
  const k = llano(t.trim());
  if (k.length < 2) return [];
  const l = [...new Set([...usados, ...DIC.map((f) => mayus(f[0]))])];
  return l
    .filter((x) => {
      const y = llano(x);
      return y !== k && (y.startsWith(k) || y.includes(` ${k}`));
    })
    .sort((a, b) => a.length - b.length)
    .slice(0, 4);
}

// A qué comida le cabe cada palabra. Con «tiene» va si el plato ya lo dice: es una preparación, no un gusto.
const CABE: [RegExp, RegExp | 'tiene'][] = [
  [/dorad/, /jamon|chorizo|salchicha|tocineta|seitan|champinon|papa|pan\b|patacon|tajada/],
  [/crocan|crujien/, /tocineta|papa|patacon|lechuga|ripio|cebolla|pan\b/],
  [/derretid|fundid|se estira/, /queso|mozzarella|cheddar/],
  [/jugos/, /carne|res\b|pollo|pechuga|pernil|cerdo|pina|tomate|salchicha|chorizo/],
  [/cremos/, /salsa|guacamole|queso|mozzarella|cheddar|ajo\b/],
  [/dulce/, /pina|teriyaki|cebolla|maiz|maduro|platano|bbq/],
  [/picant|\bpica/, /jalapeno|mexican/],
  [/brillant/, /teriyaki|bbq|salsa/],
  [/fresc/, /lechuga|tomate|vegetal|cebolla|guacamole|pina|limon/],
  [/ahumad|asad|frit|salteado|caramelizad|horne|parrilla|carbon|plancha|marinad|fuego|desmechad|desmenuzad|rallad|molid/, 'tiene'],
];
const COMIDAS = new RegExp(CABE.flatMap(([, a]) => (a === 'tiene' ? [] : a.source)).join('|'));
/** Lo que escribe la IA solo pasa si cada palabra le cabe a la comida que acompaña: un «tomate dorado» no existe en la plancha. */
export function verdad(texto: string, ing: string[], nom = ''): boolean {
  const todo = llano(`${ing.join(' , ')} , ${nom}`),
    trozos: string[] = [];
  for (const x of llano(texto).split(/[,.;:]|\b(?:y|e|con(?! su\b)|junto a|sobre|en|entre|mas|bajo|bañad[oa]s?)\b/))
    // «papas a la francesa, doradas y crocantes»: lo que no nombra comida describe a la anterior
    if (trozos.length && !COMIDAS.test(x)) trozos[trozos.length - 1] += ` ${x}`;
    else trozos.push(x);
  return trozos.every((x) => CABE.every(([w, a]) => !w.test(x) || (a === 'tiene' ? todo.includes(x.match(w)![0]) : a.test(x))));
}
