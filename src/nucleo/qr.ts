// QR interoperable colombiano (EMVCo). Al QR fijo que da el banco se le pone el valor del pedido: campo 54, y se recalcula la suma de control.
type Campo = [string, string];
export function leerQR(t: string): Campo[] | null {
  const l: Campo[] = [];
  for (let i = 0; i < t.length;) {
    const id = t.slice(i, i + 2),
      n = Number(t.slice(i + 2, i + 4)),
      v = t.slice(i + 4, i + 4 + n);
    if (!/^\d\d$/.test(id) || !Number.isInteger(n) || v.length !== n) return null;
    l.push([id, v]);
    i += 4 + n;
  }
  return l.length ? l : null;
}
export function crc(t: string) {
  let c = 0xffff;
  for (const b of new TextEncoder().encode(t)) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
const armar = (l: Campo[]) => l.map(([i, v]) => `${i}${String(v.length).padStart(2, '0')}${v}`).join('');
/** ¿Sirve? Tiene que ser de pago, estar completo y no estar vencido ni amarrado a un valor. */
export function qrValido(t: string): boolean {
  const l = leerQR(t.trim());
  if (!l || l[0][0] !== '00' || l[0][1] !== '01' || l[l.length - 1][0] !== '63') return false;
  return crc(t.trim().slice(0, -4)) === l[l.length - 1][1].toUpperCase() && l.find((x) => x[0] === '01')?.[1] !== '12';
}
export function qrConValor(t: string, valor: number): string | null {
  if (!qrValido(t)) return null;
  const l = leerQR(t.trim())!.filter((x) => x[0] !== '63' && x[0] !== '54');
  const k = l.findIndex((x) => Number(x[0]) > 54);
  l.splice(k < 0 ? l.length : k, 0, ['54', String(Math.round(valor))]);
  const s = `${armar(l)}6304`;
  return s + crc(s);
}
