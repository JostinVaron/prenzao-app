# Casos de la vida real que no son el camino feliz: mesa con QR, local cerrado, sin llave, plata que llega tarde, dos pestañas, devolver y cambiar el pedido.
import asyncio, json, sys, time, uuid, urllib.request
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, SRV
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
def http(u,d=None,hd={}):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u if u.startswith('http') else SRV+u,data=json.dumps(d).encode() if d is not None else None,headers={'content-type':'application/json',**hd})).read())
    except urllib.error.HTTPError as e: return json.loads(e.read())
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=360,h=780); await p.wait_for_timeout(1300); t=await p.evaluate("pz.motor.timbre()"); av=lambda i,x: http(t['url'].replace('?timbre','?aviso'),{'id':i,'texto':x,'at':int(time.time()*1000)},{'authorization':'Bearer '+t['clave']}); ver=lambda i: http('/api/pedido/'+i)
        k=await b.new_context(viewport={'width':360,'height':780},has_touch=True,is_mobile=True,service_workers='block'); q=await k.new_page(); q.on('pageerror',lambda e:ok(False,f'error web {e}')); q.on('console',lambda m:m.type=='error' and 'aaaaaaaa-1111' not in m.text+str(m.location) and ok(False,'consola '+m.text[:200])); q.on('dialog',lambda d:asyncio.create_task(d.dismiss()))
        async def arma(plato='Mixto'):
            await q.wait_for_selector('.tarj'); await q.wait_for_timeout(300); await q.locator('.tarj',has_text=plato).first.tap(); await q.wait_for_timeout(400); await q.locator('.arm-p .btn').tap(); await q.wait_for_selector('.flota'); await q.locator('.flota').tap(); await q.wait_for_selector('.paso-p'); await q.wait_for_timeout(250)
        pie=q.locator('.paso-p .btn')
        # guardado de una versión anterior de la página
        await q.goto(SRV+'/'); await q.evaluate("localStorage.setItem('pz.ultimo',JSON.stringify({id:'aaaaaaaa-1111-2222-3333-444444444444',at:Date.now()}))"); await q.reload(); await q.wait_for_timeout(1500); ok(await q.evaluate("localStorage.getItem('pz.ultimo')")=='null','un pedido viejo que ya no existe no se queda pegado')
        # mesa 2
        await q.goto(SRV+'/2'); await arma(); await pie.tap(); await q.wait_for_timeout(300); ok('mesa 2' in await q.locator('.gr').first.inner_text(),'desde el QR de la mesa ya sabe la mesa'); await pie.tap(); await q.wait_for_timeout(300); ok(await q.locator('[type=tel]').count()==0,'en la mesa solo pide el nombre'); await q.locator('[autocomplete=given-name]').fill('Mesa'); await pie.tap(); await q.wait_for_timeout(300); await pie.tap(); await q.wait_for_selector('.tres'); i=q.url.split('/')[-1]; o=ver(i); ok(o['punto']==2 and o['estado']=='porpagar','en la mesa también se paga primero')
        # dos pestañas viendo lo mismo
        q2=await k.new_page(); await q2.goto(q.url); await q2.wait_for_selector('.tres')
        # se equivocó: cambia el pedido y conserva lo que llevaba
        await q.locator('button.link',has_text='Me equivoqué').tap(); await q.wait_for_selector('.paso'); ok(await q.locator('.lin').count()==1 and ver(i)['estado']=='vencido','cambiar el pedido cierra el anterior y conserva los platos'); await q2.wait_for_timeout(500); ok('venció' in await q2.locator('.pago').inner_text(),'la otra pestaña se entera'); await q2.close()
        ok(av('r0',f"Recibiste ${o['total']}")['usado'] and ver(i)['pagado'],'si de todas formas envió la plata del anterior, se reconoce y se cocina'); 
        await q.goto(SRV+'/carta'); await q.wait_for_timeout(500)
        # sale de la página mientras paga y vuelve
        await q.goto(SRV+'/pedido'); await q.wait_for_selector('.paso-p')
        while not await q.locator('.tres').count() and '/pedido' in q.url: await pie.tap(); await q.wait_for_timeout(500)
        await q.wait_for_selector('.tres'); i=q.url.split('/')[-1]; o=ver(i); await k.set_offline(True); av('r1',f"Te llegaron ${o['total']}"); await q.wait_for_timeout(1500); await k.set_offline(False); await q.wait_for_selector('.e-preparando',timeout=15000); ok(True,'se quedó sin señal mientras pagaba: al volver ya sale pagado')
        # cancelado con devolución: el cliente escribe su llave una vez y nadie la cambia
        await p.evaluate(f"pz.cancelar('web-{i}','Se acabó un ingrediente','pendiente')"); await q.wait_for_selector('.caja form',timeout=5000); await q.locator('.caja input').fill('3001234567'); await q.locator('.caja .btn').tap(); await q.wait_for_timeout(600); http(f'/api/pedido/{i}/devolver',{'llave':'@ladron'}); ok(ver(i)['devol']['llave']=='3001234567','la llave de la devolución no se puede cambiar después'); await q.goto(SRV+'/'); await q.wait_for_timeout(800); ok('Te devolvemos' in await q.locator('.viva').inner_text(),'la barra dice que se le devuelve'); await p.evaluate(f"pz.devolverPlata('web-{i}','transferencia')"); await q.wait_for_timeout(900); ok('Te devolvimos' in await q.locator('.viva').inner_text(),'y cambia sola cuando sale la plata')
        # local cerrado: paga hoy, se hace al abrir
        await p.evaluate("pz.guardarSede('tunal',{abre:'23:57',cierra:'23:58'})"); await q.wait_for_timeout(2000); await q.goto(SRV+'/carta'); await q.evaluate("localStorage.removeItem('pz.punto');sessionStorage.clear()"); await q.goto(SRV+'/carta'); await arma('Teriyaki'); await pie.tap(); await q.wait_for_timeout(300); await q.locator('.gr',has_text='Tunal').tap(); await q.locator('.gr',has_text='Paso por él').tap(); await q.wait_for_timeout(200); ok('abre a las' in (await q.locator('.paso').inner_text()),'cerrado: avisa que se hace al abrir'); await pie.tap(); await q.wait_for_timeout(300); await q.locator('[type=tel]').fill('3009991122'); await pie.tap(); await q.wait_for_timeout(300); await pie.tap(); await q.wait_for_selector('.tres'); i=q.url.split('/')[-1]; o=ver(i); av('r2',f"Recibiste ${o['total']}"); await q.wait_for_selector('.e-nuevo',timeout=5000); await q.wait_for_timeout(2700); ok('cuando abramos' in await q.locator('.seg-a').inner_text(),'pagado con el local cerrado: '+(await q.locator('.seg-a p').nth(1).inner_text())); s=await p.evaluate(f"pz.mem.orders.m.get('web-{i}').status"); ok(s=='nuevo','en la app espera la hora de abrir')
        # la sede se queda sin llave
        await p.evaluate("pz.guardarSede('trailer',{llave:undefined,pagos:{recoger:false,entrega:false,caja:false}})"); await q.wait_for_timeout(2000); await q.goto(SRV+'/carta'); await q.evaluate("localStorage.removeItem('pz.yo');sessionStorage.clear()"); await q.goto(SRV+'/carta'); await arma('Mixto'); await pie.tap(); await q.wait_for_timeout(300); await q.locator('.gr',has_text='Express').tap(); await q.goto(SRV+'/pedido'); await q.wait_for_timeout(700); ok('no recibe pedidos' in await q.locator('.paso').inner_text(),'sin llave lo dice de entrada, no al final')
        await b.close()
    print(len(M),'fallas',M)
asyncio.run(main())
