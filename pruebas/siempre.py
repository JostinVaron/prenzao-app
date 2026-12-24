import asyncio, json, sys, time, uuid, urllib.request
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from siembra import equipo
from playwright.async_api import async_playwright
APP='http://localhost:4180/'; SRV='http://localhost:8787'; M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); wa=[]
        k=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,service_workers='block'); q=await k.new_page(); q.on('pageerror',lambda e:ok(False,f'error web {e}')); q.on('request',lambda r:'wa.me' in r.url and wa.append(r.url))
        async def pide(plato):
            await q.goto(SRV+'/carta'); await q.evaluate("localStorage.removeItem('pz.yo')"); await q.goto(SRV+'/carta'); await q.wait_for_selector('.tarj'); await q.wait_for_timeout(500); await q.locator('.tarj',has_text=plato).first.tap(); await q.wait_for_timeout(300); await q.locator('.arm-p .btn').tap(); await q.wait_for_selector('.flota'); await q.locator('.flota').tap(); await q.wait_for_selector('.paso-p'); pie=q.locator('.paso-p .btn')
            await pie.tap(); await q.wait_for_timeout(250); await q.locator('.gr',has_text='A domicilio').tap(); await q.locator('.gr',has_text='Tunal').tap(); await q.wait_for_timeout(200); nuevo=await q.locator('.dos [aria-pressed=true]').count()==0; await pie.tap(); await q.wait_for_timeout(150); not nuevo or ok('qué tan lejos' in await q.locator('[role=alert]').inner_text(),'antes de seguir se sabe cuánto vale el domicilio'); nuevo and (await q.locator('.dos .gr',has_text='Cerca').tap(),await pie.tap()); await q.wait_for_timeout(250)
            await q.locator('[autocomplete=given-name]').fill('Laura'); await q.locator('[type=tel]').fill('3001234567'); await q.locator('[autocomplete=street-address]').fill('Cra 1 # 2-3, torre 4 apto 5'); await pie.tap(); await q.wait_for_timeout(250); await pie.tap(); await q.wait_for_selector('.pago',timeout=8000); return q.url.split('/')[-1]
        ver=lambda i: json.loads(urllib.request.urlopen(SRV+'/api/pedido/'+i).read())
        c,p=await equipo(b,w=390,h=780); p.on('pageerror',lambda e:ok(False,f'error app {e}')); await p.wait_for_timeout(900); t=await p.evaluate("pz.motor.timbre()")
        def http(u,d=None): return json.loads(urllib.request.urlopen(urllib.request.Request(u,data=json.dumps(d).encode() if d else None,headers={'content-type':'application/json','authorization':'Bearer '+t['clave']})).read())
        banco=lambda i,v: http(t['url'].replace('?timbre','?aviso'),{'id':i,'texto':f'Recibiste ${v:,}','at':int(time.time()*1000)})
        i1=await pide('Mixto'); await q.wait_for_selector('.tres'); ok(True,'con la caja cerrada el cliente puede pagar'); banco('s1',ver(i1)['total']); await q.wait_for_selector('.e-preparando',timeout=6000); ok(await p.evaluate("pz.mem.turnos.todos().length")==0,'pago recibido y a la cocina, sin que nadie abriera la caja')
        await p.reload(); await p.wait_for_selector('.pin'); i2=await pide('Teriyaki'); banco('s2',ver(i2)['total']); await p.wait_for_selector('.arriba',timeout=9000); ok('Pedido' in await p.locator('.arriba').first.inner_text(),'con la app bloqueada también avisa'); await p.screenshot(path='/tmp/s5.png')
        # se apagan todos los equipos: no se recibe plata que nadie va a ver
        await c.close(); await asyncio.sleep(1); i3=await pide('Tocineta'); z=ver(i3); print('   recién apagados:',z['cocina'])
        for _ in range(20):
            await asyncio.sleep(10); y=await pide_api()
            if not y['cocina']: break
        ok(not y['cocina'] and not y.get('pagar'),'sin ningún equipo prendido la página no da la llave'); await q.goto(SRV+'/seguir/'+y['id']); await q.wait_for_timeout(1500); ok('Avisando' in await q.locator('.pago').inner_text(),'y le dice al cliente que aún no envíe plata'); await q.screenshot(path='/tmp/s6.png')
        # vuelve un equipo: el pago se abre solo
        n=http(t['url']+'&lector=1'); await q.wait_for_selector('.tres',timeout=6000); ok(True,'vuelve la app (aunque esté cerrada, desde el celular) y el pago se abre solo')
        ok(not wa,'nunca se abrió WhatsApp'); await b.close(); print('fallas:',len(M))
async def pide_api():
    r=urllib.request.urlopen(urllib.request.Request(SRV+'/api/pedido',data=json.dumps({'idem':str(uuid.uuid4()),'sede':'tunal','canal':'llevar','items':[{'id':'prenzado-mixto','qty':1}],'nombre':'Ana','celular':'3009998877','pago':'llave'}).encode(),headers={'content-type':'application/json'})); return json.loads(r.read())
asyncio.run(main())
