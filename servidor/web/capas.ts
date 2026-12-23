// El sándwich ilustrado. Cada ingrediente es una capa dibujada con la paleta de Prenzao y sus tonos.
// Se usa en la página (armar el plato), en los panfletos y en la animación.
const N = '#e65404', E = '#30261d', A = '#efdbb4', P = '#f7f0e2', D = '#e1a526', V = '#006939';
const N2 = '#b84303', E2 = '#4d3a2a', E3 = '#6b4a30', D2 = '#c4871a', D3 = '#f0c25c', V2 = '#2e8a55', V3 = '#7fb573', PAN = '#d28a2e', PAN2 = '#b46d1e', PAN3 = '#e6ab55', ROSA = '#f0a07c', ROSA2 = '#df835c', A2 = '#dcc08e';
export const ANCHO = 340;
export type Tipo = 'lechuga' | 'tomate' | 'queso' | 'carne' | 'desmechada' | 'pollo' | 'jamon' | 'tocineta' | 'chorizo' | 'salchicha' | 'maiz' | 'pina' | 'platano' | 'papita' | 'papas' | 'huevo' | 'champi' | 'cebolla' | 'pimenton' | 'jalapeno' | 'ajo' | 'bbq' | 'salsa' | 'patacon' | 'mazorca';
/** alto dibujado y cuánto se mete debajo de la capa de arriba */
export const MEDIDA: Record<Tipo | 'arriba' | 'arribaH' | 'abajo' | 'abajoH' | 'bandeja', [alto: number, tapa: number]> = {
  arriba: [84, 10], arribaH: [122, 12], abajo: [58, 0], abajoH: [54, 0], bandeja: [34, 0],
  lechuga: [38, 12], tomate: [30, 9], queso: [44, 22], carne: [46, 10], desmechada: [44, 12], pollo: [44, 12], jamon: [32, 11], tocineta: [32, 11], chorizo: [38, 11], salchicha: [44, 12], maiz: [32, 11], pina: [32, 11], platano: [36, 12], papita: [36, 13], papas: [60, 16], huevo: [44, 13], champi: [36, 12], cebolla: [28, 11], pimenton: [30, 11], jalapeno: [32, 11], ajo: [42, 24], bbq: [42, 24], salsa: [42, 24], patacon: [42, 8], mazorca: [44, 12],
};
/** Qué se dibuja para cada nombre del menú. Lo que no reconoce no se inventa: sale como salsa neutra solo si es salsa. */
const CUAL: [RegExp, Tipo][] = [
  [/bbq|barbacoa|teriyaki/i, 'bbq'], [/ajo/i, 'ajo'], [/salsa/i, 'salsa'], [/papita|chip|ripio/i, 'papita'], [/papa/i, 'papas'], [/patac[oó]n/i, 'patacon'], [/mazorca/i, 'mazorca'], [/ma[ií]z/i, 'maiz'], [/pi[nñ]a/i, 'pina'], [/pl[aá]tano|maduro/i, 'platano'],
  [/queso|mozzarella/i, 'queso'], [/lechuga/i, 'lechuga'], [/jalape/i, 'jalapeno'], [/piment|verdura|vegetal/i, 'pimenton'], [/cebolla/i, 'cebolla'], [/tomate/i, 'tomate'], [/champi/i, 'champi'], [/huevo/i, 'huevo'],
  [/tocineta/i, 'tocineta'], [/salchicha/i, 'salchicha'], [/chorizo|butifarra/i, 'chorizo'], [/jam[oó]n|pernil|mortadela|salami|serrano/i, 'jamon'], [/pollo|pechuga/i, 'pollo'], [/desmechada|mechada/i, 'desmechada'], [/carne|res\b|seit[aá]n/i, 'carne'],
];
export const tipoDe = (n: string): Tipo | null => (CUAL.find(([r]) => r.test(n))?.[1] ?? null);
/** De abajo hacia arriba, como se arma de verdad. */
export const ORDEN: Tipo[] = ['patacon', 'papas', 'mazorca', 'lechuga', 'tomate', 'cebolla', 'pimenton', 'carne', 'salchicha', 'desmechada', 'pollo', 'jamon', 'chorizo', 'tocineta', 'champi', 'maiz', 'platano', 'pina', 'jalapeno', 'queso', 'papita', 'huevo', 'bbq', 'salsa', 'ajo'];

const azar = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const f = (n: number) => n.toFixed(1).replace(/\.0$/, '');
const path = (d: string, c: string, x = '') => `<path d="${d}" fill="${c}"${x}/>`;
const rect = (x: number, y: number, w: number, h: number, r: number, c: string, g = 0) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${c}"${g ? ` transform="rotate(${f(g)} ${f(x + w / 2)} ${f(y + h / 2)})"` : ''}/>`;
const oval = (x: number, y: number, a: number, b: number, c: string, g = 0) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(a)}" ry="${f(b)}" fill="${c}"${g ? ` transform="rotate(${f(g)} ${f(x)} ${f(y)})"` : ''}/>`;
const hebra = (x: number, y: number, l: number, g: number, a: number, c: string, b: number) => `<path d="M${f(x)} ${f(y)}q${f(l / 3)} ${f(-b)} ${f(l / 2)} 0t${f(l / 2)} ${f(b / 3)}" fill="none" stroke="${c}" stroke-width="${a}" stroke-linecap="round" transform="rotate(${f(g)} ${f(x)} ${f(y)})"/>`;

/** Borde ondulado de lado a lado: lechuga, jamón, tocineta. */
function onda(x0: number, x1: number, y: number, n: number, amp: number) { const p = (x1 - x0) / n; let d = ''; for (let i = 0; i < n; i++) d += `q${f(p / 2)} ${f(i % 2 ? -amp : amp)} ${f(p)} 0`; return { d, y }; }
function gotea(base: string, luz: string, s: number, borde?: string) {
  const r = azar(s); let d = 'M26 6Q30 0 44 1L296 1Q310 0 314 6L314 12', x = 314;
  while (x > 60) { const w = 15 + r() * 13, h = 6 + r() * 24, hueco = 12 + r() * 20; d += `L${f(x)} ${f(12 + h)}Q${f(x - w / 2)} ${f(12 + h + 11)} ${f(x - w)} ${f(12 + h)}L${f(x - w)} 17Q${f(x - w - hueco / 2)} 10 ${f(x - w - hueco)} 15`; x -= w + hueco; }
  d += 'L26 14Z';
  return path(d, base, borde ? ` stroke="${borde}" stroke-width="2" stroke-linejoin="round"` : '') + rect(48, 4, 150, 3.5, 2, luz) + rect(214, 4, 42, 3.5, 2, luz);
}
const montar = (n: number, s: number, g: (i: number, r: () => number) => string) => { const r = azar(s); let o = ''; for (let i = 0; i < n; i++) o += g(i, r); return o; };

export function dibujo(t: Tipo | 'arriba' | 'arribaH' | 'abajo' | 'abajoH' | 'bandeja'): string {
  switch (t) {
    case 'arriba': return path('M10 62C4 28 34 8 92 5C150 1 200 2 250 5C306 8 336 28 330 62C328 78 308 80 288 80L52 80C32 80 12 78 10 62Z', PAN) + path('M12 66C14 78 32 80 52 80L288 80C308 80 326 78 328 66C300 74 250 71 170 71C90 71 40 74 12 66Z', A) + path('M24 44C32 22 62 13 104 11C160 8 210 9 252 12C288 15 308 26 315 42C290 26 240 22 170 22C100 22 52 26 24 44Z', PAN3) + oval(96, 36, 34, 7, PAN2, -4).replace('/>', ' opacity=".45"/>') + oval(214, 41, 50, 8, PAN2, 2).replace('/>', ' opacity=".45"/>') + oval(276, 34, 16, 5, PAN2, 8).replace('/>', ' opacity=".45"/>') + oval(150, 50, 22, 4, PAN2).replace('/>', ' opacity=".35"/>');
    case 'arribaH': return path('M14 100C8 44 74 5 170 5C266 5 332 44 326 100C325 116 306 119 288 119L52 119C34 119 15 116 14 100Z', PAN) + path('M16 105C20 117 36 119 52 119L288 119C304 119 320 117 324 105C290 112 240 110 170 110C100 110 50 112 16 105Z', A) + path('M44 64C66 30 114 15 170 15C214 15 254 25 280 46C244 32 206 28 164 30C112 32 74 44 44 64Z', PAN3) + montar(15, 41, (i, r) => { const x = 62 + (i % 8) * 30 + r() * 12, y = 34 + (i > 7 ? 24 : 0) + Math.abs(x - 170) * .16 + r() * 8; return oval(x, y, 5.6, 3.3, P, -30 + r() * 60) + oval(x, y + 1.6, 4.6, 1.4, A2, 0); });
    case 'abajo': return path('M14 14C14 4 30 3 50 3L290 3C310 3 326 4 326 14C328 40 314 55 280 55L60 55C26 55 12 40 14 14Z', PAN) + path('M14 14C14 4 30 3 50 3L290 3C310 3 326 4 326 14C326 18 322 20 312 19C260 15 80 15 28 19C18 20 14 18 14 14Z', A) + path('M30 40C36 50 48 53 62 53L278 53C292 53 304 50 310 40C280 47 60 47 30 40Z', PAN2);
    case 'abajoH': return path('M18 12C18 4 34 3 52 3L288 3C306 3 322 4 322 12C322 40 304 51 272 51L68 51C36 51 18 40 18 12Z', PAN) + path('M18 12C18 4 34 3 52 3L288 3C306 3 322 4 322 12C322 17 316 18 306 17C260 14 80 14 34 17C24 18 18 17 18 12Z', A) + path('M36 38C44 48 56 49 70 49L270 49C284 49 296 48 304 38C270 44 70 44 36 38Z', PAN2);
    case 'bandeja': return path('M4 4L336 4C338 4 339 6 338 8L322 26C319 30 315 31 310 31L30 31C25 31 21 30 18 26L2 8C1 6 2 4 4 4Z', E) + path('M4 4L336 4C338 4 339 6 338 8L335 11L5 11L2 8C1 6 2 4 4 4Z', E3);
    case 'lechuga': { const a = onda(4, 336, 0, 13, 17); return path(`M4 10Q8 2 24 4L316 4Q332 2 336 10L336 19${onda(0, -332, 0, 13, 17).d}Z`, V2) + `<path d="M10 17${onda(0, 320, 0, 13, 13).d}" fill="none" stroke="${V3}" stroke-width="5" stroke-linecap="round"/>` + path(`M24 4L316 4Q300 10 280 8L60 8Q38 10 24 4Z`, V) + (a ? '' : ''); }
    case 'tomate': return [[18, 0], [122, -1.2], [226, .8]].map(([x, g]) => rect(x, 5, 98, 20, 10, N, g) + rect(x + 6, 9, 86, 4, 2, '#f58b4e', g) + [20, 46, 72].map((k) => oval(x + k, 18, 6, 2.6, D3)).join('')).join('');
    case 'queso': return path('M14 6C14 2 20 2 28 2L312 2C320 2 326 2 326 6L324 13L292 15L268 37C264 42 258 42 255 37L240 15L170 15L146 30C142 34 137 34 134 29L124 15L88 15L70 40C67 44 61 44 58 39L48 15L17 13Z', D) + path('M22 4L318 4Q322 6 318 8L22 8Q18 6 22 4Z', D3);
    case 'carne': return path('M16 24C14 8 34 5 60 5L280 5C306 5 326 8 324 24C326 40 302 43 280 43L60 43C38 43 14 40 16 24Z', E3) + path('M18 28C22 41 40 43 60 43L280 43C300 43 318 41 322 28C300 36 260 34 170 34C80 34 40 36 18 28Z', E) + montar(26, 9, (_, r) => oval(32 + r() * 276, 11 + r() * 17, 4 + r() * 6, 2.2 + r() * 1.6, r() > .5 ? '#8a6040' : E2, r() * 40 - 20));
    case 'desmechada': return path('M24 28Q20 10 50 12L290 12Q320 10 316 28Q316 40 290 38L50 38Q24 40 24 28Z', E2) + montar(58, 5, (i, r) => hebra(10 + (i % 29) * 9.4 + r() * 6, 10 + r() * 25, 34 + r() * 26, r() * 44 - 22, 4.6, [E3, E, '#8a5c38', E3][Math.floor(r() * 4)], 5 + r() * 5));
    case 'pollo': return path('M24 28Q20 10 50 12L290 12Q320 10 316 28Q316 40 290 38L50 38Q24 40 24 28Z', D2) + montar(58, 77, (i, r) => hebra(10 + (i % 29) * 9.4 + r() * 6, 10 + r() * 25, 32 + r() * 26, r() * 44 - 22, 4.8, [A, D3, '#e8c98a', D2, P][Math.floor(r() * 5)], 5 + r() * 5));
    case 'jamon': return path(`M12 8Q14 3 26 4L314 4Q326 3 328 8L328 18${onda(0, -316, 0, 9, 15).d}Z`, ROSA) + `<path d="M20 15${onda(0, 300, 0, 9, 12).d}" fill="none" stroke="${ROSA2}" stroke-width="3.5" stroke-linecap="round"/><path d="M26 7L300 7" stroke="${P}" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
    case 'tocineta': return `<g fill="none" stroke-linecap="round"><path d="M16 16${onda(0, 308, 0, 8, 17).d}" stroke="${N2}" stroke-width="15"/><path d="M16 14${onda(0, 308, 0, 8, 17).d}" stroke="${A}" stroke-width="3.6"/><path d="M16 20${onda(0, 308, 0, 8, 17).d}" stroke="${ROSA}" stroke-width="3"/></g>`;
    case 'chorizo': return montar(9, 21, (i, r) => { const x = 36 + i * 33.5, y = 19 + r() * 3; return oval(x, y, 19, 15, N2, r() * 20) + oval(x - 1, y - 1.5, 15.5, 11.5, '#cf5a1c', r() * 20) + [-6, 2, 7].map((k) => oval(x + k, y - 4 + r() * 8, 2.4, 1.8, ROSA)).join(''); });
    case 'salchicha': return rect(4, 6, 332, 33, 16.5, N2) + rect(8, 7, 324, 24, 12, '#d9561a') + rect(24, 11, 268, 5, 2.5, '#f08a55') + [70, 128, 186, 244].map((x) => `<path d="M${x} 13l14 18" stroke="${N2}" stroke-width="3.5" stroke-linecap="round"/>`).join('');
    case 'maiz': return montar(46, 13, (i, r) => { const x = 18 + (i % 23) * 13.6 + r() * 5, y = 10 + (i > 22 ? 11 : 0) + r() * 4; return rect(x, y - 5, 12.5, 11, 5, r() > .4 ? D : D3, r() * 50 - 25) + oval(x + 4.5, y - 2, 2.6, 1.6, P).replace('/>', ' opacity=".6"/>'); });
    case 'pina': return montar(15, 31, (i, r) => { const x = 14 + i * 21 + r() * 4, g = r() * 36 - 18; return rect(x, 6 + r() * 6, 22, 16, 4, D3, g) + rect(x + 3, 9 + r() * 6, 14, 3, 1.5, P, g).replace('/>', ' opacity=".55"/>'); });
    case 'platano': return montar(8, 17, (i, r) => { const x = 38 + i * 38, y = 18 + r() * 4, g = r() * 24 - 12; return oval(x, y, 24, 13, D2, g) + oval(x, y - 2, 20, 9.5, D, g) + oval(x - 4, y - 4, 9, 2.6, D3, g); });
    case 'papita': return montar(52, 3, (i, r) => rect(14 + (i % 26) * 11.6 + r() * 6, 14 + r() * 12, 27 + r() * 10, 4.4, 2.2, [D, D3, D2][Math.floor(r() * 3)], r() * 110 - 55));
    case 'papas': return montar(44, 19, (i, r) => { const x = 18 + (i % 22) * 12.6 + r() * 8, y = 18 + (i > 21 ? 14 : 0) + r() * 10, g = r() * 80 - 40, w = 46 + r() * 16; return rect(x - 8, y, w, 11, 3, D2, g) + rect(x - 8, y, w, 7, 3, r() > .5 ? D3 : D, g); });
    case 'huevo': return [52, 112, 172, 232, 292].map((x, i) => oval(x, 23, 24, 17, A2, i % 2 ? 8 : -8) + oval(x, 21, 23, 16, P, i % 2 ? 8 : -8) + oval(x + 1, 21, 11, 9.5, D) + oval(x - 2, 18, 4, 2.6, D3)).join('');
    case 'champi': return montar(9, 8, (i, r) => { const x = 34 + i * 34, g = r() * 50 - 25; return `<g transform="rotate(${f(g)} ${x} 18)">${path(`M${x - 18} 17C${x - 18} 4 ${x + 18} 4 ${x + 18} 17C${x + 18} 22 ${x + 8} 20 ${x + 6} 20L${x + 6} 29Q${x} 33 ${x - 6} 29L${x - 6} 20C${x - 8} 20 ${x - 18} 22 ${x - 18} 17Z`, A2)}${path(`M${x - 14} 16C${x - 13} 8 ${x + 13} 8 ${x + 14} 16C${x + 8} 18 ${x + 4} 16 ${x + 3} 20L${x + 3} 27L${x - 3} 27L${x - 3} 20C${x - 4} 16 ${x - 8} 18 ${x - 14} 16Z`, P)}</g>`; });
    case 'cebolla': return montar(10, 12, (i, r) => { const x = 14 + i * 31 + r() * 6, y = 20 + r() * 4; return `<path d="M${f(x)} ${f(y)}q17 -20 36 -1" fill="none" stroke="${ROSA2}" stroke-width="6.5" stroke-linecap="round"/><path d="M${f(x)} ${f(y)}q17 -20 36 -1" fill="none" stroke="${P}" stroke-width="3.6" stroke-linecap="round"/>`; });
    case 'pimenton': return montar(22, 23, (i, r) => { const c = i % 3 === 0 ? V2 : i % 3 === 1 ? N : D; return `<path d="M${f(14 + i * 13.4 + r() * 6)} ${f(20 + r() * 5)}q${f(12 + r() * 6)} ${f(-14 - r() * 6)} ${f(28 + r() * 8)} -1" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`; });
    case 'jalapeno': return montar(9, 6, (i, r) => { const x = 36 + i * 33.5, y = 17 + r() * 3; return oval(x, y, 16, 12, V, r() * 30) + oval(x, y, 11.5, 8, V3) + oval(x - 4, y - 1, 2.4, 1.8, P) + oval(x + 4, y + 2, 2.4, 1.8, P); });
    case 'ajo': return gotea(P, '#fffaf0', 5, A2);
    case 'bbq': return gotea('#5c2c12', '#a35a2c', 11);
    case 'salsa': return gotea(ROSA, P, 23);
    case 'patacon': return path('M8 22C4 8 26 10 40 6C70 2 110 8 150 4C200 1 250 8 290 5C316 6 336 10 332 22C336 36 310 38 290 37C240 42 190 36 150 39C110 41 70 37 44 38C24 38 4 36 8 22Z', D2) + path('M20 18C24 9 50 12 80 10C140 6 220 11 280 9C304 9 322 12 320 19C300 25 240 22 170 23C100 24 44 26 20 18Z', D) + montar(16, 44, (_, r) => oval(30 + r() * 280, 14 + r() * 16, 7 + r() * 7, 2.4, r() > .5 ? D3 : PAN2));
    case 'mazorca': return montar(66, 91, (i, r) => { const x = 14 + (i % 22) * 14 + r() * 5, y = 10 + Math.floor(i / 22) * 11 + r() * 4; return rect(x, y - 5, 13, 12, 5, r() > .4 ? D : D3, r() * 50 - 25) + oval(x + 4.5, y - 2, 2.6, 1.6, P).replace('/>', ' opacity=".6"/>'); });
  }
}
export const svg = (t: Parameters<typeof dibujo>[0]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${MEDIDA[t][0]}" preserveAspectRatio="none" aria-hidden="true">${dibujo(t)}</svg>`;
