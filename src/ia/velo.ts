// Ningún nombre sale del celular: el de cada persona viaja como [P1] y el de cada cliente como [C1]. Al volver la respuesta se ponen otra vez.
import { primerNombre } from '../nucleo/formato';
import { llano } from '../nucleo/texto';

export class Velo {
  private ida = new Map<string, string>();
  private vuelta = new Map<string, string>();
  private n = { P: 0, C: 0 };
  /** Tapa un nombre y se acuerda de cuál es. */
  de(nombre: string | undefined, tipo: 'P' | 'C'): string {
    const v = primerNombre(nombre).replace(/[^\p{L}'-]/gu, ''),
      k = llano(v);
    if (k.length < 2) return tipo === 'P' ? 'alguien del equipo' : 'cliente sin nombre';
    let t = this.ida.get(k);
    if (!t) {
      t = `[${tipo}${++this.n[tipo]}]`;
      this.ida.set(k, t);
      this.vuelta.set(t, v[0].toUpperCase() + v.slice(1));
    }
    return t;
  }
  tapar(t: string): string {
    return t.replace(/[\p{L}'-]{3,}/gu, (w) => this.ida.get(llano(w)) ?? w);
  }
  destapar(t: string): string {
    return t.replace(/\[([PC])\s?(\d+)\]/g, (_, a, b) => this.vuelta.get(`[${a}${b}]`) ?? 'esa persona');
  }
}
