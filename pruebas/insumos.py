import time
"""Inventario y ayudante de punta a punta: cada pedido descuenta solo, cancelar devuelve, dos equipos sin internet no descuentan doble,
avisa a tiempo, y el ayudante contesta con el dato exacto aunque le escriban mal."""
import asyncio, os, re, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, unir, SRV, APP
from semanas import sembrar, adentro
from orden import pide
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
PREP="""(async()=>{const g=(id,n,u,x={})=>pz.guardar('insumos',{id,nombre:n,unidad:u,active:true,sort:0,...x});await g('pan','Pan de prenzao','und');await g('queso','Queso mozzarella','g',{paquete:{nombre:'Bloques',trae:2500,precio:52000},proveedor:'Lácteos'});await g('tom','Tomate','g');await g('bolsa','Bolsa kraft','und',{porPedido:['llevar','domicilio']});
const p=pz.mem.products.todos().filter(x=>x.category==='prenzados');for(const x of p)await pz.guardar('products',{...x,porConfirmar:false,gasta:[{i:'pan',n:1},{i:'queso',n:60},{i:'tom',n:30}]});
for(const[i,n]of[['pan',500],['queso',30000],['tom',15000],['bolsa',400]])await pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:i,tipo:'conteo',n});return p.length})()"""
async def hay(p):
    await p.evaluate("pz.ir({p:'negocio',v:'inventario'})"); await p.wait_for_timeout(500)
    t=await p.evaluate("Object.fromEntries([...document.querySelectorAll('.insu')].map(e=>[e.querySelector('b').innerText,e.querySelector('strong').innerText]))"); return t
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=844,reduced_motion='reduce'); p.set_default_timeout(8000); await sembrar(p,semanas=4); await adentro(p); await p.evaluate(PREP); await p.wait_for_timeout(1200)
        a=await hay(p); ok(a=={'Pan de prenzao':'500','Queso mozzarella':'30 kg','Tomate':'15 kg','Bolsa kraft':'400'},f'lo contado: {a}')
        o=pide('3011110001'); await p.wait_for_timeout(700); ok((await hay(p))['Pan de prenzao']=='500','un pedido sin aceptar todavía no gasta')
        await p.evaluate(f"pz.aceptar('web-{o['id']}',{{minutos:15}})"); await p.wait_for_timeout(500); a=await hay(p); ok(a['Pan de prenzao']=='499' and a['Queso mozzarella']=='29,9 kg' and a['Bolsa kraft']=='399','al entrar a la cocina descuenta pan, queso y bolsa solos')
        x=await p.evaluate("pz.crearPedido({channel:'aqui',items:[{id:'a',productId:'prenzado-mixto',name:'Prenzao Mixto',price:16500,qty:10,note:'Sin tomate'}],deliveryFee:0,payments:[]}).then(async o=>{await pz.pagar(o.id,[pz.nuevoPago('efectivo',165000)]);return o.id})"); await p.wait_for_timeout(500); a=await hay(p); ok(a['Pan de prenzao']=='489' and a['Tomate']=='15 kg' and a['Bolsa kraft']=='399','«sin tomate» no descuenta tomate, y comer aquí no gasta bolsa')
        await p.evaluate(f"pz.cancelar('{x}','Prueba')"); await p.wait_for_timeout(500); ok((await hay(p))['Pan de prenzao']=='499','si se cancela antes de salir, vuelve')
        # dos equipos sin internet al tiempo
        c2=await b.new_context(viewport={'width':390,'height':780},service_workers='block'); await c2.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); q=await c2.new_page(); await q.goto(APP); await q.wait_for_function('window.pz'); await unir(p,q); await q.wait_for_function("pz.estado().conexion==='enVivo'"); await q.wait_for_timeout(1500)
        await c.set_offline(True); await c2.set_offline(True); V="pz.crearPedido({channel:'aqui',items:[{id:'a',productId:'prenzado-mixto',name:'Prenzao Mixto',price:16500,qty:3}],deliveryFee:0,payments:[]}).then(async o=>{await pz.pagar(o.id,[pz.nuevoPago('efectivo',49500)])})"
        await q.evaluate("pz.ajustar({sede:'tunal'})"); await p.evaluate(V); await q.evaluate(V); await q.evaluate("pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:'pan',tipo:'compra',n:100})"); await p.wait_for_timeout(400); await c.set_offline(False); await c2.set_offline(False); await p.wait_for_function("pz.mem.movs.todos().some(m=>m.tipo==='compra')",timeout=25000); await p.wait_for_timeout(1200)
        ok((await hay(p))['Pan de prenzao']=='593','dos equipos venden y reciben sin internet, y al volver la cuenta da exacta: 499 - 3 - 3 + 100')
        # avisa
        await p.evaluate("(async()=>{pz.ir({p:'caja'});await new Promise(r=>setTimeout(r,600));await pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:'pan',tipo:'conteo',n:2})})()");
        if 13<=time.gmtime(time.time()-5*3600).tm_hour<20: # más tarde, dos panes sí alcanzan para lo que queda de noche y no hay nada que avisar
            await p.wait_for_selector('.aviso',timeout=6000); t=await p.locator('.aviso').inner_text(); ok('Pan de prenzao' in t and 'acaba' in t,f'avisa: {t!r}')
        await p.evaluate("pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:'pan',tipo:'conteo',n:0})"); await p.wait_for_timeout(700); await hay(p); await p.get_by_role('button',name='Marcarlos acabados hoy').click(); await p.wait_for_timeout(600); n=await p.evaluate("pz.mem.products.todos().filter(x=>x.category==='prenzados'&&x.porSede?.tunal?.agotado).length"); ok(n>=10,f'sin pan, un toque apaga los {n} prenzaos en la caja y en la página')
        await p.wait_for_timeout(1500); from_menu=__import__('orden').http('/api/menu')[1]; ok(sum(1 for y in from_menu['platos'] if y['cat']=='prenzados' and y.get('ag',{}).get('tunal'))>=10,'y la página ya los muestra agotados')
        # ayudante
        await p.evaluate("pz.guardar('movs',{id:pz.uid(),at:Date.now(),by:'',sede:'tunal',insumo:'pan',tipo:'compra',n:80})"); await p.wait_for_timeout(400)
        v=await p.evaluate("(()=>{const l=[...pz.mem.orders.todos()],d=l.map(o=>o.dayKey).sort().pop();return l.filter(o=>o.dayKey===d&&o.status!=='cancelado'&&o.status!=='nuevo'&&!o.deleted).reduce((a,o)=>a+o.total,0)})()"); plata='$'+f'{v:,}'.replace(',','.')
        print('     hoy según la base:',plata)
        print('     reparto:',await p.evaluate("(()=>{const l=pz.mem.orders.todos(),d=l.map(o=>o.dayKey).sort().pop(),m={};l.filter(o=>o.dayKey===d).forEach(o=>{const k=o.sede+' '+o.status+(o.deleted?' borrado':'');m[k]=(m[k]||0)+1});return JSON.stringify([d,m])})()"))
        P=[('¿Cuánto llevamos hoy?',re.escape(plata)),('cuanto se a vendido',re.escape(plata)),('cuanta plata hay en caja','sin abrir'),('que es lo que mas se vende','Prenzao'),('que es lo que menos se vende','menos|ni una vez'),('ventas de la semana',r'\$'),('cuanto vendimos ayer',r'\$'),('que falta por hacer','resolver'),('que me falta','resolver'),('quien esta en turno','turno'),
           ('que se esta acabando','Pan de prenzao|Nada se está'),('cuanto pan queda','80 de pan'),('hay queso?','queso mozzarella'),('cuanta mozarella hay','kg de queso'),('cuantas bolsas quedan','bolsa kraft'),
           ('que lleva el prenzao mixto','lleva'),('que ingredientes tiene el mexicano','Chorizo|chorizo|jalape'),('q lleva la criolla','Huevo|huevo'),('cuanto vale el tropical',r'\$15\.500'),('precio del pollo teriyaki',r'\$16\.500'),('cuanto cuesta la hamburguesa criolla',r'\$18\.000'),('alergenos del mixto','contiene|alérgenos'),('el prenzao de pollo champiñon tiene gluten?','gluten'),('como se hace el mixto','lleva|escrito'),
           ('que hay sin cerdo','platos'),('un cliente es celiaco que le ofrezco sin gluten','No (podemos|se puede) asegurar'),('que le doy a alguien que no come carne','carne|carnes'),('a que hora abrimos','abre a las'),('a que hora cierra el tunal','cierra a las'),
           ('como cobro una parte y una parte','Las dos'),('no me abren la puerta','No lo pude entregar'),('le di listo sin querer','Deshacer'),('se acabo un ingrediente','Se acabó'),('se perdio un celular','Sacar'),('como cambio un plato','carta|quitas ingredientes'),('como cierro la caja','Cerrar la caja|cerrar'),('como cambio de puesto','logo'),('llego un cliente y este no se decide','espera'),('hay muchos pedidos','Tandas'),('compre algo con plata de la caja','gasto')]
        await p.evaluate("pz.ir({p:'negocio'})"); await p.wait_for_timeout(300); await p.locator('.cab-q').first.click(); await p.wait_for_selector('.pide'); bien=0; await p.route('**/*?ia*',lambda r:r.abort()) # sin IA: se acabó el cupo
        for q1,r in P:
            await p.locator('.pide input').fill(q1); await p.keyboard.press('Enter'); await p.wait_for_function("!document.querySelector('.pensando')",timeout=8000); t=await p.locator('.resp').last.inner_text(); si=bool(re.search(r,t.split('\n',1)[1])) and 'IA con los datos' not in t; bien+=si
            if not si: print('     no:',q1,'→',t.split('\n',1)[1][:160].replace('\n',' / '))
        ok(bien==len(P),f'el ayudante contesta {bien} de {len(P)} preguntas con el dato correcto, sin internet ni IA')
        await p.unroute('**/*?ia*'); await p.evaluate("(async()=>{const l=pz.mem.orders.todos().slice(-3);for(const o of l)await pz.guardar('orders',{...o,customer:{name:'Mariana Secreta',phone:'3109998877',address:'Calle Oculta 5'}})})()"); mando=[]; p.on('request',lambda r:'?ia' in r.url and mando.append(r.post_data or ''))
        await p.locator('.pide input').fill('dame una idea para vender mas los lunes'); await p.keyboard.press('Enter'); await p.wait_for_timeout(1500); ok('Respuesta de prueba' in await p.locator('.resp').last.inner_text() and 'una IA' in await p.locator('.otras').inner_text(),'lo que no es un dato se lo pasa a la IA, y lo dice'); ok(len(mando)==1 and not re.search('Mariana|3109998877|Oculta',mando[0]),f'a la IA no le llega ni un nombre, celular ni dirección ({len(mando[0]) if mando else 0} letras revisadas)')
        # el equipo sin mando de ventas no ve la plata
        await p.evaluate("(async()=>{const id=pz.uid();await pz.guardar('people',{id,name:'Cocinero',rol:'equipo',puestos:['cocina'],tono:0,active:true,createdAt:1});await pz.ajustar({personId:id})})()"); await p.wait_for_timeout(600); await p.evaluate("pz.ir({p:'cocina'})"); await p.wait_for_timeout(500)
        if await p.locator('.cab-q').count():
            await p.locator('.cab-q').first.click(); await p.locator('.pide input').fill('cuanto llevamos hoy'); mando.clear(); await p.keyboard.press('Enter'); await p.wait_for_timeout(600); t=await p.locator('.resp').last.inner_text(); ok(plata not in t and 'dueños' in t and not mando,f'a quien no maneja plata no se le dice cuánto se ha vendido · {plata} · {t[:160]}')
        await b.close()
    print(len(M),'fallas',M)
if __name__=='__main__': asyncio.run(main())
