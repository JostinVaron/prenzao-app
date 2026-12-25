// La tarjeta de regalo que abre el QR del cupón: prenzao.com/?regalo=CÓDIGO. Sale completa del servidor y no depende de la carta ni de la app.
// Solo guarda la huella del código, nunca el código: con este archivo no se puede armar un cupón.
import logo from '../web/marca/logo.json';
import gota from '../web/marca/gota.json';
import { GUION } from './destapar';

const DE: Record<string, [string, 'n' | 'e' | 'd' | 'c', string]> = {
  '16feb7c97e84033f5a505f1cf6c2886e2874222ef6f8282551a90cce7a85d739': ['Abuelo', 'n', 'prenzado-de-la-casa'],
  '5fc7e5c5a6278a33a34f5f74141a6ca652325975cc5d52d29161d551f82726bc': ['Tatiana', 'e', 'hamburguesa-de-la-casa'],
  '7b479614916e17bf199b30fa0d2df0a48a3d879607bf9f3161d1f6f33bc6015a': ['Tío', 'd', 'salchipapa-de-la-casa'],
  f39700f856a7dcda090d06af155723971477f9c4cacbb54a8ab15ca5dc8b47dd: ['Tía', 'c', 'patacon-mixto'],
  e871fa2db396b0948faf6de070952328540f042b619ac5bcf178a505b81e8b6d: ['Abuela', 'n', 'hotdog-especial'],
  c582c5ac49618b5dae28b8d1b658d83bb0eb8d0cadcc3f2a3f6c3da942422149: ['Prueba', 'n', 'prenzado-de-la-casa'],
};
// fondo, letra, panes, realce y luces: las combinaciones del cupón, con los tonos de pantalla
const COLOR = {
  n: ['#E65404', '#FBEED1', '#EFDBB4', '#241B13', ['#E1A526', '#FBEED1', '#241B13']],
  e: ['#241B13', '#FBEED1', '#EFDBB4', '#E1A526', ['#E65404', '#E1A526', '#FBEED1']],
  d: ['#E1A526', '#241B13', '#241B13', '#241B13', ['#E65404', '#FBEED1', '#241B13']],
  c: ['#EFDBB4', '#241B13', '#E65404', '#241B13', ['#E65404', '#E1A526', '#006939']],
} as const;
export const huellaDe = async (c: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`prenzao-regalo:${c}`)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

/** null si la dirección no es de un cupón: la página sigue como siempre. */
export async function tarjeta(req: Request, u: URL, usado?: (h: string) => Promise<number | null>): Promise<Response | null> {
  const q = u.searchParams.get('regalo');
  if (!q || u.pathname !== '/' || req.method !== 'GET') return null;
  const cod = q
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12),
    h = await huellaDe(cod),
    x = DE[h];
  if (!x) return null;
  const at = usado ? await usado(h).catch(() => null) : null,
    [n, col, foto] = x,
    [b, t, p, r, luces] = COLOR[col],
    pan = (c: string) => `<svg class="pan ${c}" viewBox="0 0 2523.7 352" preserveAspectRatio="none" aria-hidden="true"><path d="${logo.pan}"/></svg>`;
  const luz = Array.from({ length: 9 }, (_, i) => {
    const a = (i % 3) * 0.3 + 0.2,
      x0 = Math.floor(i / 3) * 133.4,
      px = x0 + a * 133.4,
      py = 4 + 2 * a * (1 - a) * 34;
    return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(.115)"><path class="luz" style="animation-delay:${(i * 0.37).toFixed(2)}s" fill="${luces[i % 3]}" transform="translate(-64 0)" d="${gota.d}"/></g>`;
  }).join('');
  // el regalo cerrado solo sale si todavía sirve; ya usado, la tarjeta abre derecho
  const clave = crypto.randomUUID().replace(/-/g, ''),
    acento = { n: '#E1A526', e: '#E65404', d: '#E65404', c: '#E1A526' }[col],
    datos = JSON.stringify({ n, col, b, t, p, acc: acento, pan: logo.pan, gota: gota.d, logo: logo.d, vb: logo.vb });
  const html = `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="${b}"><title>Un regalo para ${n} | Prenzao</title><link rel="icon" type="image/svg+xml" href="/icon.svg"><link rel="preload" as="font" type="font/woff2" crossorigin href="/letra/Prenzao-Bold.woff2"><style>
@font-face{font-family:Prenzao;src:url(/letra/Prenzao-Bold.woff2)}@font-face{font-family:PS;src:url(/letra/PrenzaoSans-Regular.woff2)}@font-face{font-family:PS;font-weight:700;src:url(/letra/PrenzaoSans-Bold.woff2)}
*{box-sizing:border-box;margin:0}body{background:${b};color:${t};font:400 1.125rem/1.4 PS,Arial,sans-serif;min-height:100svh;display:flex;flex-direction:column;align-items:center;text-align:center;overflow-x:hidden}
.guia{width:100%;max-width:34rem;display:block}.logo{width:6.2rem;fill:${p};margin:.2rem 0 1rem}
main{width:min(92vw,26rem);padding-bottom:calc(1.6rem + env(safe-area-inset-bottom))}
.pan{display:block;width:100%;height:clamp(2.9rem,15vw,3.9rem);fill:${p};position:relative;z-index:1}.ab path{transform:scaleY(-1);transform-origin:50% 50%;transform-box:fill-box}
.re{padding:1rem 0 1.1rem}.re p{font-weight:700;font-size:1.25rem}h1{font:400 clamp(3.4rem,18vw,5rem)/1 Prenzao;margin:.1rem 0 .5rem}
img{width:92%;height:12rem;object-fit:contain;display:block;margin:0 auto .5rem}
h2{font:400 clamp(1.6rem,8vw,2.1rem)/1.08 Prenzao;color:${r}}
.cod{margin:1.3rem 0 1.4rem}.cod b{display:block;font:400 2.1rem/1.1 Prenzao;letter-spacing:.06em;margin:.15rem 0}
.est{display:inline-block;background:${t};color:${b};font-weight:700;padding:.45rem 1.1rem;border-radius:1.2rem 1.1rem 1.25rem 1.05rem}
a{display:block;text-decoration:none;font:400 1.35rem/1 Prenzao;padding:1.05rem 1rem;border-radius:1.5rem 1.35rem 1.55rem 1.3rem;margin-top:.7rem}a.uno{background:${p};color:${b}}a.dos{color:${t};box-shadow:inset 0 0 0 2.5px ${t}}a:focus-visible{outline:3px solid ${t};outline-offset:3px}
.ter{text-align:left;margin-top:1.6rem;padding-top:1.2rem;border-top:2.5px solid ${t}}h3{font:400 1.35rem/1.1 Prenzao;margin-bottom:.6rem}ul{padding-left:1.15rem}li{margin-bottom:.45rem;font-size:1.0625rem}small{display:block;font-size:1rem;margin-top:1.3rem}
@media(prefers-reduced-motion:no-preference){.luz{animation:luz 2.6s ease-in-out infinite}}
@keyframes luz{50%{opacity:.35}}
.j,.j body{background:#241B13}.j body>*,.j main>*,.j .re>*{visibility:hidden}.rg,.j .rg{visibility:visible;position:fixed;inset:0;z-index:9;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;outline:0}.otra{font:700 1.0625rem/1 PS;color:${t};background:none;border:0;padding:1rem;margin-top:.5rem;text-decoration:underline;text-underline-offset:.25em;cursor:pointer}
</style>${at ? '' : `<script nonce="${clave}">document.documentElement.className='j'</script>`}</head><body><svg class="guia" viewBox="0 0 400 46" aria-hidden="true"><path d="M0 4Q66.7 38 133.4 4Q200 38 266.8 4Q333.5 38 400 4" fill="none" stroke="${t}" stroke-width="2"/>${luz}</svg>
<svg class="logo" viewBox="0 0 ${logo.vb[0]} ${logo.vb[1]}" role="img" aria-label="Prenzao"><path fill-rule="evenodd" d="${logo.d}"/></svg>
<main>${pan('ar')}<section class="re"><p>Feliz Navidad,</p><h1>${n}</h1><img src="/fotos/${foto}.webp" alt="" width="800" height="600"><h2>100% de regalo<br>en tu pedido</h2></section>${pan('ab')}
<div class="cod">${at ? `<span class="est">Este regalo ya se usó. ¡Gracias por venir!</span>` : `<span class="est">Tu regalo está disponible</span><p style="margin-top:1rem">Muestra tu cupón o di este código en la caja</p><b>${cod}</b><p>Hasta $100.000, para una persona</p>`}</div>
<a class="uno" href="/carta">Antójate con la carta</a><a class="dos" href="https://www.instagram.com/prenzaocol/" rel="noopener">Síguenos en @prenzaocol</a>${at ? '' : '<button class="otra" type="button">Destapar otra vez</button>'}
<section class="ter"><h3>Términos del regalo</h3><ul><li>El descuento máximo es de $100.000 en comida. Lo que pase de ese valor lo pagas tú.</li><li>Se puede usar desde que abra Prenzao Tunal.</li><li>Para redimirlo, presenta el cupón o su código en la caja.</li><li>Es de uso individual: para la persona del cupón, en un solo pedido.</li><li>Sirve una sola vez, con el cupón o con el código.</li><li>Vale solo en Prenzao Tunal. El domicilio se paga aparte.</li><li>No se cambia por plata. Si gastas menos, no queda saldo.</li></ul></section>
<small>Cra 26 No. 48C-07 Sur, Local 01<br>1 pm a 10 pm<br>Imagen de referencia</small></main>${at ? '' : `<script nonce="${clave}">window.PZ=${datos};${GUION}</script>`}</body></html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${clave}'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
    },
  });
}
