import asyncio,sys; sys.path.insert(0,'/home/claude/prenzao-app/pruebas')
from playwright.async_api import async_playwright
from siembra import equipo,SRV
from semanas import adentro
from orden import pide
D='/home/claude/aud/n/'
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=800,h=1340); await adentro(p)
        for a,w,h in (('cel',390,844),('pc',1280,800)):
            c=await b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<900,service_workers='block'); q=await c.new_page(); er=[]; q.on('pageerror',lambda e:er.append(str(e)[:200]))
            async def f(n,full=False): await q.wait_for_timeout(900); await q.screenshot(path=f'{D}{a}-{n}.png',full_page=full)
            await q.goto(SRV+'/carta'); await q.wait_for_timeout(600); await q.locator('.lista li.on .pon').click(); await q.locator('.lista li .pon').nth(1).click(); await q.locator('.flota').click(); await q.wait_for_timeout(500)
            await q.locator('#c-dir').fill('Cra 26 # 48C-20 Sur, El Tunal'); await q.locator('.lejos .dos button').first.click(); await q.locator('#c-nom').fill('Laura'); await q.locator('#c-cel').fill('3001112233'); await q.locator('.paso-p .btn').click(); await q.wait_for_timeout(1800); await f('s-pago')
            i=q.url.split('/')[-1]; await q.goto(SRV+'/'); await f('s-isla'); await q.goto(SRV+'/seguir/'+i)
            
            u='web-'+i
            o=pide('30111'+str(10000+w),canal='domicilio',direccion='Cra 26 # 48C-20 Sur, El Tunal',cerca=True,items=[{'id':'prenzado-mixto','qty':1},{'id':'hamburguesa-criolla','qty':1}]); i=o['id']; u='web-'+i
            await q.evaluate("(i)=>localStorage.setItem('pz.ultimo',JSON.stringify({id:i,at:Date.now(),sede:'tunal',l:[{k:'a',id:'prenzado-mixto',qty:1,sin:[],extras:[]},{k:'b',id:'hamburguesa-criolla',qty:1,sin:[],extras:[]}]}))",i)
            await p.wait_for_timeout(700); await p.evaluate(f"pz.aceptar('{u}',{{minutos:15}})"); await q.goto(SRV+'/seguir/'+i)
            await q.wait_for_timeout(1500)
            for st in ('preparando','listo','enviado','entregado'):
                await p.evaluate(f"(async()=>{{const o=pz.mem.orders.m.get('{u}');await pz.guardar('orders',{{...o,status:'{st}',statusAt:Date.now(),updatedAt:Date.now(),log:[...o.log,{{at:Date.now(),status:'{st}',by:''}}]}})}})()"); await q.wait_for_timeout(3200); await f('s-'+st); print(st,(await q.inner_text('h1')))
            await q.goto(SRV+'/?regalo=PRUEBA23'); await f('s-regalo'); print(a,er)
        await b.close()
asyncio.run(main())
