import fs from 'fs';
const logo = JSON.parse(fs.readFileSync('/home/claude/prenzao-app/servidor/web/marca/logo.json'));
const L = (c, w) => `<svg viewBox="0 0 ${logo.vb.join(' ')}" style="width:${w}px;display:block"><path fill-rule="evenodd" fill="${c}" d="${logo.d}"/></svg>`;
// [título, apoyo, pantalla, x, y del toque (fracción), color de fondo, claro]
const P = [
  ['Entra con tu PIN', 'La primera vez lo creas. No se lo prestes a nadie.', 'pin', null, '#f7f0e2'],
  ['Empieza tu turno', 'Queda anotada la hora en que llegaste.', 'turno', [0.500, 0.471], '#efdbb4'],
  ['Cuenta la base', 'La plata que hay para dar vueltas. Así cuadra al final.', 'base', [0.500, 0.653], '#f7f0e2'],
  ['¿Falta algo?', 'Lo que marques se deja de vender en la caja y en prenzao.com.', 'falta', [0.500, 0.540], '#efdbb4'],
  ['Llegó un pedido', 'Suena y sale en verde arriba, aunque la caja esté cerrada.', '1', [0.864, 0.040], '#f7f0e2'],
  ['Di en cuánto está', 'Escoge los minutos y acepta. El cliente lo ve al instante.', '2', [0.624, 0.950], '#efdbb4'],
  ['Cocina ve todo', 'Lo que lleva cambios sale en amarillo. Al terminar, toca Listo.', 'coc', [0.626, 0.810], '#f7f0e2'],
  ['Termina tu turno', 'Te avisa si falta cobrar o entregar algo antes de irte.', 'fin', [0.500, 0.950], '#efdbb4'],
];
const D = 4.2, I = 2.4, H = Math.round(608 * 844 / 390);
const sec = (i, ini, bg, h) => `<section style="background:${bg};z-index:${i + 1};${ini ? `animation:telon .45s ${ini}s cubic-bezier(.6,0,.2,1) both` : ''}">${h}</section>`;
export const total = I + P.length * D + 3;
fs.writeFileSync('equipo.html', `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:P;src:url(est/letra/Prenzao-Bold.woff2)}@font-face{font-family:S;font-weight:700;src:url(est/letra/PrenzaoSans-Bold.woff2)}@font-face{font-family:S;src:url(est/letra/PrenzaoSans-Regular.woff2)}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;overflow:hidden;position:relative;color:#30261d;font:400 46px/1.28 S}section{position:absolute;inset:0;overflow:hidden}
h1{font:400 104px/1 P;position:absolute;left:80px;right:60px;top:120px}p{position:absolute;left:80px;right:100px;top:246px;font-size:48px}
.tel{position:absolute;left:50%;width:640px;height:${H + 32}px;margin-left:-320px;top:430px;border:16px solid #17110c;border-radius:80px;overflow:hidden;background:#f7f0e2}.tel img{width:100%;display:block}
.dedo{position:absolute;width:120px;height:120px;margin:-60px;border-radius:50%;background:#00693955;border:10px solid #006939}.av{position:absolute;left:80px;right:80px;top:64px;display:flex;gap:12px}.av i{flex:1;height:12px;border-radius:6px;background:#30261d2e}.av .y{background:#e65404}
@keyframes telon{from{clip-path:inset(100% 0 0 0 round 50% 50% 0 0/220px 220px 0 0)}to{clip-path:inset(0 0 0 0 round 0)}}@keyframes entra{from{transform:translateY(80px);opacity:0}}@keyframes sube{from{transform:translateY(500px)}}
@keyframes toca{0%{transform:scale(1.8);opacity:0}35%{transform:scale(1);opacity:1}55%{transform:scale(.8);opacity:1}70%{transform:scale(1);opacity:1}100%{transform:scale(1.3);opacity:0}}@keyframes llega{0%{transform:scale(.72);opacity:0}60%{transform:scale(1.05)}}
</style>${sec(0, 0, '#e65404', `<div style="position:absolute;left:80px;top:380px">${L('#f7f0e2', 460)}</div><h1 style="top:930px;color:#f7f0e2;font-size:136px;animation:entra .4s .25s both">Tu turno,<br>paso a paso</h1><p style="top:1240px;color:#f7f0e2;animation:entra .4s .4s both">Para quienes atienden la caja y la cocina.</p>`)}
${P.map(([t, s, f, d, bg], i) => { const a = I + i * D; return sec(i + 1, a, bg, `<div class="av">${P.map((_, k) => `<i class="${k <= i ? 'y' : ''}"></i>`).join('')}</div><h1 style="animation:entra .4s ${a + .2}s cubic-bezier(.2,1.2,.4,1) both">${t}</h1><p style="animation:entra .4s ${a + .3}s both">${s}</p><div class="tel" style="animation:sube .5s ${a + .15}s cubic-bezier(.2,1,.3,1) both"><img src="t_${f}.png">${d ? `<i class="dedo" style="left:${d[0] * 608}px;top:${d[1] * H}px;animation:toca 1s ${a + 2.7}s both"></i>` : ''}</div>`); }).join('')}
${sec(20, I + P.length * D, '#30261d', `<h1 style="top:560px;color:#f7f0e2;font-size:150px;animation:entra .4s ${I + P.length * D + .2}s both">¿Dudas?</h1><p style="top:770px;color:#f7f0e2;font-size:60px;line-height:1.3;animation:entra .4s ${I + P.length * D + .35}s both">Toca el signo <b>?</b> en cualquier pantalla. Para practicar sin afectar las ventas, entra a <b>Aprender a usarla</b>.</p>`)}`);
console.log(total);
