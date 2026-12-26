// Prueba en un Android de verdad (emulador): la app abre, timbra con la app cerrada y lee el aviso del banco.
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
const sh = (c) => {
  try {
    return execSync(`adb ${c}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    return String(e.stdout ?? '') + String(e.stderr ?? '');
  }
};
const duerme = (s) => new Promise((r) => setTimeout(r, s * 1000)),
  P = 'co.prenzao.app';
let mal = 0;
const ok = (c, m) => {
  console.log(c ? 'OK   ' : 'FALLA', m);
  if (!c) mal++;
};
let hay = false,
  alerta = null,
  fuera = false,
  veces = 0,
  auth = '',
  lector = false;
const banco = [];
createServer((q, r) => {
  if (/[?&]aviso/.test(q.url)) {
    let t = '';
    q.on('data', (d) => (t += d));
    q.on('end', () => {
      const x = JSON.parse(t || '{}');
      banco.push({ ...x, auth: q.headers.authorization, llego: Date.now() });
      r.setHeader('content-type', 'application/json');
      r.end(JSON.stringify({ usado: /48\.700/.test(x.texto ?? '') }));
    });
    return;
  }
  veces++;
  if (/lector=1/.test(q.url)) lector = true;
  auth = q.headers.authorization ?? '';
  if (fuera) r.statusCode = 403;
  r.setHeader('content-type', 'application/json');
  r.end(JSON.stringify({ alerta, l: hay ? [{ t: 'Tunal, domicilio, $24.500' }] : [] }));
}).listen(9000);
sh(`shell pm grant ${P} android.permission.POST_NOTIFICATIONS`);
sh('logcat -c');
sh(`shell am start -W -n ${P}/.MainActivity`);
await duerme(12);
const pid = () => sh(`shell pidof ${P}`).trim().split(/\s+/)[0];
ok(!!pid(), 'la app abre');
sh('exec-out screencap -p > /tmp/abre.png');
let n = 0;
async function js(x) {
  // la app puede haber reiniciado: se busca la página del proceso de ahora, con paciencia
  let g;
  for (let i = 0; i < 12 && !g; i++) {
    sh(`forward tcp:9222 localabstract:webview_devtools_remote_${pid()}`);
    g = await fetch('http://127.0.0.1:9222/json')
      .then((r) => r.json())
      .then((t) => t.find((y) => y.type === 'page'))
      .catch(() => null);
    if (!g) await duerme(2);
  }
  const w = new WebSocket(g.webSocketDebuggerUrl);
  await new Promise((r, m) => {
    w.onopen = r;
    w.onerror = m;
  });
  const v = await new Promise((r) => {
    w.onmessage = (e) => {
      const d = JSON.parse(e.data);
      if (d.id) r(d.result);
    };
    w.send(
      JSON.stringify({
        id: ++n,
        method: 'Runtime.evaluate',
        params: { expression: `(async()=>JSON.stringify(await (${x})))()`, awaitPromise: true, returnByValue: true },
      }),
    );
  });
  w.close();
  if (v.exceptionDetails) throw new Error(JSON.stringify(v.exceptionDetails).slice(0, 400));
  return JSON.parse(v.result.value ?? 'null');
}
const G = 'Capacitor.Plugins.Guardia',
  A = 'Capacitor.Plugins.Avisos';
try {
  await js(`${G}.poner({on:true,url:'http://10.0.2.2:9000/api/sala/x?timbre&eq=a&sede=tunal',clave:'abc',horas:[[0,1440]]}).then(()=>1)`);
  await duerme(3);
  ok((await js(`${G}.estado()`)).corriendo, 'el servicio queda corriendo');
  hay = true;
  sh('shell input keyevent KEYCODE_HOME');
  await duerme(22);
  ok(veces > 0 && auth === 'Bearer abc', `con la app en segundo plano pregunta al servidor (${veces})`);
  ok(/Pedido de la p/.test(sh('shell dumpsys notification --noredact')), 'timbra con la app en segundo plano');
  sh('shell cmd statusbar expand-notifications');
  await duerme(2);
  sh('exec-out screencap -p > /tmp/timbre.png');
  sh('shell cmd statusbar collapse');
  // se quita de recientes de verdad: si el gesto no la quitó, se repite; si la abrió sin querer, se sale
  const enRecientes = () => new RegExp(`Task\\{[^}]*${P.replaceAll('.', '\\.')}`).test(sh('shell dumpsys activity recents')),
    alFrente = () => (sh('shell dumpsys activity activities').match(/(?:topResumedActivity|mResumedActivity)[^\n]*/) ?? [''])[0];
  for (let i = 0; i < 4 && enRecientes(); i++) {
    sh('shell input keyevent KEYCODE_APP_SWITCH');
    await duerme(3);
    sh('shell input swipe 540 1100 540 100 180');
    await duerme(2);
    if (alFrente().includes(P)) sh('shell input keyevent KEYCODE_HOME');
    await duerme(2);
  }
  const a = veces;
  await duerme(40);
  ok(
    veces > a,
    `con la app quitada de recientes sigue preguntando (${veces - a} en 40 s; ${enRecientes() ? 'sigue en recientes' : 'quitada'}; al frente: ${alFrente().slice(0, 90)})`,
  );
  hay = false;
  await duerme(18);
  ok(
    !/Pedido de la p/.test(
      sh('shell dumpsys notification --noredact')
        .split('Archive')[0]
        .split('mArchive')[0]
        .split('NotificationRecord(')
        .filter((x) => /id=7002/.test(x))
        .join('') || '',
    ),
    'al aceptarlo deja de timbrar',
  );
  sh(`shell cmd notification allow_listener ${P}/${P}.AvisosPago`);
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(8);
  ok((await js(`${A}.estado()`)).permiso, 'permiso de leer avisos');
  await js(`${A}.aprender({min:5}).then(()=>1)`);
  sh(`shell "cmd notification post -t Banco uno 'Recibiste \\$1.000 de LAURA'"`);
  await duerme(3);
  const v = (await js(`${A}.estado()`)).vistos;
  ok(v.length === 1 && /1\.000/.test(v[0].texto), `aprende cuál es el banco: ${JSON.stringify(v)}`);
  await js(`${A}.fijar({pkg:'com.android.shell',on:true}).then(()=>1)`);
  sh(`shell "cmd notification post -t Banco dos 'Recibiste \\$24.500 de LAURA GOMEZ'"`);
  sh(`shell "cmd notification post -t Banco tres 'Tu clave cambio'"`);
  await duerme(3);
  const c = (await js(`${A}.tomar()`)).l;
  ok(c.length === 1 && /24\.500/.test(c[0].texto), `lee el pago y no lo demás: ${JSON.stringify(c)}`);
  // el banco le cuenta a la página sin abrir la app: el cliente ve su pago al instante
  ok(
    banco.length === 1 && /24\.500/.test(banco[0].texto) && banco[0].auth === 'Bearer abc',
    `el aviso del banco llega al servidor: ${JSON.stringify(banco[0] ?? null)}`,
  );
  sh('shell input keyevent KEYCODE_HOME');
  sh('shell input keyevent KEYCODE_APP_SWITCH');
  await duerme(2);
  sh('shell input swipe 540 900 540 100 200');
  await duerme(3);
  const t0 = Date.now();
  sh(`shell "cmd notification post -t Banco web 'Recibiste \\$48.700 de ANA RUIZ'"`);
  for (let i = 0; i < 40 && banco.length < 2; i++) await duerme(0.5);
  ok(banco.length === 2, `con la app quitada de recientes también, en ${(banco[1]?.llego ?? 0) - t0} ms`);
  ok(lector, 'y la página sabe que este celular confirma solo');
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(8);
  ok(!(await js(`${A}.tomar()`)).l.some((x) => /48\.700/.test(x.texto)), 'lo que ya pagó un pedido de la página no se cuenta dos veces');
  // y ahora entero: un pedido por cobrar en la app, el banco avisa y el pedido queda pagado sin tocar nada
  await js(
    `(async()=>{await pz.guardarNegocio({});await pz.ajustar({onboarded:true,sede:'tunal'});await pz.crearPedido({channel:'llevar',items:[{id:'a',productId:'x',name:'Prueba',price:31300,qty:1}],deliveryFee:0,customer:{name:'Laura'},pagaCon:{metodo:'transferencia',cuenta:'Llave Bre-B'}});return 1})()`,
  );
  sh('shell input keyevent KEYCODE_HOME');
  await duerme(2);
  sh(`shell "cmd notification post -t Banco cuatro 'Recibiste \\$31.300 de LAURA GOMEZ'"`);
  await duerme(3);
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(30);
  const o = await js(`pz.mem.orders.todos().map((o)=>[o.total,o.payStatus,o.payments.map((p)=>p.cuenta)])`);
  ok(o[0]?.[1] === 'pagado', `el pedido se marcó pagado solo: ${JSON.stringify(o)}`);
  sh('exec-out screencap -p > /tmp/pagado.png');
  await js(`${A}.soltar({ids:['${c[0]?.id}']}).then(()=>1)`);
  ok((await js(`${A}.tomar()`)).l.length === 0, 'lo suelta cuando ya se usó');
  // la llave del negocio no queda escrita en claro
  const b1 = (await js(`Capacitor.Plugins.Boveda.cerrar({v:'llave-secreta'})`)).v,
    b2 = (await js(`Capacitor.Plugins.Boveda.cerrar({v:'llave-secreta'})`)).v;
  ok(
    b1.startsWith('b1:') &&
      b1 !== b2 &&
      !b1.includes('llave-secreta') &&
      (await js(`Capacitor.Plugins.Boveda.abrir({v:'${b1}'})`)).v === 'llave-secreta',
    'el almacén de Android cierra y abre la llave',
  );
  ok(await js(`Capacitor.Plugins.Boveda.abrir({v:'${b1.slice(0, -6)}AAAAAA'}).then(()=>false,()=>true)`), 'una llave alterada no abre');
  // si la página falla, el celular avisa; y avisa cuando vuelve
  // (la app sin negocio unido apaga su guardia sola: se enciende otra vez, como en un celular ya conectado)
  await js(`${G}.poner({on:true,url:'http://10.0.2.2:9000/api/sala/x?timbre&eq=a&sede=tunal',clave:'abc',horas:[[0,1440]]}).then(()=>1)`);
  sh('shell input keyevent KEYCODE_HOME');
  const antes = veces;
  await duerme(20);
  ok(veces > antes, 'la guardia vuelve a preguntar');
  alerta = 'Prueba de falla';
  await duerme(22);
  ok(/Ojo con la p/.test(sh('shell dumpsys notification --noredact')), 'avisa si la página falla');
  sh('shell cmd statusbar expand-notifications');
  await duerme(2);
  sh('exec-out screencap -p > /tmp/falla.png');
  sh('shell cmd statusbar collapse');
  alerta = null;
  await duerme(22);
  ok(/ya volvi/.test(sh('shell dumpsys notification --noredact')), 'y avisa cuando vuelve');
  // ---- lo que de verdad pasa en un turno: girar la tableta, una llamada, poca memoria, Android que cierra la app y sin internet
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(6);
  const N = await js(`(async()=>{window.__m='misma';return pz.mem.orders.todos().length})()`);
  sh('shell settings put system accelerometer_rotation 0');
  sh('shell settings put system user_rotation 1');
  await duerme(4);
  let k = await js(`({m:window.__m,an:innerWidth,al:innerHeight,sale:document.documentElement.scrollWidth-innerWidth})`);
  ok(k.m === 'misma' && k.an > k.al && k.sale <= 0, `al girar no se recarga ni se sale nada: ${JSON.stringify(k)}`);
  sh('exec-out screencap -p > /tmp/girada.png');
  sh('shell settings put system user_rotation 0');
  await duerme(3);
  sh('emu gsm call 3001234567');
  await duerme(4);
  sh('emu gsm accept 3001234567');
  await duerme(3);
  sh('emu gsm cancel 3001234567');
  await duerme(2);
  sh(`shell am start -n ${P}/.MainActivity`);
  await duerme(3);
  ok((await js(`window.__m`)) === 'misma', 'después de una llamada sigue donde iba');
  sh(`shell am send-trim-memory ${P} RUNNING_CRITICAL`);
  await duerme(3);
  ok(!!pid() && (await js(`window.__m`)) === 'misma', 'con poca memoria no se cierra');
  sh('shell cmd connectivity airplane-mode enable');
  await duerme(3);
  await js(
    `pz.crearPedido({channel:'domicilio',items:[{id:'b',productId:'x',name:'Sin internet',price:9000,qty:1}],deliveryFee:0,customer:{name:'Mariana',phone:'3015550000',address:'Calle Secreta 1'}}).then(()=>1)`,
  );
  ok((await js(`pz.mem.orders.todos().length`)) === N + 1, 'sin internet se sigue vendiendo');
  sh('shell cmd connectivity airplane-mode disable');
  const crudo = await js(
      `(async()=>{const d=await new Promise(r=>{const q=indexedDB.open('prenzao');q.onsuccess=()=>r(q.result)});const l=await new Promise(r=>{const q=d.transaction('orders').objectStore('orders').getAll();q.onsuccess=()=>r(q.result)});d.close();return JSON.stringify(l)})()`,
    ),
    candado = await js(`localStorage.getItem('pz.cofre')`);
  ok(
    !crudo.includes('3015550000') && !crudo.includes('Secreta') && String(candado).startsWith('b1:'),
    'el cliente queda cerrado en el disco, y la llave en el almacén de Android',
  );
  const cp = await js(
    `(async()=>{const l=await pz.copia();const t=(await Capacitor.Plugins.Filesystem.readFile({path:'copias/'+l[0].nombre,directory:'DATA',encoding:'utf8'})).data;return [l.length,t.slice(0,3),t.includes('3015550000')]})()`,
  );
  ok(cp[0] >= 1 && cp[1] === 'z1:' && !cp[2], `la copia diaria también queda cerrada con llave: ${JSON.stringify(cp)}`);
  sh('shell input keyevent KEYCODE_HOME');
  await duerme(2);
  sh(`shell am kill ${P}`);
  await duerme(2);
  sh(`shell am force-stop ${P}`);
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(9);
  k = await js(
    `({m:window.__m??null,n:pz.mem.orders.todos().length,t:pz.mem.orders.todos().find(o=>o.customer?.phone==='3015550000')?.customer.address??null})`,
  );
  ok(k.m === null && k.n === N + 1 && k.t === 'Calle Secreta 1', `si Android la cierra del todo, abre con todo como estaba: ${JSON.stringify(k)}`);
  sh(`shell dumpsys gfxinfo ${P} reset`);
  for (let i = 0; i < 6; i++) {
    sh('shell input swipe 540 1500 540 500 250');
    await duerme(0.3);
  }
  const g = sh(`shell dumpsys gfxinfo ${P}`),
    p = (r) => g.match(r)?.[1] ?? '?';
  console.log(
    `     cuadros: ${p(/Total frames rendered: (\d+)/)}, lentos ${p(/Janky frames: \d+ \(([\d.]+%)/)}, 95 de cada 100 en ${p(/95th percentile: (\d+ms)/)} (simulador sin tarjeta gráfica)`,
  );
  const m0 = sh(`shell dumpsys meminfo ${P}`).match(/TOTAL PSS:\s+(\d+)/)?.[1];
  console.log(`     memoria: ${Math.round(Number(m0) / 1024)} MB`);
  // un celular sacado del negocio deja de preguntar y suelta la clave
  fuera = true;
  await duerme(24);
  const q = veces;
  await duerme(20);
  ok(veces === q, 'sacado del negocio, no vuelve a preguntar');
  sh(`shell am start -W -n ${P}/.MainActivity`);
  await duerme(6);
  ok(!(await js(`${G}.estado()`)).corriendo, 'y el servicio queda apagado');
} catch (e) {
  ok(false, String(e));
}
const err = sh('logcat -d')
  .split('\n')
  .filter((l) => /FATAL EXCEPTION|AndroidRuntime: |ForegroundService.*Exception/.test(l));
ok(!err.length, `sin cierres inesperados ${err.slice(0, 12).join('\n')}`);
console.log(`${mal} fallas`);
process.exit(mal ? 1 : 0);
