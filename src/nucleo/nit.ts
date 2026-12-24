// Dígito de verificación del NIT, con los pesos que fija la DIAN.
const P = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
export function digitoNit(base: string): number {
  const r = [...base.replace(/\D/g, '')].reverse().reduce((a, c, i) => a + Number(c) * (P[i] ?? 0), 0) % 11;
  return r > 1 ? 11 - r : r;
}
export const nitBien = (nit: string) => {
  const n = nit.replace(/\D/g, '');
  return n.length >= 7 && n.length <= 11 && digitoNit(n.slice(0, -1)) === Number(n.slice(-1));
};
