import asyncio,sys; sys.path.insert(0,'/home/claude/prenzao-app/pruebas')
from playwright.async_api import async_playwright
from siembra import equipo,SRV
from semanas import sembrar,adentro
D='/home/claude/aud/n/'
PED="""async()=>{const it=(id,q=1,note)=>{const x=pz.mem.products.todos().find(x=>x.id===id);return{id:pz.uid(),productId:x.id,name:x.name,price:x.price,qty:q,note}};
for(const [ch,its,min,cu] of [['aqui',[it('prenzado-mexicano',2,'Uno sin cebolla'),it('prenzado-mixto',1)],13,{name:'Mesa 2'}],['domicilio',[it('hamburguesa-criolla'),it('prenzado-mixto',1,'Sin tomate')],4,{name:'Laura',phone:'3001112233',address:'Cra 26 # 48C-20 Sur, torre 2 apto 301'}],['llevar',[it('prenzado-mixto',3)],2,{name:'Andrés'}],['domicilio',[it('patacon-mixto')],1,{name:'Camila',phone:'3001112299',address:'Cl 48C # 25-10 Sur'}]]){const s=its.reduce((a,x)=>a+x.price*x.qty,0);const o=await pz.crearPedido({channel:ch,items:its,deliveryFee:0,customer:cu,note:''},[pz.nuevoPago('efectivo',s)]);const v=Date.now()-min*6e4;await pz.guardar('orders',{...pz.mem.orders.m.get(o.id),createdAt:v,statusAt:v,entro:v,log:[{at:v,status:'preparando',by:''}]})}}"""
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=800,h=1340); er=[]; p.on('pageerror',lambda e:er.append(str(e)[:200])); await sembrar(p,semanas=5); await adentro(p); await p.evaluate(PED)
        await p.evaluate("(async()=>{const m=pz.uid(),q=pz.uid();await pz.guardar('insumos',{id:m,nombre:'Queso mozzarella',unidad:'g',active:true,sort:1,paquete:{nombre:'Bloques',trae:2500,precio:52000}});await pz.guardar('insumos',{id:q,nombre:'Pan de prenzao',unidad:'und',active:true,sort:0,paquete:{nombre:'Bolsas',trae:10,precio:15000}});for(const x of pz.mem.products.todos())if(x.category==='prenzados')await pz.guardar('products',{...x,gasta:[{i:m,n:60},{i:q,n:1}]})})()")
        async def f(n): await p.wait_for_timeout(900); await p.screenshot(path=f'{D}{n}.png')
        for w,h,a in ((800,1340,'tab'),(1280,800,'pc'),(360,800,'cel')):
            await p.set_viewport_size({'width':w,'height':h})
            for d,n in (("{p:'cocina'}",'cocina'),("{p:'negocio'}",'negocio'),("{p:'negocio',v:'ventas'}",'ventas'),("{p:'negocio',v:'carta'}",'carta'),("{p:'negocio',v:'salud'}",'salud'),("{p:'negocio',v:'inventario'}",'inventario'),("{p:'negocio',v:'equipo'}",'equipo'),("{p:'negocio',v:'ajustes'}",'ajustes')): await p.evaluate(f'pz.ir({d})'); await f(f'7{a}-{n}')
            await p.locator('.cab-l').first.click(); await f(f'7{a}-inicio')
            await p.evaluate("pz.ir({p:'caja'})"); await p.wait_for_timeout(500)
            for i in (0,2): await p.locator('.tm-p > button:first-child').nth(i).click(); await p.wait_for_timeout(250); x=p.locator('.bu-x'); await x.count() and await x.click()
            await f(f'7{a}-caja'); await p.locator('[data-g=cobrar]').first.click(); await f(f'7{a}-cobrar')
            if a=='cel':
                await p.locator('.billete',has_text='Exacto').click(); await f('7cel-hecho'); await p.locator('.btn',has_text='Otro pedido').last.click()
            else: await p.go_back() if False else await p.locator('.cab-q,.atras').first.click() if False else None
            if a!='cel':
                await p.locator('.billete',has_text='Exacto').click(); await f(f'7{a}-hecho'); await p.locator('.btn',has_text='Otro pedido').last.click()
        await p.evaluate("pz.ir({p:'cocina'})")
        for _ in range(9):
            x=p.locator('.btn.listo')
            if await x.count(): await x.first.click(); await p.wait_for_timeout(700)
        for w,h,a in ((800,1340,'tab'),(360,800,'cel')):
            await p.set_viewport_size({'width':w,'height':h}); await p.evaluate("pz.ir({p:'domicilios'})"); await p.wait_for_timeout(400)
            x=p.locator('.parada[aria-pressed=false]')
            while await x.count(): await x.first.click()
            await f(f'7{a}-domicilios')
        await p.locator('.btn',has_text='Salir con').first.click(); await f('7cel-ruta'); await p.set_viewport_size({'width':800,'height':1340}); await f('7tab-ruta')
        print(er); await b.close()
asyncio.run(main())
