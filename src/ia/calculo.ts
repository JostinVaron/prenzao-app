// La calculadora del ayudante. Lee como se escribe en Colombia: 45.000 es cuarenta y cinco mil, 1,5 es uno y medio, «15% de 80 mil».
// No usa eval: solo entiende números, signos y seis funciones.
import { llano } from '../nucleo/texto';

const FN: Record<string, (l: number[]) => number> = {
  redondear: ([x, a = 1]) => Math.round(x / a) * a,
  techo: ([x, a = 1]) => Math.ceil(x / a) * a,
  piso: ([x, a = 1]) => Math.floor(x / a) * a,
  min: (l) => Math.min(...l),
  max: (l) => Math.max(...l),
  suma: (l) => l.reduce((a, b) => a + b, 0),
  promedio: (l) => l.reduce((a, b) => a + b, 0) / l.length,
  raiz: ([x]) => Math.sqrt(x),
};
type Ficha = { n: number } | { s: string };
/** «1.234.567,5» → 1234567.5 · «1.500» → 1500 · «1.5» → 1.5 */
export function numero(t: string): number {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ''));
  return Number(t.replace(',', '.'));
}
function fichas(x: string): Ficha[] {
  const l: Ficha[] = [];
  let i = 0,
    dentro = 0;
  const abiertos: boolean[] = [];
  while (i < x.length) {
    const c = x[i];
    if (c === ' ' || c === '$') {
      i++;
      continue;
    }
    // dentro de una función la coma separa; por fuera es decimal
    const m = (dentro ? /^\d+(\.\d+)*/ : /^\d+([.,]\d+)*/).exec(x.slice(i));
    if (m) {
      l.push({ n: numero(m[0]) });
      i += m[0].length;
      continue;
    }
    const f = /^[a-z]+/.exec(x.slice(i));
    if (f) {
      if (!FN[f[0]]) throw new Error(`No conozco «${f[0]}»`);
      l.push({ s: f[0] });
      i += f[0].length;
      continue;
    }
    if (!'+-*/^()%,;'.includes(c)) throw new Error(`Sobra «${c}»`);
    if (c === '(') {
      const u = l[l.length - 1],
        fn = !!u && 's' in u && !!FN[u.s];
      abiertos.push(fn);
      if (fn) dentro++;
    }
    if (c === ')' && abiertos.pop()) dentro--;
    l.push({ s: c === ';' ? ',' : c });
    i++;
  }
  return l;
}
/** De las palabras a los signos: «la mitad de 80 mil más 2.000» → 0.5*80000+2000 */
function limpio(t: string): string {
  return llano(t)
    .replace(/[¿?¡!=:]/g, ' ')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .replace(/\b(cuanto (?:es|da|son|seria)|calcula(?:me|r)?|dame|el resultado de|a cuanto equivale|pesos|por favor|porfa)\b/g, ' ')
    .replace(/\b(\d+(?:[.,]\d+)?)\s*millon(?:es)?\b/g, (_, n) => String(numero(n) * 1e6))
    .replace(/\b(\d+(?:[.,]\d+)?)\s*(?:mil|k)\b/g, (_, n) => String(numero(n) * 1e3))
    .replace(/\bla mitad de\b/g, '0,5*')
    .replace(/\bel doble de\b/g, '2*')
    .replace(/\bpor ?ciento\b/g, '%')
    .replace(/%\s*(?:de|del)\b/g, '%*')
    .replace(/(\d)\s*x\s*(?=[\d(])/g, '$1*')
    .replace(/\b(?:multiplicado )?por\b/g, '*')
    .replace(/\b(?:dividido (?:entre|en|por)?|entre)\b/g, '/')
    .replace(/\bmas\b/g, '+')
    .replace(/\bmenos\b/g, '-')
    .replace(/\b(?:el|la)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function calcular(t: string): number {
  const l = fichas(limpio(t).slice(0, 400));
  let i = 0,
    hondo = 0;
  const es = (s: string) => {
      const f = l[i];
      return !!f && 's' in f && f.s === s;
    },
    come = (s: string) => es(s) && !!++i;
  const suma = (): number => {
    if (++hondo > 40) throw new Error('Muy enredada');
    let a = prod();
    while (es('+') || es('-')) {
      const mas = es('+');
      i++;
      // «80.000 - 15%» le quita el 15% a lo que va, como en cualquier calculadora de tienda
      const j = i,
        b = prod(),
        pct = i === j + 2 && 's' in l[j + 1] && (l[j + 1] as { s: string }).s === '%';
      const v = pct && a !== 1 ? a * b : b;
      a = mas ? a + v : a - v;
    }
    hondo--;
    return a;
  };
  const prod = (): number => {
    let a = pot();
    while (es('*') || es('/')) {
      const por = es('*');
      i++;
      const b = pot();
      if (!por && b === 0) throw new Error('No se puede dividir entre cero');
      a = por ? a * b : a / b;
    }
    return a;
  };
  const pot = (): number => {
    const a = signo();
    return come('^') ? a ** pot() : a;
  };
  const signo = (): number => (come('-') ? -signo() : come('+') ? signo() : pct());
  const pct = (): number => {
    let a = uno();
    while (come('%')) a /= 100;
    return a;
  };
  const uno = (): number => {
    const f = l[i];
    if (!f) throw new Error('Quedó incompleta');
    i++;
    if ('n' in f) return f.n;
    if (f.s === '(') {
      const a = suma();
      if (!come(')')) throw new Error('Falta cerrar un paréntesis');
      return a;
    }
    if (FN[f.s] && come('(')) {
      const v = [suma()];
      while (come(',')) v.push(suma());
      if (!come(')')) throw new Error('Falta cerrar un paréntesis');
      return FN[f.s](v);
    }
    throw new Error('No se entiende');
  };
  const r = suma();
  if (i < l.length || !Number.isFinite(r)) throw new Error('No se entiende');
  return Math.round(r * 1e6) / 1e6;
}
/** ¿Esto es solo una cuenta? Así se contesta al instante y sin internet. */
export function soloCuenta(t: string): number | null {
  const x = limpio(t);
  if (!/\d/.test(x) || !/[-+*/^%]|[a-z]\(/.test(x) || /[a-z]/.test(x.replace(/redondear|techo|piso|min|max|suma|promedio|raiz/g, ''))) return null;
  try {
    return calcular(t);
  } catch {
    return null;
  }
}
export const cifra = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 2 });

// ------------------------------------------------------------------ ¿de dónde salió esa cifra?
/** Las cifras que importan de un texto: plata, porcentajes y números de tres cifras o más. */
export function cifras(t: string): { v: number; t: string; mas?: boolean }[] {
  const l: { v: number; t: string; mas?: boolean }[] = [];
  const x = t.replace(/\b\d{1,2}:\d{2}\b/g, ' ').replace(/#\s*W?\d+[A-Z]?/g, ' ');
  for (const m of x.matchAll(/(\$\s?)?(\d+(?:[.,]\d+)*)\s*(%|millon(?:es)?|mill[oó]n(?:es)?|mil\b)?/gi)) {
    const u = (m[3] ?? '').toLowerCase(),
      n = numero(m[2].replace(/[.,]$/, ''));
    if (!Number.isFinite(n)) continue;
    const v = u.startsWith('mill') ? n * 1e6 : u === 'mil' ? n * 1e3 : n;
    if (m[1] || u || v >= 100) l.push({ v, t: m[0].trim(), mas: u.startsWith('mil') });
  }
  return l;
}
/** Las que no aparecen en nada de lo que se consultó: esas no se le muestran a nadie sin avisar. */
export function sinRespaldo(texto: string, fuentes: string): string[] {
  const s = cifras(fuentes).map((x) => x.v),
    todos = new Set([...s, ...[...fuentes.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => numero(m[0]))]);
  const cerca = (v: number, tol: number) => [...todos].some((y) => Math.abs(y - v) <= tol);
  return cifras(texto)
    .filter((x) => !(x.v === 123 || (x.v >= 2020 && x.v <= 2035 && !/[$%]/.test(x.t))))
    .filter(
      (x) =>
        !(x.t.endsWith('%')
          ? cerca(x.v, 0.51)
          : x.mas
            ? cerca(x.v, x.v * 0.03)
            : cerca(x.v, Math.max(0.51, x.v % 1000 === 0 ? x.v * 0.005 : x.v * 0.0005))),
    )
    .map((x) => x.t);
}
