import asyncio,sys; sys.path.insert(0,'/home/claude/prenzao-app/pruebas')
from playwright.async_api import async_playwright
from siembra import equipo,SRV
D='/home/claude/aud/n/'
Q=sys.argv[1].split(',') if len(sys.argv)>1 else ['cel']
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=800,h=1340)
        for a,w,h in (('cel',390,844),('chico',360,640),('pc',1280,800),('tab',800,1280)):
            if a not in Q: continue
            c=await b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<900,service_workers='block'); q=await c.new_page(); er=[]; q.on('pageerror',lambda e:er.append(str(e)[:200])); q.on('response',lambda r: r.status>=400 and er.append(f'{r.status} {r.url}'))
            async def f(n,full=False): await q.wait_for_timeout(700); await q.screenshot(path=f'{D}{a}-{n}.png',full_page=full)
            await q.goto(SRV+'/'); await q.wait_for_timeout(900); await f('inicio')
            H=await q.evaluate('document.documentElement.scrollHeight'); y=0
            while y<H: await q.evaluate(f'scrollTo(0,{y})'); await q.wait_for_timeout(350); y+=h*.6
            await q.wait_for_timeout(1500); await q.evaluate('scrollTo(0,0)'); await f('inicio-todo',True)
            for r in ('historia','sedes','alianzas','contacto','ayuda','noexiste'):
                await q.goto(SRV+'/'+r); await q.wait_for_timeout(500)
                H=await q.evaluate('document.documentElement.scrollHeight'); y=0
                while y<H: await q.evaluate(f'scrollTo(0,{y})'); await q.wait_for_timeout(250); y+=h*.6
                await q.wait_for_timeout(1200); await q.evaluate('scrollTo(0,0)'); await f(r,True)
            await q.goto(SRV+'/carta'); await q.wait_for_timeout(700); await f('carta'); await q.locator('.lista li.on .pon').click(); await f('carta-agrega')
            await q.evaluate("document.getElementById('hamburguesas').scrollIntoView()"); await q.wait_for_timeout(500); await q.locator('.lista li.on .pon').click(); await q.wait_for_timeout(300); await q.locator('.lista li.on .tarj').click(); await f('plato'); await q.keyboard.press('Escape')
            await q.goto(SRV+'/pedido'); await q.wait_for_timeout(600); await f('pedido'); await f('pedido-todo',True)
            await q.locator('#p-entrega .sel button',has_text='Paso por').click(); await q.evaluate('scrollTo(0,0)'); await f('pedido-llevar')
            await q.locator('.paso-p .btn').click(); await f('pedido-falta')
            await q.evaluate('scrollTo(0,0)')
            if w<900: await q.locator('.menu-b').click(); await f('menu')
            print(a,er)
        await b.close()
asyncio.run(main())
