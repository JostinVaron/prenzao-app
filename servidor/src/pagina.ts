import { google } from './google';
import type { MenuWeb, SedeWeb } from './tipos';
import { titulo } from '../web/titulos';
import type { Env } from './base';
import { salaPublica } from './sala-publica';
import { wompi } from './wompi';

const DIBUJA = /^\/(carta|historia|sedes|alianzas|contacto|ayuda|terminos|datos|imprimir)?$/,
  MESA = /^\/[1-6]\/?$/,
  SOLA = /^\/(pedido(\/[1-4])?|(seguir|recibo)\/[A-Za-z0-9-]{16,40})\/?$/;
let cascara = '';
/** Toda página sale completa del servidor. Si algo falla, sale la de siempre y el celular la termina. */
export async function pagina(req: Request, env: Env, u: URL): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const r = u.pathname.length > 1 ? u.pathname.replace(/\/$/, '') : '/',
    va = DIBUJA.test(r) ? r : MESA.test(r) ? '/carta' : '';
  const base = await env.ASSETS.fetch(new Request(new URL('/', u), { headers: { accept: 'text/html' } }));
  cascara ||= await base.clone().text();
  const h = new Headers(base.headers);
  h.set('content-type', 'text/html; charset=utf-8');
  h.set('cache-control', 'no-cache');
  h.delete('etag');
  h.delete('content-length');
  if (env.AMBIENTE !== 'oficial') h.set('x-robots-tag', 'noindex, nofollow');
  const [ti, de] = titulo(r),
    seguro = (x: string) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  let t = cascara
    .replace(/<title>[^<]*/, () => `<title>${seguro(ti)}`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + seguro(de))
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, a) => a + seguro(ti))
    .replace(/(<meta property="og:description" content=")[^"]*/, (_, a) => a + seguro(de))
    .replace(/(<meta property="og:url" content=")[^"]*/, (_, a) => `${a}https://prenzao.com${va || '/'}`)
    .replace('<!--canonica-->', () => (va ? `<link rel="canonical" href="https://prenzao.com${va}">` : '<meta name="robots" content="noindex">'));
  if (r === '/imprimir') h.set('x-robots-tag', 'noindex');
  try {
    const x = await (await salaPublica(env)).hoja(va, !!wompi(env));
    const m = JSON.parse(x.menu) as MenuWeb & { sedes: SedeWeb[] };
    t = t.replace(
      '<!--google-->',
      () => `<script type="application/ld+json">${JSON.stringify(google(m, va === '/carta')).replace(/</g, '\\u003c')}</script>`,
    );
    t = t
      .replace('<!--raiz-->', () => x.html)
      .replace('<!--menu-->', () => `<script type="application/json" id="menu" data-at="${Date.now()}">${x.menu.replace(/</g, '\\u003c')}</script>`);
  } catch (e) {
    console.error('pagina', e);
  }
  return new Response(t, { status: va || SOLA.test(r) ? 200 : 404, headers: h });
}
