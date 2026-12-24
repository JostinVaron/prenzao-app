// La Norma Prenzao que una máquina puede revisar. Corre en cada subida: si algo se sale, no se publica.
// Lo que necesita ojos o un teléfono está en docs/NORMA.md, con su prueba al lado.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
let mal = 0,
  n = 0;
const ok = (c, m, d = '') => {
  n++;
  if (!c) mal++;
  if (!c || process.argv.includes('-v')) console.log(c ? 'OK   ' : 'FALLA', m, c ? '' : d);
};
const lee = (f) => readFileSync(f, 'utf8'),
  todo = (d, r) =>
    readdirSync(d, { withFileTypes: true }).flatMap((x) =>
      x.name === 'node_modules' ? [] : x.isDirectory() ? todo(join(d, x.name), r) : r.test(x.name) ? [join(d, x.name)] : [],
    );
const COD = [...todo('src', /\.tsx?$/), ...todo('servidor/src', /\.ts$/), ...todo('servidor/web', /\.tsx?$/)],
  T = COD.map((f) => [f, lee(f)]),
  CSS = ['src/estilo/app.css', 'servidor/web/estilo.css'].map((f) => [f, lee(f)]);
const busca = (re, l = T, salvo = () => false) =>
  l.flatMap(([f, s]) => s.split('\n').flatMap((r, i) => (re.test(r) && !salvo(r, f) ? [`${f}:${i + 1}`] : [])));

// ---- color
const lum = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const con = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const P = { naranja: '#e65404', espresso: '#241b13', ajo: '#efdbb4', papel: '#fbeed1', dorado: '#e1a526', verde: '#006939' },
  HIJOS = ['#fef9ec', '#5c4b39', '#5f4e3d', '#b23f00', '#17110c'];
for (const [f, s] of CSS) for (const [k, v] of Object.entries(P)) ok(new RegExp(`--${k}: ${v}`).test(s), `${k} es ${v} en ${f}`);
const ajenos = [...CSS, ...T].flatMap(([f, s]) =>
  [...s.matchAll(/(?<![\w&])#([0-9a-fA-F]{6})\b/g)]
    .map((m) => m[0].toLowerCase())
    .filter((h) => ![...Object.values(P), ...HIJOS].includes(h))
    .map((h) => `${h} en ${f}`),
);
ok(!ajenos.length, 'ningún color fuera de la paleta', ajenos.slice(0, 6).join(', '));
for (const [a, b, min, q] of [
  ['espresso', 'papel', 7, 'texto'],
  ['espresso', 'ajo', 7, 'texto en tarjetas'],
  ['espresso', 'dorado', 7, 'texto en dorado'],
  ['espresso', 'naranja', 4.5, 'texto chico en naranja'],
  ['papel', 'naranja', 3, 'texto grande en naranja'],
  ['papel', 'espresso', 7, 'texto claro'],
  ['papel', 'verde', 4.5, 'texto en verde'],
])
  ok(con(P[a], P[b]) >= min, `contraste de ${q}: ${con(P[a], P[b]).toFixed(2)} (mínimo ${min})`);
for (const h of ['#5c4b39', '#5f4e3d', '#b23f00']) ok(con(h, P.papel) >= 4.5, `contraste de ${h} sobre papel: ${con(h, P.papel).toFixed(2)}`);

// ---- letra y palabra
for (const [f, s] of CSS) {
  const ch = [...s.matchAll(/font(?:-size)?:[^;}]*?(\d*\.?\d+)rem/g)].map((m) => Number(m[1])).filter((x) => x < 0.9375);
  ok(!ch.length, `ninguna letra de menos de 15 px en ${f}`, ch.join(', '));
  const fam = [...s.matchAll(/font-family: ?'?([\w ]+)/g)].map((m) => m[1]).filter((x) => !/^(Prenzao|Prensa|PSans|inherit|var)/.test(x));
  ok(!fam.length, `solo letras de Prenzao en ${f}`, fam.join());
}
const visible = (r) => !/^\s*(\/\/|\*|\/\*)/.test(r);
const texto = (re, que, salvo = () => false) => {
  const l = busca(re, T, (r, f) => !visible(r) || salvo(r, f));
  ok(!l.length, que, l.slice(0, 5).join(', '));
};
texto(
  /[>'"`][^<>'"`]*\bprenzados?\b[^<>'"`]*[<'"`]/i,
  'se llaman prenzaos',
  (r, f) =>
    /lector\.ts/.test(f) || // aquí se entiende lo que escribe la gente
    /prenzado-|'prenzados'|"prenzados"|prenzados:|prenzaos\(|prenzado\b.*replace|\/.*prenzad.*\/|sort|foto/.test(r),
);
texto(
  /[>'"`][^<>'"`]*\b(cubano|artesanalmente|experiencia única|explosión de sabor|descubre|sumérgete|eleva tu|potencia tu|sin complicaciones|al siguiente nivel)\b/i,
  'sin frases de relleno ni palabras prohibidas',
  (r, f) => /redaccion|ia\.ts|pedir\.ts/.test(f),
);
texto(/>[^<{]*(→|➜|✨|🚀|✅|⚡|—)[^<{]*</u, 'sin flechas, brillos ni rayas largas en lo que se lee');
texto(/\p{Extended_Pictographic}/u, 'sin emojis en la interfaz', (r, f) => /redaccion|formato|nucleo\/pedidos/.test(f));

// ---- seguridad
ok(!busca(/dangerouslySetInnerHTML|\.innerHTML\s*=|\beval\(|new Function\(|document\.write/).length, 'nada mete HTML ni código ajeno');
ok(!busca(/(api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}['"]/i).length, 'ninguna clave escrita en el código');
ok(!busca(/['"`]http:\/\/(?!localhost|127\.|10\.0\.2\.2|www\.w3\.org)/).length, 'ninguna dirección sin https');
const mudos = busca(/catch *(\(\w*\))? *\{ *\}|\.catch\(\(\) => \{\}\)/, T, (r, f) => /servidor\/web/.test(f));
ok(!mudos.length, 'ningún error se calla: se reporta o se explica por qué da igual', mudos.join(', '));
const h = lee('servidor/web/estatico/_headers');
for (const x of [
  "script-src 'self';",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  'Strict-Transport-Security',
  'nosniff',
  'Permissions-Policy',
])
  ok(h.includes(x), `la página manda ${x}`);
const man = lee('android/app/src/main/AndroidManifest.xml'),
  red = lee('android/app/src/main/res/xml/red.xml');
ok(/allowBackup="false"/.test(man) && /networkSecurityConfig/.test(man), 'Android no copia los datos a otra parte y tiene su regla de red');
ok(
  /cleartextTrafficPermitted="false"/.test(red) && /certificateTransparency enabled="true"/.test(red) && !/src="user"/.test(red),
  'solo https, solo certificados públicos',
);
ok(!/webContentsDebuggingEnabled: true/.test(lee('capacitor.config.ts')), 'nadie mira la app por dentro');
const srv = ['sala', 'api', 'index'].map((x) => lee(`servidor/src/${x}.ts`)).join('\n');
{
  const f = srv + lee('servidor/src/puerta.ts');
  for (const [k, q] of [
    ['ia:', 'preguntar a la IA'],
    ['p:', 'pedir'],
    ['codigo', 'el código de activación'],
    ['q:', 'poner una queja'],
    ['qv:', 'consultar una queja'],
    ['alta:', 'conectar un equipo'],
    ['s:', 'abrir un negocio'],
    ['f:', 'reportar una falla'],
  ])
    ok(f.includes(`\`${k}$`) || f.includes(`'${k}'`), `tiene límite de intentos: ${q}`);
}
{
  const l = [...todo('servidor/src', /\.ts$/)]
    .flatMap((f) => [...lee(f).matchAll(/(?<![.\w])fetch\(([^,)]{0,60})/g)].map((m) => m[1]))
    .filter((x) => !/^`\$\{W\.api\}|^req|^new Request/.test(x));
  ok(!l.length, 'el servidor solo llama a la pasarela de pago: nunca a una dirección que le manden', l.join(' | '));
}
ok(
  !/dangerously|\$\{[^}]*\}\s*(WHERE|VALUES)/i.test(srv.match(/exec\(`[^`]*`/g)?.join('') ?? ''),
  'las consultas van con parámetros, nunca pegando texto',
);

// ---- que se pueda usar
// una etiqueta puede ocupar varias líneas: se lee completa, hasta el «>» que la cierra
const etiquetas = (n, falta) =>
  T.flatMap(([f, x]) =>
    [...x.matchAll(new RegExp(`<${n}\\b((?:=>|[^>])*)>`, 'g'))]
      .filter((m) => !falta.test(m[1]) && !/\{\.\.\./.test(m[1]))
      .map((m) => `${f}:${x.slice(0, m.index).split('\n').length}`),
  );
const sinAlt = etiquetas('img', /\balt=/);
ok(!sinAlt.length, 'toda imagen dice qué es', sinAlt.join(', '));
const sinTipo = etiquetas('button', /\btype=/);
ok(!sinTipo.length, 'ningún botón manda formularios sin querer', sinTipo.join(', '));
for (const [f, s] of CSS) ok(/prefers-reduced-motion/.test(s), `respeta a quien no quiere movimiento en ${f}`);
ok(/lang="es-CO"/.test(lee('index.html')) && /lang="es-CO"/.test(lee('servidor/web/index.html')), 'los lectores de pantalla saben que es español');

// ---- peso, si ya está construido
const gz = (f) => gzipSync(readFileSync(f)).length / 1024;
for (const [d, max, q] of [
  ['servidor/dist', 45, 'la página'],
  ['dist', 215, 'la app instalada'],
]) {
  const a = join(d, 'assets');
  if (!existsSync(a)) continue;
  const ini = lee(join(d, 'index.html')),
    js = [...ini.matchAll(/assets\/[\w.-]+\.(?:js|css)/g)].map((m) => m[0]),
    k = [...new Set(js)].reduce((s, f) => s + gz(join(d, f)), 0);
  ok(k <= max, `${q} arranca con ${k.toFixed(0)} KB (máximo ${max})`, k.toFixed(0));
}
const gordas = todo('servidor/web/estatico', /\.(avif|webp|jpg|png)$/).filter((f) => statSync(f).size > 230_000);
ok(!gordas.length, 'ninguna foto pesa más de 230 KB', gordas.join(', '));

console.log(`Norma: ${n - mal} de ${n} puntos bien`);
process.exit(mal ? 1 : 0);
