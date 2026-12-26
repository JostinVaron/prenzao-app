#!/usr/bin/env python3
"""Recorrido completo con dos equipos reales (navegadores) y un servidor local. Falla con código 1 si algo no cuadra.
  npm run build && npx vite preview --port 4173 &   ·   cd servidor && npx wrangler dev --port 8787 &   ·   python3 pruebas/recorrido.py"""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright, Locator
SRV = os.environ.get('SRV', 'http://localhost:8787'); URL = os.environ.get('URL_APP', 'http://localhost:4180/')
MAL = []
def ok(c, m): print('OK   ' if c else 'FALLA', m); c or MAL.append(m)
_t = Locator.tap
async def _tap(s, **k): await s.evaluate("e=>e.scrollIntoView({block:'center'})"); await _t(s, **k)
Locator.tap = _tap
async def tabla(p, t): return await p.evaluate("t=>pz.db.table(t).toArray()", t)
async def btn(p, t): await p.locator('.btn:not([disabled])', has_text=t).last.tap()
async def reng(p, t): await p.locator('.reng, .tb, .piso, .gente button.crece', has_text=t).first.tap()
async def capa(p, t): await p.locator('.capa', has_text=t).first.tap()
async def casa(p): await p.locator('.cab-l').last.tap(); await p.wait_for_selector('.puestos')
async def puesto(p, t): await capa(p, t); await p.wait_for_selector('.pz'); await p.wait_for_timeout(700)
async def pin(p, x):
    for c in x: await p.locator('.teclado button', has_text=c).first.tap()
    await p.wait_for_timeout(450)
async def cat(p, c, i): await p.locator('.tm-cats button', has_text=c).tap(); await p.wait_for_timeout(120); await p.locator('.tm-lista section', has=p.locator('h2', has_text=c)).locator('.tm-p > button:first-child').nth(i).tap(); await cierra(p)
async def cierra(p):
    await p.wait_for_timeout(80); x = p.locator('.bu-x')
    if await x.count(): await x.tap()
async def cuenta(p):
    v = p.locator('button[data-g=ver-cuenta]')
    if await v.count(): await v.tap()
async def pedido(p, items, pagar=True):
    for c, i in items: await cat(p, c, i)
    await p.locator('[data-g=cobrar]').first.tap()
    if pagar: await p.locator('.ya-cobre').tap()
    else: await p.locator('[data-g=metodo]').tap(); await p.locator('.ficha', has_text='Aún no paga').tap(); await btn(p, 'Dejarlo esperando')
    await p.wait_for_selector('.hecho'); n = await p.locator('.sand .num').inner_text(); await btn(p, 'Otro pedido'); await p.wait_for_selector('.tomar'); return n
CODIGO = "pz.motor.codigo(false)"
def limpio(l):
    def f(v): return {k: f(w) for k, w in v.items() if w is not None and k not in ('lastNudgeAt', 'photo')} if isinstance(v, dict) else [f(w) for w in v] if isinstance(v, list) else v
    return json.dumps(sorted((f(o) for o in l), key=lambda o: o['id']), sort_keys=True)

async def turno(p, base=None):
    # empezar turno: los pasos que toquen, y al final los puestos
    for _ in range(6):
        await p.wait_for_selector('.turno, .puestos, .tomar')
        if not await p.locator('.turno').count(): return
        for t in ('Empezar turno', 'Abrir con', 'Hay de todo'):
            if await p.locator('.turno .btn', has_text=t).count(): await btn(p, t); break
        await p.wait_for_timeout(350)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        async def equipo(w, h):
            c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, locale='es-CO', timezone_id='America/Bogota', permissions=['clipboard-read', 'clipboard-write'])
            await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')")
            p = await c.new_page(); p.set_default_timeout(9000); p.on('pageerror', lambda e: ok(False, f'error en pantalla: {e}')); await p.goto(URL); return c, p
        A, a = await equipo(1005, 601)
        await reng(a, 'Empezar aquí'); await a.locator('.entrada').fill('Persona de prueba'); await btn(a, 'Seguir')
        await a.locator('.ficha', has_text='Express').tap(); await btn(a, 'Seguir'); await pin(a, '1234'); ok('adivina' in await a.locator('.pin p').inner_text(), 'rechaza un PIN fácil')
        await pin(a, '2580'); await pin(a, '2580'); rec = await a.locator('.codigo').inner_text(); await btn(a, 'Ya lo anoté'); await turno(a, 0); ok(True, 'primer equipo listo, con dueño y PIN')
        h = (await tabla(a, 'people'))[0]; ok(h['pinHash'].startswith('v2$') and '2580' not in json.dumps(h) and rec not in json.dumps(h), 'ni el PIN ni el código quedan escritos')
        await puesto(a, 'Negocio'); await reng(a, 'El equipo'); await btn(a, 'Agregar persona'); await a.locator('[aria-modal] .entrada').first.fill('Cajera prueba'); await btn(a, 'Guardar'); await a.wait_for_timeout(300); await casa(a)
        alto = "Math.round(document.querySelector('.capa').getBoundingClientRect().top)"; await a.wait_for_timeout(1500); y0 = await a.evaluate(alto)
        await puesto(a, 'Caja'); n1 = await pedido(a, [('Prenzaos', 0)]); n2 = await pedido(a, [('Hamburguesas', 0), ('Prenzaos', 2)], False); ok((n1, n2) == ('1', '2'), 'dos pedidos, uno pago y otro por cobrar')
        await casa(a); y1 = await a.evaluate(alto); await a.wait_for_timeout(1500); ok(y0 == y1 == await a.evaluate(alto), 'los puestos no se corren debajo del dedo cuando aparece un aviso'); await puesto(a, 'Caja')
        codigo = await a.evaluate(CODIGO)
        B, q = await equipo(360, 740)
        await reng(q, 'Conectar con otro equipo'); await q.locator('.entrada').fill(codigo); await btn(q, 'Conectar'); await q.locator('.btn:not([disabled])', has_text='Seguir').tap(timeout=25000)
        await q.locator('.ficha', has_text='Express').tap(); await btn(q, 'Seguir'); await reng(q, 'Persona de prueba'); await pin(q, '1379'); ok(await q.locator('.puestos').count() == 0, 'el segundo equipo no abre con un PIN errado'); await q.wait_for_timeout(300); await pin(q, '2580'); await turno(q)
        await puesto(q, 'Cocina'); ok(await q.locator('.reloj .num').inner_text() == '1' and await q.locator('.siguen .num').count() == 0, 'la cocina solo recibe el que está pago')
        await a.locator('.pend', has_text='cobrar').tap(); await a.locator('.reng').first.tap(); await a.locator('.ya-cobre').tap(); await a.wait_for_selector('.hecho'); ok('cocina' in (await a.locator('.hecho').inner_text()).lower(), 'paga el que esperaba'); await btn(a, 'Otro pedido'); await q.locator('.siguen h2', has_text='2').wait_for(); ok(True, 'y ahí sí entra a la cocina')
        t = time.time(); n3 = await pedido(a, [('Hot dogs', 0)]); await q.locator('.siguen h2', has_text='3').wait_for(); ok(True, f'pedido nuevo en la cocina (con todo el cobro) en {time.time()-t:.1f} s')
        # herramientas de la cocina
        c1 = q.locator('[data-g=cosa]').first; await c1.tap(); ok('plancha' in await q.locator('.cosa').first.inner_text(), 'un toque: en la plancha'); await c1.tap(); ok('Hecho' in await q.locator('.cosa').first.inner_text(), 'otro toque: hecho'); x=await q.evaluate("(()=>{const c=document.querySelector('.cosa'),r=c.getBoundingClientRect(),p=document.querySelector('.foco').getBoundingClientRect();return [r.height,p.height,getComputedStyle(c).position,getComputedStyle(c).backgroundColor]})()"); ok(x[0]<240 and x[2] in ('relative','static') and '36, 27, 19' not in x[3],f'y lo hecho no tapa los demás platos: {x}')
        await q.locator('.lleva').first.tap(); ok(await q.locator('.ingr li').count() > 2, 'la cocina ve qué lleva'); await q.keyboard.press('Escape'); await q.wait_for_timeout(300)
        await q.locator('[data-g=avisar]').tap(); await reng(q, '5 minutos'); await a.locator('.aviso', has_text='Se demora 5 minutos').wait_for(); ok(True, 'el aviso de la cocina llega a la caja'); await a.locator('.aviso button', has_text='Visto').tap()
        await q.locator('[data-g=acabo]').tap(); await q.locator('.reng', has_text='Tocineta').first.locator('.btn').tap(); await btn(q, 'Dejar de vender'); await a.locator('.tm-p.agotado').first.wait_for(); await a.wait_for_timeout(500); m = await a.locator('.tm-p.agotado').count(); ok(m >= 8, f'se acabó la tocineta: {m} platos salen de la caja de una'); await q.locator('.reng', has_text='Tocineta').first.locator('.btn').tap(); await a.locator('.tm-p.agotado').first.wait_for(state='detached'); await q.keyboard.press('Escape'); await q.wait_for_timeout(300)
        await btn(q, 'Listo el 1'); await a.locator('.pend', has_text='entregar').wait_for(); ok(True, 'lo listo aparece en la caja')
        await q.locator('.aviso button', has_text='Deshacer').tap(); await a.locator('.pend', has_text='entregar').wait_for(state='detached'); ok(True, 'deshacer viaja al otro equipo')
        # dejar en espera y retomar
        await cat(a, 'Prenzaos', 1); await a.locator('.enlace', has_text='espera').tap(); ok(await a.locator('.cta-r').count() == 0, 'queda en espera y la caja libre'); await a.locator('.pend', has_text='espera').tap(); await a.locator('.reng').first.tap(); ok(await a.locator('.cta-r').count() == 1, 'y se retoma igual'); await a.locator('.enlace', has_text='Borrar todo').tap()
        # sin internet los dos: cambios cruzados sobre el mismo pedido
        await A.set_offline(True); await B.set_offline(True)
        await a.locator('[data-g=menu]').tap(); await reng(a, 'Pedidos de hoy'); await a.locator('button.reng', has_text='Hamburguesa').first.tap(); await reng(a, 'Cambiar el pedido'); await cat(a, 'Patacones', 0); await btn(a, 'Guardar'); await a.wait_for_selector('.cta-nada')
        await q.locator('.vistas button', has_text='Todos').tap(); await btn(q, 'Listo el 2'); await q.locator('.vistas button', has_text='Uno').tap(); await casa(q); await puesto(q, 'Caja'); m4 = await pedido(q, [('Prenzaos', 3)]); k4 = await pedido(a, [('Prenzaos', 4)]); ok(m4 == k4 == '4', 'sin señal los dos siguen vendiendo')
        await A.set_offline(False); await B.set_offline(False)
        for i in range(45):
            await a.wait_for_timeout(700); x, y = await tabla(a, 'orders'), await tabla(q, 'orders')
            if limpio(x) == limpio(y) and len(x) == 5: break
        ok(limpio(x) == limpio(y) and len(x) == 5, f'al volver la señal quedan idénticos ({len(x)} pedidos)')
        d = next(o for o in x if o['number'] == 2); ok(len(d['items']) == 3 and d['status'] == 'listo', 'ni el cambio de la caja ni el «listo» de la cocina se perdieron')
        await casa(a); await puesto(a, 'Cocina'); nums = {await a.locator('.reloj .num').inner_text(), *(await a.locator('.siguen .num').all_inner_texts())}; ok('4B' in nums, f'los dos números 4 se distinguen: {sorted(nums)}')
        # WhatsApp escrito por una persona
        await casa(a); await puesto(a, 'Caja'); await a.locator('[data-g=menu]').tap(); await reng(a, 'WhatsApp'); await a.locator('textarea').fill('Hola buenas noches 😋 me regala 2 prenzados mexicanos y una salchipapa de la casa sin huevo, con 100 mil. cra 26 # 48c-07 sur, soy Camila 3001234567 urgente'); await btn(a, 'Leer pedido')
        t = await a.locator('.cta').inner_text(); ok('Prenzao Mexicano' in t and 'Salchipapa De la Casa' in t and 'huevo' in t.lower(), 'lee el mensaje de WhatsApp'); ok('cra 26 # 48c-07 sur' in t.lower(), 'saca la dirección')
        await a.locator('[data-g=cobrar]').tap(); ok('$100.000' in await a.locator('.vueltas > div').first.inner_text(), 'y el billete con que paga'); await a.locator('[data-g=metodo]').tap(); await a.locator('.ficha', has_text='Aún no paga').tap(); await btn(a, 'Dejarlo esperando'); await a.wait_for_selector('.hecho')
        n = await a.locator('.sand .num').inner_text(); await btn(a, 'Otro pedido'); await a.locator('[data-g=menu]').tap(); await reng(a, 'Pedidos de hoy'); await a.locator('button.reng', has_text='Salchipapa').first.tap(); await reng(a, 'Cocinar sin cobrar'); await a.wait_for_timeout(300); await casa(a); await puesto(a, 'Cocina'); ok(await a.locator('.reloj .num').inner_text() == n, 'el que tiene afán sale de primero'); await btn(a, f'Listo el {n}')
        # domicilio completo desde el otro equipo
        await casa(q); await puesto(q, 'Domicilios'); await q.locator('.reng', has_text='cra 26').tap(); await btn(q, 'Salir con 1'); await q.wait_for_selector('.dir'); tx = await q.locator('.pz').inner_text(); ok('Lleva' in tx and 'de vueltas' in tx, 'la ruta dice cuánto cambio llevar')
        await q.locator('.enlace', has_text='No lo pude').tap(); await q.locator('.ficha', has_text='No abrieron').tap(); await btn(q, 'Volver con el pedido'); await q.locator('.reng', has_text='cra 26').tap(); await btn(q, 'Salir con 1'); await q.wait_for_selector('.dir'); ok(True, 'un domicilio sin entregar vuelve a la lista y sale otra vez')
        await btn(q, 'Ya llegué'); await q.locator('.ya-cobre').tap(); await q.wait_for_timeout(700); o = next(o for o in await tabla(q, 'orders') if str(o['number']) == n); ok(o['status'] == 'entregado' and o['payStatus'] == 'pagado', 'domicilio entregado y cobrado')
        # caja: lo esperado = efectivo de verdad
        for i in range(20):
            await a.wait_for_timeout(400); os_ = await tabla(a, 'orders')
            if any(x['number'] == o['number'] and x['status'] == 'entregado' for x in os_): break
        ef = sum(p['monto'] for x in os_ for p in x['payments'] if p['metodo'] == 'efectivo' and not p.get('anulado'))
        await casa(a); await puesto(a, 'Caja'); await a.locator('[data-g=menu]').tap(); await reng(a, 'La plata'); v = await a.locator('.van .precio').inner_text(); ok(int(v.replace('$', '').replace('.', '')) == ef, f'la caja cuadra con los pagos: {v}')
        await casa(a)
        # permisos: la cajera no ve el negocio y para cancelar algo pago necesita al dueño
        await a.locator('.soy button').last.tap(); await reng(a, 'Cajera prueba'); await pin(a, '3691'); await pin(a, '3691'); await a.wait_for_timeout(400); await turno(a); ok(await a.locator('.capa', has_text='Negocio').count() == 0, 'la cajera no ve el negocio')
        await puesto(a, 'Caja'); await a.locator('[data-g=menu]').tap(); await reng(a, 'Pedidos de hoy'); await a.locator('button.reng', has_text='Hot dog').first.tap(); await a.locator('.reng, .enlace, .btn', has_text='Cancelar').last.tap(); await a.locator('.ficha').first.tap(); await a.locator('[aria-modal] .pie .btn').last.tap(); await a.locator('.reng', has_text='en efectivo').tap(); await a.wait_for_selector('.pin'); ok(True, 'cancelar pregunta cómo se devuelve la plata y pide permiso'); await pin(a, '3691'); await a.wait_for_timeout(500); st = next(x for x in await tabla(a, 'orders') if x['number'] == 3)['status']; ok(st != 'cancelado', 'el PIN de la cajera no autoriza')
        await pin(a, '2580'); await a.wait_for_timeout(900); st = next(x for x in await tabla(a, 'orders') if x['number'] == 3)['status']; ok(st == 'cancelado', 'el del dueño sí'); rg = await tabla(a, 'registro'); ok(any(x['tipo'] in ('cancelacion', 'autorizacion') and x.get('autorizo') for x in rg), 'y queda en el registro quién lo hizo y quién autorizó')
        # recuperar el PIN y bloqueo
        await a.reload(); await a.wait_for_selector('.pin'); ok(True, 'al volver a abrir pide PIN')
        await a.locator('.txt', has_text='No soy yo').tap(); await reng(a, 'Persona de prueba')
        for _ in range(5): await pin(a, '0000'); await a.wait_for_timeout(250)
        ok('Espera' in await a.locator('.pin p').inner_text(), 'cinco errores y toca esperar'); await a.evaluate("localStorage.removeItem('pz.intentos')"); await a.reload(); await a.wait_for_selector('.pin')
        if await a.locator('.pin h3', has_text='Cajera').count(): await a.locator('.txt', has_text='No soy yo').tap(); await reng(a, 'Persona de prueba')
        await a.locator('.enlace', has_text='Olvidé').tap(); await a.locator('.entrada').fill(rec); await btn(a, 'Seguir'); await pin(a, '4682'); await pin(a, '4682'); await btn(a, 'Ya lo anoté'); await a.wait_for_selector('.puestos, .pz'); ok(True, 'el código de recuperación deja crear otro PIN')
        if await a.locator('.pz').count(): await casa(a)
        # otra sede no se mezcla
        await casa(q); await q.locator('.soy button').first.tap(); await reng(q, 'Tunal'); await q.wait_for_timeout(300); await puesto(q, 'Cocina'); ok(await q.locator('.reloj').count() == 0, 'Tunal no ve los pedidos de Express')
        # llave nueva
        await puesto(a, 'Negocio'); await reng(a, 'Ajustes'); await reng(a, 'Equipos conectados'); await a.locator('.enlace', has_text='llave nueva').tap(); await btn(a, 'Cambiar la llave'); await a.wait_for_selector('.teclado'); await pin(a, '4682'); await reng(a, 'Para el equipo'); await a.wait_for_selector('.qr img'); nueva = await a.evaluate(CODIGO); ok(nueva and nueva.split('.')[1] != codigo.split('.')[1], 'llave nueva: el equipo perdido queda por fuera')
        await a.keyboard.press('Escape'); await a.wait_for_timeout(300); await casa(a); antes = len(await tabla(q, 'orders')); await puesto(a, 'Caja'); await pedido(a, [('Prenzaos', 1)]); await a.wait_for_timeout(2500); ok(len(await tabla(q, 'orders')) == antes, 'y ya no recibe pedidos nuevos')
        # abrir sin internet
        await a.evaluate('navigator.serviceWorker.ready.then(()=>1)'); await a.wait_for_timeout(1500); await A.set_offline(True); await a.reload(); await a.wait_for_selector('.pin'); await pin(a, '4682'); await a.wait_for_selector('.tomar'); ok(await a.evaluate("document.fonts.load('20px Prenzao').then(l=>l.length>0)"), 'abre sin internet, en el puesto donde estaba y con nuestra letra')
        await b.close()
    print(f'\n{len(MAL)} fallas'); sys.exit(bool(MAL))
asyncio.run(main())
