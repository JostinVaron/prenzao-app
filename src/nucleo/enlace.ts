// Link de pedidos para clientes: la carta viaja comprimida DENTRO del link (sin servidor).
// El cliente arma su pedido y lo envía por WhatsApp con un código exacto que Prenzao lee al compartirlo.
import { precioEn, visibleEn } from './carta';
import type { Producto, Sede } from './tipos';

export interface LinkMenu {
  n: string; // sede
  w: string; // whatsapp del negocio
  f: number; // domicilio por defecto
  p: [string, string, string, number, string][]; // id, nombre, categoría, precio, (libre)
}

const b64u = (b: Uint8Array) => {
  let s = '';
  b.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function run(data: Uint8Array, s: CompressionStream | DecompressionStream) {
  const out = new Blob([data as BlobPart]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function crearEnlace(base: string, s: Sede, carta: Producto[], agotado: (p: Producto) => boolean): Promise<string> {
  const m: LinkMenu = { n: s.nombre, w: (s.whatsapp ?? '').replace(/\D/g, ''), f: s.domicilio, p: carta.filter((p) => visibleEn(p, s.id) && !agotado(p)).map((p) => [p.id, p.short, p.category, precioEn(p, s.id), '']) };
  const z = await run(new TextEncoder().encode(JSON.stringify(m)), new CompressionStream('deflate-raw'));
  return `${base}#pedir=${b64u(z)}`;
}

export async function leerEnlace(hash: string): Promise<LinkMenu | null> {
  const m = hash.match(/pedir=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const raw = await run(unb64u(m[1]), new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(raw)) as LinkMenu;
  } catch {
    return null;
  }
}

/** Dirección pública. Cuando app.prenzao.com apunte aquí, se cambia sola (o con VITE_WEB al compilar). */
export const WEB: string = import.meta.env.VITE_WEB ?? (typeof location !== 'undefined' && location.hostname.endsWith('prenzao.com') ? `${location.origin}/` : 'https://jostinvaron.github.io/prenzao-app/');
