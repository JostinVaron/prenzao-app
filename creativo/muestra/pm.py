import asyncio
from playwright.async_api import async_playwright
async def go():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True); q=await c.new_page()
        q.on('pageerror',lambda e:print('ERR',str(e)[:300])); q.on('response',lambda r:r.status>=400 and print(r.status,r.url)); q.on('console',lambda m:m.type=='error' and print('C',m.text[:200]))
        await q.goto('http://localhost:4195/a/b/index.html'); await q.wait_for_timeout(1500); await q.screenshot(path='n/m1.png')
        await q.evaluate("(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}scrollTo(0,0)})()"); await q.screenshot(path='n/m1t.png',full_page=True)
        await q.locator('.menu-b').tap(); await q.wait_for_timeout(500); await q.locator('.indice a',has_text='La carta').tap(); await q.wait_for_timeout(900); await q.locator('.pon').nth(1).tap(); await q.wait_for_timeout(500); await q.screenshot(path='n/m2.png')
        await q.locator('.flota').tap(); await q.wait_for_timeout(900); await q.get_by_role('button',name='Cerca').tap(); await q.fill('[autocomplete=given-name]','Laura'); await q.fill('[type=tel]','3001112233'); await q.fill('[autocomplete=street-address]','Cra 1 # 2-3 Sur'); await q.locator('.paso-p .btn').tap(); await q.wait_for_timeout(1500); await q.screenshot(path='n/m3.png'); await q.wait_for_selector('.fiesta',timeout=20000); await q.wait_for_timeout(1300); await q.screenshot(path='n/m8.png')
        for i,t in enumerate((13000,9500,8500,9000)): await q.wait_for_timeout(t); await q.screenshot(path=f'n/m{4+i}.png')
        await q.go_back(); await q.wait_for_timeout(500); print(await q.evaluate('__ruta()'))
        await b.close()
asyncio.run(go())
