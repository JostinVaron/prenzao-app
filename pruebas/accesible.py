"""axe-core (las reglas automáticas de WCAG 2.2 AA) sobre cada página del sitio y cada pantalla de la app, en celular y en tableta."""
import asyncio, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, SRV
from semanas import sembrar, adentro
from orden import pide
AXE=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','node_modules','axe-core','axe.min.js')).read()
M=[]; T=[0]
async def mira(p,n):
    await p.wait_for_timeout(500)
    r=await p.evaluate("async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'],resultTypes:['violations']});return{ok:r.passes.length,v:r.violations.map(v=>[v.id,v.impact,v.nodes.length,v.nodes.slice(0,2).map(n=>n.html.slice(0,130)+' | '+(n.any[0]?.message??n.all[0]?.message??n.none[0]?.message??'').slice(0,160))])}}")
    T[0]+=1
    for v in r['v']: M.append((n,v[0])); print('FALLA',n,v)
    if not r['v']: print('OK   ',n,f"({r['ok']} reglas)")
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=844,bypass_csp=True,reduced_motion='reduce'); await sembrar(p,semanas=2); await adentro(p); await p.evaluate(AXE)
        for w,h in ((390,844),(1366,860)):
            cw=await b.new_context(viewport={'width':w,'height':h},service_workers='block',bypass_csp=True,reduced_motion='reduce'); q=await cw.new_page(); a=f'web {w}'
            for u in ('/','/carta','/ayuda','/terminos','/datos','/imprimir','/noexiste','/historia','/sedes','/alianzas','/contacto'):
                await q.goto(SRV+u); await q.wait_for_timeout(700); await q.evaluate(AXE); await mira(q,f'{a} {u}')
            await q.goto(SRV+'/carta'); await q.wait_for_timeout(700); await q.evaluate(AXE); await q.locator('.tarj').first.click(); await q.wait_for_timeout(500); await mira(q,f'{a} plato abierto'); await q.locator('.arm-p .btn').click(); await q.wait_for_timeout(1500)
            await q.goto(SRV+'/carta'); await q.wait_for_timeout(700); await q.evaluate(AXE); await q.locator('.pon').nth(1).click(); await mira(q,f'{a} recién agregado'); await q.locator('.cab button.donde').click(); await mira(q,f'{a} cómo lo quieres')
            await q.goto(SRV+'/pedido'); await q.wait_for_timeout(600); await q.evaluate(AXE); await mira(q,f'{a} pedido'); await q.locator('.paso-p .btn').click(); await q.wait_for_timeout(500); await mira(q,f'{a} falta un dato')
            await q.fill('[autocomplete=given-name]','Laura')
            if await q.locator('[type=tel]').count(): await q.fill('[type=tel]','3001234567')
            if await q.locator('[autocomplete=street-address]').count(): await q.fill('[autocomplete=street-address]','Calle 1 # 2-3 Tunal')
            await q.evaluate('scrollTo(0,0)'); await mira(q,f'{a} pedido lleno')
            o=pide(f'30111100{w%100:02d}'); await q.goto(SRV+'/seguir/'+o['id']); await q.wait_for_timeout(900); await q.evaluate(AXE); await mira(q,f'{a} seguir')
        for w,h in ((390,844),(1340,800)):
            await p.set_viewport_size({'width':w,'height':h}); a=f'app {w}'; await mira(p,f'{a} inicio')
            async def ir(d,n): await p.evaluate(f"pz.ir({d})"); await mira(p,f'{a} {n}')
            for v in ('','ventas','carta','inventario','equipo','registro','salud','pagina','legal','revisar','ajustes','sedes','tiempos','cuentas','seguridad','datos','este','equipos'): await ir("{p:'negocio',v:'%s'}"%v if v else "{p:'negocio'}",v or 'negocio')
            await ir("{p:'negocio',v:'cat',id:'prenzados'}",'categoría'); await p.locator('.reng .crece').first.click(); await mira(p,f'{a} plato'); await p.keyboard.press('Escape')
            await p.locator('.cab-q').first.click() if await p.locator('.cab-q').count() else None; await mira(p,f'{a} ayudante'); await p.keyboard.press('Escape')
            await ir("{p:'caja'}",'caja'); await ir("{p:'cocina'}",'cocina'); await ir("{p:'domicilios'}",'domicilios')
            await p.locator('.cab-l').first.click(); await p.wait_for_timeout(400)
        await b.close()
    print(f'{T[0]} pantallas,',len(M),'fallas',sorted(set(x[1] for x in M)))
if __name__=='__main__': asyncio.run(main())
