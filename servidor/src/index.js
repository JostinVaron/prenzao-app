// Pedidos Prenzao. Los QR impresos apuntan a /1 ... /6: esas direcciones no cambian.
// Los nombres de cada punto son BORRADOR hasta que Jostin los apruebe.
const PUNTOS = { 1: 'Mesa 1', 2: 'Mesa 2', 3: 'Mesa 3', 4: 'Caja', 5: 'Barra 1', 6: 'Barra 2' };

const pagina = (punto) => `<!doctype html>
<html lang="es-CO"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#E65404"><meta name="robots" content="noindex">
<title>Prenzao${punto ? ' · ' + punto : ''}</title>
<link rel="icon" href="/icon.svg">
<style>
@font-face{font-family:Prenzao;src:url(/Prenzao-Bold.woff2) format('woff2');font-weight:700;font-display:swap}
html,body{margin:0;background:#E65404;color:#EFDBB4;font-family:Prenzao,sans-serif;text-transform:uppercase}
main{min-height:100svh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2rem;padding:2rem;box-sizing:border-box;text-align:center}
img{width:min(76vw,22rem);height:auto}
p{margin:0;font-size:1.75rem;line-height:1.1;max-width:14ch}
</style></head>
<body><main>
<img src="/logo.svg" alt="Prenzao">
${punto ? `<p>${punto}</p>` : ''}
<p>Pronto podrás pedir desde aquí</p>
</main></body></html>`;

export default {
  async fetch(peticion, env) {
    const { pathname } = new URL(peticion.url);
    const m = pathname.match(/^\/([1-6])\/?$/);
    if (m || pathname === '/') {
      return new Response(pagina(m ? PUNTOS[m[1]] : ''), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    return env.ASSETS.fetch(peticion);
  },
};
