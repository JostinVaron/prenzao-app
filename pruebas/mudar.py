import asyncio, json, uuid, urllib.request, sys
from playwright.async_api import async_playwright
from siembra import equipo, SRV
def pedir(): return json.load(urllib.request.urlopen(urllib.request.Request(SRV+'/api/pedido',data=json.dumps({'idem':str(uuid.uuid4()),'sede':'tunal','canal':'llevar','items':[{'id':'prenzado-mixto','qty':1}],'nombre':'Laura','celular':'3001234567','pago':'efectivo'}).encode(),headers={'content-type':'application/json'})))
def ok(c,m): print('OK   ' if c else 'FALLA',m)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=360,h=780); a=pedir(); z=pedir(); await p.wait_for_timeout(900)
        await p.evaluate(f"pz.aceptar('web-{z['id']}',{{minutos:10}})"); await p.wait_for_timeout(700)
        c2=await b.new_context(viewport={'width':360,'height':780},device_scale_factor=2,has_touch=True,is_mobile=True,timezone_id='America/Bogota',service_workers='block'); await c2.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); q=await c2.new_page(); q.on('pageerror',lambda e:ok(False,str(e))); await q.goto('http://localhost:4180/'); await q.wait_for_function('window.pz'); await q.wait_for_timeout(500)
        await q.locator('.reng',has_text='Empezar aquí').tap(); await q.locator('.entrada').fill('Jostin'); await q.locator('.btn',has_text='Seguir').tap(); await q.wait_for_timeout(700); await q.screenshot(path='/tmp/m1.png')
        await q.locator('.ficha',has_text='Tunal').tap(); await q.locator('.btn',has_text='Seguir').tap(); await q.wait_for_selector('.teclado')
        async def pin():
            for ch in '2580': await q.locator('.teclado button',has_text=ch).first.tap()
            await q.wait_for_timeout(500)
        for ch in '25': await q.locator('.teclado button',has_text=ch).first.tap()
        await q.wait_for_timeout(400); await q.screenshot(path='/tmp/m2.png'); await q.locator('.teclado button',has_text='Borrar').tap(); await q.locator('.teclado button',has_text='Borrar').tap(); await pin(); await pin(); await q.locator('.btn',has_text='Ya lo anoté').tap(); await q.locator('.enlace',has_text='Solo vengo').tap(); await q.wait_for_selector('.sigue.web'); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/m3.png')
        await q.locator('.sigue.web .entrada').fill('prue-ba'+'xxxxxxx'); await q.locator('.sigue.web .btn').tap(); await q.wait_for_timeout(2200); ok(await q.locator('.sigue.web').count()==1,'código malo no pasa la página')
        r=await q.evaluate("pz.motor.pagina('PRUEBA')"); ok(r.get('estado')=='mia',f'con el código la página se pasa: {r}'); await q.wait_for_timeout(1200)
        o=await q.evaluate("pz.mem.orders.todos().map(o=>[o.status,o.total])"); ok(o==[['nuevo',16500]],f'llega solo el que nadie había aceptado: {o}')
        n=pedir(); await q.wait_for_timeout(900); ok(len(await q.evaluate("pz.mem.orders.todos()"))==2,'los nuevos llegan al equipo nuevo'); ok((await p.evaluate("pz.motor.pagina()"))['estado']=='ocupada','la instalación vieja ya no la tiene')
        s=json.load(urllib.request.urlopen(SRV+'/api/pedido/'+z['id'])); ok(s['estado']=='preparando','el cliente del pedido viejo sigue viendo el suyo')
        await q.reload(); await q.wait_for_selector('.teclado'); await pin(); await q.wait_for_timeout(500)
        if await q.locator('.enlace',has_text='Solo vengo').count(): await q.locator('.enlace',has_text='Solo vengo').tap()
        await q.evaluate("pz.crearPedido({channel:'domicilio',items:[{id:'a',productId:'prenzado-mixto',name:'Prenzado Mixto',price:16500,qty:1}],deliveryFee:3000,customer:{name:'Ana',address:'Cra 1'}}).then(o=>pz.avanzar(o.id))"); await q.wait_for_timeout(700); await q.screenshot(path='/tmp/m4.png')
        await q.locator('.capa',has_text='Caja').tap(); await q.wait_for_selector('.tm-p'); await q.wait_for_timeout(500); await q.locator('.tm-p > button').nth(0).tap(); await q.locator('.bu-f.sin').first.tap(); await q.wait_for_timeout(400); await q.screenshot(path='/tmp/m5.png'); await q.locator('[data-g=cobrar]').tap(); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/m6.png')
        await b.close()
asyncio.run(main())
