# El cupón de regalo: la tarjeta de la página, la caja que lo cobra en cero y que nadie lo use dos veces
import asyncio,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo,unir,APP,SRV
from semanas import adentro
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=1333,h=800); v=lambda q,cod,sede,para='':q.evaluate("async([codigo,sede,para])=>(await pz.motor.sala('regalo',{codigo,sede,para:para||undefined}))?.estado",[cod,sede,para])
        g=await b.new_page(); g.on('pageerror',lambda e:M.append(str(e))); await g.goto(SRV+'/?regalo=PRUEBA23'); await g.wait_for_selector('.rg'); await g.wait_for_timeout(900); await g.locator('.rg').press('Enter'); await g.wait_for_timeout(5200); ok('disponible' in await g.inner_text('body') and await g.inner_text('h1')=='Prueba','el QR abre la tarjeta con el nombre')
        await g.goto(SRV+'/?regalo=NOEXISTE'); ok('regalo está disponible' not in await g.inner_text('body') and await g.locator('.cab').count()==1,'un código inventado abre la página de siempre')
        ok(await v(p,'NOEXISTE','tunal')=='no','la caja no acepta un código inventado'); ok(await v(p,'PRUEBA23','trailer')=='otra','ni en Express')
        await adentro(p); await p.get_by_role('button',name='Caja').first.click(); await p.wait_for_selector('.tm-g'); 
        await p.evaluate("()=>{}"); await p.locator('.tm-g .pl, .tm-g button').first.click(); await p.wait_for_timeout(300)
        await p.get_by_text('Cupón de regalo').first.click(); await p.get_by_label('O escribe el código').fill('prueba23'); await p.get_by_role('button',name='Usar el cupón').click(); await p.wait_for_timeout(900)
        n0=await p.evaluate("pz.mem.orders.todos().length")
        await p.locator('.cta [data-g=cobrar], .cta .btn').last.click(); await p.wait_for_function("n=>pz.mem.orders.todos().length>n",arg=n0,timeout=8000)
        o=await p.evaluate("pz.mem.orders.todos().sort((a,b)=>b.createdAt-a.createdAt)[0]"); ok(o['total']==0 and o['descuento']==o['subtotal']>0 and o['status']=='preparando' and not o.get('espera'),f"queda en cero y entra a la cocina: {o['subtotal']} menos {o['descuento']}")
        await p.wait_for_timeout(700); ok(await p.evaluate("pz.mem.registro.todos().some(x=>/Cupón de regalo/.test(x.detalle??x.detail??JSON.stringify(x)))"),'queda escrito en Registro')
        await p.evaluate("()=>{const m=pz.mem.products.todos().find(x=>x.price===17000);const c={channel:'aqui',items:[{id:'a',productId:m.id,name:m.name,price:17000,qty:7}],name:'',phone:'',address:'',urgent:false,fee:null,descuento:0,note:'',regalo:{codigo:'PRUEBA23',para:'x'}};localStorage.setItem('pz.comanda',JSON.stringify(c))}")
        await p.reload(); await p.wait_for_function('window.pz'); await adentro(p); await p.wait_for_selector('.cta'); t=await p.locator('.cta').inner_text(); ok('100.000' in t and '19.000' in t,'el cupón cubre hasta $100.000: de $119.000 se cobran $19.000')
        await p.evaluate("localStorage.removeItem('pz.comanda')")
        ok(await v(p,'PRUEBA23','tunal')=='usado','no sirve dos veces'); ok(await v(p,'PRUEBA23','tunal','otro-pedido')=='usado','ni gastándolo directo')
        await g.goto(SRV+'/?regalo=PRUEBA23'); ok('ya se usó' in await g.inner_text('body'),'la tarjeta dice que ya se usó')
        await b.close()
    print('\n'.join(M) or 'Todo bien'); sys.exit(1 if M else 0)
asyncio.run(main())
