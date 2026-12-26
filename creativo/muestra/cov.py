import asyncio,os
from playwright.async_api import async_playwright
R='http://localhost:4195/a/b/'; S=set()
async def go():
    async with async_playwright() as pw:
        b=await pw.chromium.launch()
        for w,h,d in ((390,844,3),(1366,820,1),(820,1180,2),(390,844,1)):
            c=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=d,reduced_motion='reduce'); q=await c.new_page(); q.on('request',lambda r:r.url.startswith(R) and S.add(r.url[len(R):].split('?')[0])); q.on('response',lambda r:r.status>=400 and print(r.status,r.url)); q.on('pageerror',lambda e:print('ERR',str(e)[:200]))
            async def baja(): await q.evaluate("(async()=>{for(let y=0;y<document.body.scrollHeight;y+=350){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)})()"); await q.wait_for_timeout(300)
            await q.goto(R+'index.html'); await q.wait_for_timeout(700); await baja()
            for k in range(7): await q.evaluate(f"document.querySelector('.riel')?.children[{k}]?.scrollIntoView({{inline:'center',block:'nearest'}})"); await q.wait_for_timeout(120)
            async def nav(r): await q.evaluate(f"(()=>{{const a=[...document.querySelectorAll('a[href=\"{r}\"]')][0];a&&a.click()}})()"); await q.wait_for_timeout(500); await baja()
            for r in ('/historia','/sedes','/alianzas','/contacto','/ayuda','/terminos','/datos','/carta'): await nav(r)
            n=await q.locator('.tarj').count()
            for i in range(n):
                await q.evaluate(f"document.querySelectorAll('.lista li')[{i}]?.scrollIntoView({{block:'center'}})"); await q.wait_for_timeout(70)
                await q.evaluate(f"document.querySelectorAll('.tarj')[{i}].click()"); await q.wait_for_timeout(150); await q.keyboard.press('Escape'); await q.wait_for_timeout(100)
            await q.evaluate("document.querySelectorAll('.pon')[1].click()"); await q.wait_for_timeout(300); await q.evaluate("document.querySelector('.flota').click()"); await q.wait_for_timeout(500)
            await q.evaluate("[...document.querySelectorAll('.sel button')].find(b=>b.textContent.includes('Paso'))?.click()"); await q.wait_for_timeout(500); await baja()
            await q.fill('[autocomplete=given-name]','L'); await q.fill('[type=tel]','3001112233'); await q.locator('.paso-p .btn').click(); await q.wait_for_timeout(33000); await baja()
            print(w,n,len(S))
        await b.close()
asyncio.run(go())
F=[]
for d,_,fs in os.walk('/home/claude/muestra'):
    for f in fs:
        p=os.path.join(d,f); r=p[len('/home/claude/muestra/'):]
        if r not in S and r!='index.html': os.remove(p)
        else: F.append(r)
print(len(F)); open('/home/claude/aud/F.txt','w').write('\n'.join(sorted(F))); print('\n'.join(sorted(F)))
