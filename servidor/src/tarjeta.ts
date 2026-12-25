// La tarjeta de regalo que abre el QR del cupón: prenzao.com/?regalo=CÓDIGO. Sale completa del servidor y no depende de la carta ni de la app.
// Solo guarda la huella del código, nunca el código: con este archivo no se puede armar un cupón.

import trazos from './trazos.json';

const DE: Record<string, [string, string, keyof typeof trazos]> = {
  '16feb7c97e84033f5a505f1cf6c2886e2874222ef6f8282551a90cce7a85d739': ['Abuelo', 'prenzado-de-la-casa', 'abuelo'],
  '5fc7e5c5a6278a33a34f5f74141a6ca652325975cc5d52d29161d551f82726bc': ['Tatiana', 'hamburguesa-de-la-casa', 'tatiana'],
  '7b479614916e17bf199b30fa0d2df0a48a3d879607bf9f3161d1f6f33bc6015a': ['Tío', 'salchipapa-de-la-casa', 'tio'],
  f39700f856a7dcda090d06af155723971477f9c4cacbb54a8ab15ca5dc8b47dd: ['Tía', 'patacon-mixto', 'tia'],
  e871fa2db396b0948faf6de070952328540f042b619ac5bcf178a505b81e8b6d: ['Abuela', 'hotdog-especial', 'abuela'],
  c582c5ac49618b5dae28b8d1b658d83bb0eb8d0cadcc3f2a3f6c3da942422149: ['Prueba', 'prenzado-de-la-casa', 'abuelo'],
};
// Espera a que las fotos estén listas (o 4 segundos) y abre la caja al tocarla. Sin esto, la tarjeta se ve abierta y completa.
const GUION = `(function(){var h=document.documentElement,b=document.querySelector('.abre'),f=[].slice.call(document.querySelectorAll('.cu img')),r;
Promise.race([Promise.all(f.map(function(i){return i.decode().catch(function(){return 0})})),new Promise(function(s){setTimeout(s,4000)})]).then(function(){h.classList.add('ya')});
b.onclick=function(){h.className='v';clearTimeout(r);r=setTimeout(function(){h.className=''},6200)};
document.querySelector('.otra').onclick=function(){clearTimeout(r);scrollTo(0,0);h.className='j ya'}})()`;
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
    [n, foto, tema] = x,
    clave = crypto.randomUUID().replace(/-/g, '');
  // La escena son cuatro fotos de la misma caja, una encima de otra. Se mueven la tapa y la comida, y detrás se traza solo un dibujo distinto para cada persona.
  const html = `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#241B13"><title>Un regalo para ${n} | Prenzao</title><link rel="icon" type="image/svg+xml" href="/icon.svg"><link rel="preload" as="font" type="font/woff2" crossorigin href="/letra/Prenzao-Bold.woff2"><style>
@font-face{font-family:Prenzao;src:url(/letra/Prenzao-Bold.woff2)}@font-face{font-family:PS;src:url(/letra/PrenzaoSans-Regular.woff2)}@font-face{font-family:PS;font-weight:700;src:url(/letra/PrenzaoSans-Bold.woff2)}
*{box-sizing:border-box;margin:0}body{background:#241B13;color:#FBEED1;font:400 1.125rem/1.45 PS,Arial,sans-serif;overflow-x:hidden;text-align:center}
.esc{position:relative;height:100svh;min-height:33rem;width:min(100%,64svh);min-width:min(100%,21rem);margin:0 auto;overflow:hidden}
.cu{position:absolute;left:50%;top:50%;width:max(100%,50svh);aspect-ratio:1/2;translate:-50% -50%;-webkit-mask:linear-gradient(#000 78%,transparent);mask:linear-gradient(#000 78%,transparent)}.cu>*{position:absolute;inset:0;width:100%;height:100%;display:block}
.hu{clip-path:inset(0 0 36% 0)}.co{position:absolute;left:18%;top:32.5%;width:64%;height:24%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 .5rem .6rem rgba(36,27,19,.45))}
.luz{background:radial-gradient(ellipse 42% 15% at 50% 50%,rgba(225,165,38,.5),rgba(230,84,4,.16) 55%,transparent);mix-blend-mode:screen}
.a{--k:#E1A526}.b{--k:#EFDBB4}.c{--k:#E65404}.d,.e{--k:#006939}.d{filter:brightness(1.25)}.tr path{stroke-linecap:round;stroke-linejoin:round}.l,.o{fill:none;stroke:var(--k)}.f,.av{fill:var(--k)}.g{opacity:.35}.h{opacity:.5}.k{opacity:.62}.av{offset-distance:62%}.tr{-webkit-mask:linear-gradient(#000 50%,transparent 57%);mask:linear-gradient(#000 50%,transparent 57%)}
.cu .ce,.cu .ta{visibility:hidden}
.esc:after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(18,11,7,.72),rgba(18,11,7,.5) 24%,transparent 36%);pointer-events:none}
.ti{position:absolute;z-index:3;top:max(7svh,2.6rem);left:0;right:0;padding:0 1rem}.ti p{font-size:1.25rem}h1{font:400 clamp(3.4rem,18vw,5rem)/1.02 Prenzao;margin-top:.15rem}
.pie{position:absolute;z-index:3;left:0;right:0;bottom:max(6svh,2.2rem);padding:0 1rem}h2{font:400 clamp(1.6rem,7.6vw,2.1rem)/1.12 Prenzao}
.abre{position:absolute;z-index:4;inset:0;width:100%;border:0;background:none;color:inherit;font:400 1.35rem/1 Prenzao;cursor:pointer;-webkit-tap-highlight-color:transparent;display:none;align-items:flex-end;justify-content:center;padding-bottom:max(9svh,3.6rem)}.abre:focus-visible{outline:3px solid #E1A526;outline-offset:-8px}
main{width:min(88vw,25rem);margin:0 auto;padding:.4rem 0 calc(2rem + env(safe-area-inset-bottom))}
.est{color:#E1A526;font-weight:700}.cod b{display:block;font:400 2.4rem/1.1 Prenzao;letter-spacing:.05em;margin:.35rem 0}
main a{display:block;text-decoration:none;font:400 1.3rem/1 Prenzao;padding:1.1rem 1rem;border-radius:1.4rem;margin-top:.7rem;color:#FBEED1}main a.uno{background:#E65404;margin-top:1.8rem}main a:focus-visible,.otra:focus-visible{outline:3px solid #E1A526;outline-offset:3px}
.otra{font:400 1.0625rem/1 PS;color:inherit;background:none;border:0;padding:1rem;text-decoration:underline;text-underline-offset:.25em;cursor:pointer}
.ter{text-align:left;margin-top:1.4rem;padding-top:1.6rem;border-top:1px solid rgba(239,219,180,.35)}h3{font:400 1.3rem/1.1 Prenzao;margin-bottom:.7rem}ul{padding-left:1.1rem}li{margin-bottom:.45rem;font-size:1.0625rem}small{display:block;font-size:1rem;margin-top:1.6rem}
.j{overflow:hidden}.j .ce,.j .ta{visibility:visible}.j .tr,.j .co,.j .pie,.j .luz,.j main{opacity:0}.j.ya .abre{display:flex}.j .cu{scale:1.035}
.v .ce,.v .ta{visibility:visible}.v .ce{animation:fuera .34s .06s linear both}.v .ta{animation:tapa 1.9s cubic-bezier(.62,.02,.32,1) both}.v .cu{animation:cerca 2.8s cubic-bezier(.4,0,.1,1) both}.v .luz{animation:entra 1.6s .25s ease-out both}.v .co{animation:sube 1.7s .75s cubic-bezier(.16,.84,.24,1) both}.v .pie{animation:entra .9s 1.9s ease-out both}.v main{animation:entra .9s 2.2s ease-out both}
.v .tr .l{stroke-dasharray:1;animation:traza var(--t) calc(var(--d) + 1.1s) cubic-bezier(.45,0,.2,1) both}.v .tr .o,.v .tr .f{animation:entra .35s calc(var(--d) + 1.1s) both}.v .tr .av{animation:entra .3s 2.1s both,vuela 3.4s 2.1s cubic-bezier(.45,0,.25,1) both}
@keyframes traza{from{stroke-dashoffset:1.02;opacity:0}1%{opacity:1}}@keyframes vuela{from{offset-distance:0%}}@keyframes fuera{to{opacity:0}}@keyframes tapa{12%{transform:translateY(.25%)}to{transform:translateY(-74%) rotate(-5deg) scale(1.07)}}@keyframes cerca{from{scale:1.035}to{scale:1}}@keyframes entra{from{opacity:0}}@keyframes sube{from{transform:translateY(92%) scale(.82);opacity:1}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.v .ta{animation:fuera .4s both}.v .co,.v .cu{animation:entra .6s both}}
</style>${at ? '' : `<script nonce="${clave}">document.documentElement.className='j'</script>`}</head><body>
<section class="esc"><div class="cu" aria-hidden="true"><img src="/regalo/${tema}-abierta.webp" alt=""><svg class="tr" viewBox="0 0 400 800">${trazos[tema]}</svg><img src="/regalo/${tema}-caja.webp" alt=""><i class="luz"></i><div class="hu"><img class="co" src="/fotos/${foto}.webp" alt=""></div><img src="/regalo/${tema}-frente.webp" alt=""><img class="ce" src="/regalo/${tema}-cerrada.webp" alt=""><img class="ta" src="/regalo/${tema}-tapa.webp" alt=""></div>
<div class="ti"><p>Feliz Navidad,</p><h1>${n}</h1></div><div class="pie"><h2>100% de regalo<br>en tu pedido</h2></div>${at ? '' : '<button class="abre" type="button">Toca para abrir tu regalo</button>'}</section>
<main><div class="cod">${at ? `<p class="est">Este regalo ya se usó. ¡Gracias por venir!</p>` : `<p class="est">Tu regalo está disponible</p><p>Muestra tu cupón o di este código en la caja</p><b>${cod}</b><p>Hasta $100.000, para una persona</p>`}</div>
<a class="uno" href="/carta">Antójate con la carta</a><a href="https://www.instagram.com/prenzaocol/" rel="noopener">Síguenos en @prenzaocol</a>${at ? '' : '<button class="otra" type="button">Abrir otra vez</button>'}
<section class="ter"><h3>Términos del regalo</h3><ul><li>El descuento máximo es de $100.000 en comida. Lo que pase de ese valor lo pagas tú.</li><li>Se puede usar desde que abra Prenzao Tunal.</li><li>Para redimirlo, presenta el cupón o su código en la caja.</li><li>Es de uso individual: para la persona del cupón, en un solo pedido.</li><li>Sirve una sola vez, con el cupón o con el código.</li><li>Vale solo en Prenzao Tunal. El domicilio se paga aparte.</li><li>No se cambia por plata. Si gastas menos, no queda saldo.</li></ul></section>
<small>Cra 26 No. 48C-07 Sur, Local 01<br>1 pm a 10 pm<br>Imagen de referencia</small></main>${at ? '' : `<script nonce="${clave}">${GUION}</script>`}</body></html>`;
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
