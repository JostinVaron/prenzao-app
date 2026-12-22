#!/usr/bin/env python3
"""Recorrido completo con dos equipos reales (navegadores) y un relevo local. Falla con código 1 si algo no cuadra.
  npm run build && npx vite preview --port 4173 &   ·   node relay/server.mjs &   ·   python3 pruebas/recorrido.py"""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright, Locator
RELEVO = os.environ.get('RELEVO', 'ws://localhost:7777'); URL = os.environ.get('URL_APP', 'http://localhost:4173/')
MAL = []
def ok(c, m): print('OK   ' if c else 'FALLA', m); c or MAL.append(m)
_t = Locator.tap
async def _tap(s, **k): await s.evaluate("e=>e.scrollIntoView({block:'center'})"); await _t(s, **k)
Locator.tap = _tap
async def tabla(p, t): return await p.evaluate("t=>new Promise(ok=>{const r=indexedDB.open('prenzao');r.onsuccess=()=>{const d=r.result,q=d.transaction(t).objectStore(t).getAll();q.onsuccess=()=>{d.close();ok(q.result)}}})", t)
async def btn(p, t): await p.locator('.btn:not([disabled])', has_text=t).last.tap()
async def reng(p, t): await p.locator('.reng', has_text=t).first.tap()
async def capa(p, t): await p.locator('.capa', has_text=t).first.tap()
async def casa(p): await p.locator('.cab-l').last.tap(); await p.wait_for_selector('.puestos')
async def puesto(p, t): await capa(p, t); await p.wait_for_selector('.pz'); await p.wait_for_timeout(700)
async def cat(p, c, i): await p.locator('.cats .plato-t', has_text=c).tap(); await p.wait_for_timeout(120); await p.locator('.plato-t').nth(i).tap(); await p.keyboard.press('Escape'); await p.wait_for_selector('.cats')
async def pedido(p, items, pagar=True):
    if await p.locator('.ini-pedir').count(): await p.locator('.ini-pedir').tap()
    for c, i in items: await cat(p, c, i)
    await btn(p, 'Ver pedido'); await btn(p, 'Sí, seguir'); await capa(p, 'Come aquí')
    if pagar: await capa(p, 'Efectivo'); await p.locator('.billete').nth(1).tap(); await btn(p, 'Cobrar')
    else: await capa(p, 'Después')
    await p.wait_for_selector('.hecho'); n = await p.locator('.sand .num').inner_text(); await p.locator('.enlace', has_text='Terminar').tap(); await p.wait_for_selector('.ini'); return n
LLAVE = """async()=>{const r=await new Promise(ok=>{const q=indexedDB.open('prenzao');q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('sync');g.onsuccess=()=>ok(g.result.value)}});const u=s=>btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');return 'PZ1.'+r.secret+'.'+u(JSON.stringify({r:r.relays}))}"""
def limpio(l):
    def f(v): return {k: f(w) for k, w in v.items() if w is not None and k not in ('lastNudgeAt', 'photo')} if isinstance(v, dict) else [f(w) for w in v] if isinstance(v, list) else v
    return json.dumps(sorted((f(o) for o in l), key=lambda o: o['id']), sort_keys=True)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        async def equipo(w, h):
            c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, locale='es-CO', timezone_id='America/Bogota', permissions=['clipboard-read', 'clipboard-write'])
            await c.add_init_script(f"localStorage.setItem('prenzao.relays',JSON.stringify(['{RELEVO}']))")
            p = await c.new_page(); p.set_default_timeout(9000); p.on('pageerror', lambda e: ok(False, f'error en pantalla: {e}')); await p.goto(URL); return c, p
        A, a = await equipo(1005, 601)
        await reng(a, 'Empezar aquí'); await a.locator('.entrada').fill('Persona de prueba'); await btn(a, 'Seguir')
        await a.locator('.ficha', has_text='Tráiler').tap(); await btn(a, 'Seguir'); await a.wait_for_selector('.puestos'); ok(True, 'primer equipo listo')
        await puesto(a, 'Caja'); n1 = await pedido(a, [('Prenzados', 0)]); n2 = await pedido(a, [('Hamburguesas', 0), ('Prenzados', 2)], False); ok((n1, n2) == ('1', '2'), 'dos pedidos, uno pago y otro por cobrar')
        codigo = await a.evaluate(LLAVE)
        B, q = await equipo(360, 740)
        await reng(q, 'Conectar con otro equipo'); await q.locator('.entrada').fill(codigo); await btn(q, 'Conectar'); await q.locator('.btn:not([disabled])', has_text='Seguir').tap(timeout=25000)
        await q.locator('.ficha', has_text='Tráiler').tap(); await btn(q, 'Seguir'); await reng(q, 'Persona de prueba'); await q.wait_for_selector('.puestos')
        await puesto(q, 'Cocina'); ok(await q.locator('.reloj .num').inner_text() == '1' and await q.locator('.siguen .reng').count() == 1, 'la cocina recibe los dos y enfoca el primero')
        t = time.time(); n3 = await pedido(a, [('Hot dogs', 0)]); await q.locator('.siguen .reng', has_text='3').first.wait_for(); ok(True, f'pedido nuevo en la cocina (con todo el cobro) en {time.time()-t:.1f} s')
        await btn(q, 'Listo el 1'); await a.locator('.reng', has_text='Por entregar').locator('.hay').wait_for(); ok(True, 'lo listo aparece en la caja')
        await q.locator('.aviso button', has_text='Deshacer').tap(); await a.locator('.reng', has_text='Por entregar').locator('.hay').wait_for(state='detached'); ok(True, 'deshacer viaja al otro equipo')
        # sin internet los dos: cambios cruzados sobre el mismo pedido
        await A.set_offline(True); await B.set_offline(True)
        await reng(a, 'Pedidos de hoy'); await a.locator('button.reng', has_text='Hamburguesa').first.tap(); await reng(a, 'Cambiar el pedido'); await btn(a, 'Agregar más'); await cat(a, 'Patacones', 0); await btn(a, 'Ver pedido'); await btn(a, 'Guardar'); await a.wait_for_selector('.ini')
        await q.locator('.siguen .reng').first.tap(); await btn(q, 'Listo el 2'); await casa(q); await puesto(q, 'Caja'); m4 = await pedido(q, [('Prenzados', 3)]); k4 = await pedido(a, [('Prenzados', 4)]); ok(m4 == k4 == '4', 'sin señal los dos siguen vendiendo')
        await A.set_offline(False); await B.set_offline(False)
        for i in range(45):
            await a.wait_for_timeout(700); x, y = await tabla(a, 'orders'), await tabla(q, 'orders')
            if limpio(x) == limpio(y) and len(x) == 5: break
        ok(limpio(x) == limpio(y) and len(x) == 5, f'al volver la señal quedan idénticos ({len(x)} pedidos)')
        d = next(o for o in x if o['number'] == 2); ok(len(d['items']) == 3 and d['status'] == 'listo', 'ni el cambio de la caja ni el «listo» de la cocina se perdieron')
        await casa(a); await puesto(a, 'Cocina'); nums = {await a.locator('.reloj .num').inner_text(), *(await a.locator('.siguen .num').all_inner_texts())}; ok('4B' in nums, f'los dos números 4 se distinguen: {sorted(nums)}')
        # WhatsApp escrito por una persona
        await casa(a); await puesto(a, 'Caja'); await reng(a, 'WhatsApp'); await a.locator('textarea').fill('Hola buenas noches 😋 me regala 2 prenzados mexicanos y una salchipapa de la casa sin huevo, con 100 mil. cra 26 # 48c-07 sur, soy Camila 3001234567 urgente'); await btn(a, 'Leer pedido')
        t = await a.locator('.pz').inner_text(); ok('Prenzado Mexicano' in t and 'Salchipapa De la Casa' in t and 'huevo' in t.lower(), 'lee el mensaje de WhatsApp')
        await btn(a, 'Sí, seguir'); await capa(a, 'Domicilio'); ok(await a.locator('textarea').input_value() == 'cra 26 # 48c-07 sur', 'saca la dirección'); await btn(a, 'Seguir'); await capa(a, 'Efectivo'); ok(await a.locator('.billete[aria-pressed=true]').inner_text() == '$100.000', 'y el billete con que paga'); await btn(a, 'Seguir'); await a.wait_for_selector('.hecho')
        n = await a.locator('.sand .num').inner_text(); await a.locator('.enlace').last.tap(); await casa(a); await puesto(a, 'Cocina'); ok(await a.locator('.reloj .num').inner_text() == n, 'el que tiene afán sale de primero'); await btn(a, f'Listo el {n}')
        # domicilio completo desde el otro equipo
        await casa(q); await puesto(q, 'Domicilios'); await q.locator('.reng', has_text='cra 26').tap(); await btn(q, 'Salir con 1'); await q.wait_for_selector('.dir'); tx = await q.locator('.pz').inner_text(); ok('Lleva' in tx and 'de vueltas' in tx, 'la ruta dice cuánto cambio llevar')
        await btn(q, 'Ya llegué'); await capa(q, 'Efectivo'); await btn(q, 'Cobrar'); await q.wait_for_timeout(700); o = next(o for o in await tabla(q, 'orders') if str(o['number']) == n); ok(o['status'] == 'entregado' and o['payStatus'] == 'pagado', 'domicilio entregado y cobrado')
        # caja: lo esperado = efectivo de verdad
        for i in range(20):
            await a.wait_for_timeout(400); os_ = await tabla(a, 'orders')
            if any(x['number'] == o['number'] and x['status'] == 'entregado' for x in os_): break
        ef = sum(p['monto'] for x in os_ for p in x['payments'] if p['metodo'] == 'efectivo' and not p.get('anulado'))
        await casa(a); await puesto(a, 'Caja'); await reng(a, 'La plata'); v = await a.locator('.van .precio').inner_text(); ok(int(v.replace('$', '').replace('.', '')) == ef, f'la caja cuadra con los pagos: {v}')
        await a.wait_for_timeout(200); await casa(a)
        # otra sede no se mezcla
        await casa(q); await q.locator('.soy').tap(); await q.locator('.ficha', has_text='El Tunal').tap(); await q.keyboard.press('Escape'); await puesto(q, 'Cocina'); ok(await q.locator('.reloj').count() == 0, 'El Tunal no ve los pedidos del tráiler')
        # PIN y llave nueva
        await puesto(a, 'Negocio'); await reng(a, 'El equipo'); await a.locator('.reng button').first.tap(); await btn(a, 'Poner PIN')
        for c in '2580': await a.locator('.teclado button', has_text=c).first.tap()
        await btn(a, 'Guardar'); await a.wait_for_timeout(600); h = (await tabla(a, 'people'))[0]['pinHash']; ok(h.startswith('v2$'), 'PIN guardado con sal'); await a.keyboard.press('Escape'); await reng(a, 'Ajustes'); await reng(a, 'Equipos conectados'); await a.locator('.enlace', has_text='Se perdió').tap(); await btn(a, 'Cambiar la llave'); await a.wait_for_selector('.qr img'); ok(await a.evaluate(LLAVE) != codigo, 'llave nueva: el equipo perdido queda por fuera')
        await a.keyboard.press('Escape'); await a.wait_for_timeout(300); await casa(a); antes = len(await tabla(q, 'orders')); await puesto(a, 'Caja'); await pedido(a, [('Prenzados', 1)]); await a.wait_for_timeout(2500); ok(len(await tabla(q, 'orders')) == antes, 'y ya no recibe pedidos nuevos')
        # abrir sin internet
        await a.evaluate('navigator.serviceWorker.ready.then(()=>1)'); await a.wait_for_timeout(1500); await A.set_offline(True); await a.reload(); await a.wait_for_selector('.ini'); ok(await a.evaluate("document.fonts.load('20px Prenzao').then(l=>l.length>0)"), 'abre sin internet, en el puesto donde estaba y con nuestra letra')
        await b.close()
    print(f'\n{len(MAL)} fallas'); sys.exit(bool(MAL))
asyncio.run(main())
