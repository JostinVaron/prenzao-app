import asyncio, json, uuid, urllib.request
from playwright.async_api import async_playwright
APP='http://localhost:4180/'; SRV='http://localhost:8787'; M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); wa=[]
        k=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,service_workers='block'); q=await k.new_page(); q.on('pageerror',lambda e:ok(False,f'error web {e}')); q.on('request',lambda r:'wa.me' in r.url and wa.append(r.url))
        async def pide(ruta,plato,dom=True):
            await q.goto(SRV+ruta); await q.wait_for_selector('.tarj'); await q.wait_for_timeout(500); await q.locator('.tarj',has_text=plato).first.tap(); await q.wait_for_timeout(300); await q.locator('.arm-p .btn').tap(); await q.wait_for_selector('.flota'); await q.locator('.flota').tap(); await q.wait_for_selector('.datos')
            if dom:
                await q.locator('.ops button',has_text='A domicilio').tap(); await q.locator('[type=tel]').fill('3001234567'); await q.locator('[autocomplete=street-address]').fill('Cra 1 # 2-3, torre 4 apto 5')
            await q.locator('[autocomplete=given-name]').fill('Laura'); t=await q.locator('.enviar').inner_text(); await q.locator('.enviar').tap(); await q.wait_for_selector('.seguir .seg-b'); return t.replace('\n',' '), q.url
        t,u1=await pide('/carta','Mixto'); ok('WhatsApp' not in t,f'sin ninguna app conectada el pedido entra: botón «{t}»'); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/s1.png')
        await q.goto(SRV+'/carta'); await q.locator('.donde').tap(); await q.wait_for_timeout(300); await q.screenshot(path='/tmp/s0.png'); await q.locator('.opcion',has_text='Express').tap()
        t,u2=await pide('/carta','Criolla'); print('   Express ahora:',t); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/s2.png'); txt=await q.locator('.seg-a').inner_text(); print('  ',txt.replace('\n',' | '))
        # ahora sí aparece la app del dueño, con la caja cerrada
        c=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,timezone_id='America/Bogota',service_workers='block'); await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); p=await c.new_page(); p.on('pageerror',lambda e:ok(False,f'error app {e}')); await p.goto(APP); await p.wait_for_function('window.pz')
        await p.evaluate("async()=>{const id=pz.uid();await pz.guardar('people',{id,name:'Jostin',owner:true,rol:'dueno',tono:0,active:true,createdAt:1});await pz.guardarNegocio({});await pz.motor.crear('P');await pz.ajustar({onboarded:true,sede:'tunal',personId:id,liviano:false})}")
        await p.wait_for_function("pz.estado().conexion==='enVivo'"); await p.reload(); await p.wait_for_selector('.pin')
        async def pin(x):
            for ch in x: await p.locator('.teclado button',has_text=ch).first.click()
            await p.wait_for_timeout(500)
        await pin('2580'); await pin('2580'); await p.locator('.btn',has_text='Ya lo anoté').click(); await p.wait_for_selector('.turno'); await p.locator('.enlace',has_text='Solo vengo').click(); await p.wait_for_selector('.sigue.web'); await p.wait_for_timeout(400); await p.screenshot(path='/tmp/s3.png'); ok('2 pedidos' in await p.locator('.sigue.web').inner_text(),'la entrada avisa que hay 2 pedidos esperando y pide el código')
        await p.locator('.sigue.web .entrada').fill('PRUEBAPRUEBA'); await p.locator('.sigue.web .btn').click(); await p.wait_for_timeout(2300); ok(await p.locator('.sigue.web').count()==1,'un código malo no conecta')
        r=await p.evaluate("pz.motor.pagina('PRUEBA')"); ok(r['estado']=='mia','el código bueno conecta')
        await p.wait_for_selector('.arriba'); await p.wait_for_timeout(500); o=await p.evaluate("pz.mem.orders.todos().map(o=>[o.sede,o.status,o.total,o.para||0,o.number])"); ok(len(o)==2,f'los 2 pedidos pasaron a la app: {o}')
        ok((await p.evaluate("pz.mem.turnos.todos().length"))==0,'la caja nunca se abrió')
        await p.screenshot(path='/tmp/s4.png'); await p.locator('.arriba').click(); await p.wait_for_timeout(400); await p.locator('.reng',has_text='16.500').click(); await p.wait_for_timeout(400)
        await p.locator('.plata input').fill('4000'); await p.locator('[data-g=aceptar]').click()
        await q.goto(u1); await q.wait_for_selector('.e-preparando',timeout=6000); ok(True,'aceptado con la caja cerrada y el cliente lo ve en su celular')
        # con la app bloqueada
        t,u3=await pide('/carta','Teriyaki')
        await p.reload(); await p.wait_for_selector('.pin'); await p.wait_for_selector('.arriba',timeout=9000); await p.wait_for_timeout(400); await p.screenshot(path='/tmp/s5.png'); ok(True,'con la app bloqueada también avisa')
        # sin ningún equipo prendido
        await c.close(); t,u4=await pide('/carta','Tocineta'); ok('Recibimos' in await q.locator('.seg-a').inner_text() ,'con todos los equipos apagados el pedido queda guardado')
        ok(not wa,'nunca se abrió WhatsApp'); await b.close(); print('fallas:',len(M))
asyncio.run(main())
