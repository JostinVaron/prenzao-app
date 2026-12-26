"""Cada pantalla de la app y de la página en siete tamaños: nada se sale, nada se corta, ningún texto queda tapado y todo lo que se toca mide al menos 44 px (norma: 24)."""
import asyncio, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, SRV
from semanas import sembrar, adentro
from orden import pide
M=[]; T=[0]; F=sys.argv[1] if len(sys.argv)>1 else ''
MIRA="""()=>{const v=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.opacity!=='0'&&!e.closest('[inert],.oculto,[aria-hidden=true]')};
const raiz=[...document.querySelectorAll('.encima')].pop()??document.body,m=raiz.querySelector('.medio');
const sale=Math.max(document.documentElement.scrollWidth-innerWidth,m?m.scrollWidth-m.clientWidth:0);
const chico=[...raiz.querySelectorAll('button,a[href],select,input:not([type=radio]):not([type=checkbox]),summary')].filter(v).map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.width),Math.round(r.height),e]}).filter(([w,h,e])=>(h<44||w<(h>90?40:44))&&!e.closest('p,li>div,.texto,dd,.gris,.aviso,.apunte')).map(([w,h,e])=>`${w}x${h} ${e.className||e.tagName} «${(e.innerText||e.ariaLabel||'').slice(0,24)}»`);
const corta=[...raiz.querySelectorAll('button,h1,h2,.pr,b')].filter(v).filter(e=>e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='visible'&&e.clientWidth>0&&!e.closest('.capa,.tb,.piso')).map(e=>`${e.className||e.tagName} «${e.innerText.slice(0,30)}»`);
const est=document.createElement('style');est.textContent='*{pointer-events:auto!important}';document.head.append(est);const tapa=[];const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT);
for(let n;(n=w.nextNode());){const e=n.parentElement;if(!n.data.trim()||!e||!v(e)||e.closest('script,style,svg')||e.closest('details:not([open])')&&!e.closest('summary'))continue;const g=document.createRange();g.selectNodeContents(n);for(const r of g.getClientRects()){if(r.width<6||r.height<6)continue;for(const k of[.15,.5,.85]){const x=r.left+r.width*k,y=r.top+r.height/2;if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;let c=e.parentElement,fuera=false;for(;c;c=c.parentElement){const o=getComputedStyle(c);if(o.overflowX!=='visible'||o.overflowY!=='visible'){const q=c.getBoundingClientRect();if(x<q.left+3||x>q.right-3||y<q.top+3||y>q.bottom-3){fuera=true;break}}}
if(fuera||e.closest('.lema'))continue;const a=document.elementFromPoint(x,y);if(!a||a===e||e.contains(a)||a.contains(e)||a.closest('label')===e.closest('label')&&a.closest('label'))continue;let f=a,fijo=false;for(;f&&!f.contains(e);f=f.parentElement)if(/fixed|sticky/.test(getComputedStyle(f).position))fijo=true;if(!fijo)tapa.push(`«${n.data.trim().slice(0,24)}» tapado por ${String(a.className?.baseVal??a.className)||a.tagName}`)}}}est.remove();
return{sale,tapa:[...new Set(tapa)].slice(0,4),chico:[...new Set(chico)].slice(0,5),corta:[...new Set(corta)].slice(0,4)}}"""
async def mira(p,n):
    await p.wait_for_timeout(260); r=await p.evaluate(MIRA); T[0]+=1
    if F: await p.screenshot(path=f"{F}/{n.replace(' ','_').replace('/','-')}.png")
    if r['sale']>0 or r['chico'] or r['corta'] or r['tapa']: M.append(n); print('FALLA',n,r)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=844,reduced_motion='reduce'); er=[]; p.on('pageerror',lambda e:er.append(str(e))); await sembrar(p,semanas=3); await adentro(p)
        await p.evaluate("(async()=>{const m=pz.uid(),q=pz.uid();await pz.guardar('insumos',{id:m,nombre:'Queso mozzarella',unidad:'g',active:true,sort:1,paquete:{nombre:'Bloques',trae:2500,precio:52000}});await pz.guardar('insumos',{id:q,nombre:'Pan de prenzao',unidad:'und',active:true,sort:0});for(const x of pz.mem.products.todos())if(x.category==='prenzados')await pz.guardar('products',{...x,gasta:[{i:m,n:60},{i:q,n:1}]});await pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:m,tipo:'conteo',n:2400});await pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:q,tipo:'conteo',n:4});await pz.crearPedido({channel:'llevar',items:[{id:'a',productId:'prenzado-mixto',name:'Prenzao Mixto',price:16500,qty:2,note:'Sin tomate'}],deliveryFee:0,customer:{name:'Laura'},payments:[pz.nuevoPago('efectivo',33000)]})})()"); await p.wait_for_timeout(800)
        for w,h in ((360,640),(390,844),(800,1280),(1005,601),(1280,800),(1366,768)):
            await p.set_viewport_size({'width':w,'height':h}); a=f'app {w}x{h}'
            async def ir(d,n): await p.evaluate(f"pz.ir({d})"); await mira(p,f'{a} {n}')
            for v in ('','ventas','carta','inventario','equipo','registro','salud','pagina','legal','revisar','ajustes','sedes','tiempos','cuentas','seguridad','datos','este','equipos'): await ir("{p:'negocio',v:'%s'}"%v if v else "{p:'negocio'}",v or 'negocio')
            await ir("{p:'negocio',v:'inventario'}",'inventario2'); await p.locator('.insu').first.click(); await mira(p,f'{a} insumo'); await p.keyboard.press('Escape'); await p.get_by_role('button',name='Contar',exact=True).click(); await mira(p,f'{a} contar'); await p.keyboard.press('Escape')
            await ir("{p:'negocio',v:'cat',id:'hamburguesas'}",'categoria'); await p.locator('.reng .crece').first.click(); await mira(p,f'{a} plato'); await p.locator('.ings .ing').first.click(); await mira(p,f'{a} plato ingrediente'); await p.keyboard.press('Escape')
            await ir("{p:'caja'}",'caja'); await ir("{p:'caja',v:'plata'}",'plata'); await ir("{p:'cocina'}",'cocina'); await p.locator('.cab-q').first.click(); await mira(p,f'{a} ayudante'); await p.locator('.pide input').fill('que se esta acabando'); await p.keyboard.press('Enter'); await mira(p,f'{a} respuesta'); await p.keyboard.press('Escape'); await ir("{p:'domicilios'}",'domicilios')
            await p.locator('.cab-l').first.click(); await mira(p,f'{a} inicio')
        print('errores app',er[:3]); er2=[]
        o=pide('3011110001')
        for w,h in ((320,640),(390,844),(820,1180),(1366,768),(844,390)):
            cw=await b.new_context(viewport={'width':w,'height':h},service_workers='block',reduced_motion='reduce'); q=await cw.new_page(); q.on('pageerror',lambda e:er2.append(str(e))); a=f'web {w}x{h}'
            for u in ('/','/carta','/ayuda','/terminos','/datos','/imprimir','/noexiste','/historia','/sedes','/alianzas','/contacto','/seguir/'+o['id']): await q.goto(SRV+u); await q.wait_for_timeout(400); await mira(q,f"{a} {u.split('/')[1] or 'inicio'}")
            await q.goto(SRV+'/carta'); await q.wait_for_timeout(400); await q.locator('.tarj').first.click(); await mira(q,f'{a} plato'); await q.locator('.arm-p .btn').click(); await q.wait_for_timeout(900); await q.locator('.pon').nth(1).click(); await mira(q,f'{a} agregado'); await q.evaluate('scrollTo(0,1500)'); await mira(q,f'{a} bajando'); await q.locator('.cab button.donde').click(); await mira(q,f'{a} como'); await q.goto(SRV+'/pedido'); await q.wait_for_timeout(350)
            for y in (0,500,1100): await q.evaluate(f'scrollTo(0,{y})'); await mira(q,f'{a} pedido{y}')
            await q.evaluate("localStorage.setItem('pz.letra','true')"); await q.goto(SRV+'/carta'); await q.wait_for_timeout(400); await mira(q,f'{a} letra grande'); await q.goto(SRV+'/pedido'); await q.wait_for_timeout(400); await mira(q,f'{a} letra grande pedido')
            await cw.close()
        print('errores web',er2[:3]); await b.close()
        if er or er2: M.append('errores')
    if not M: print(f'OK    {T[0]} pantallas sin nada que se salga, se corte o sea difícil de tocar')
    print(f'{T[0]} pantallas,',len(M),'fallas')
if __name__=='__main__': asyncio.run(main())
