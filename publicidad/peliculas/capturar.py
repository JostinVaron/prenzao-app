import asyncio, json, os, sys, re
sys.path.insert(0,'/home/claude/prenzao-app/pruebas')
from playwright.async_api import async_playwright
from semanas import JS
SRV='http://localhost:8787'; APP='http://localhost:4180/'; T='t/'
CAP={}; SOLO=sys.argv[1:]
class Cap:
    def __init__(s,id,nombre,tono): s.id,s.nombre,s.tono,s.l=id,nombre,tono,[]; CAP[id]={'nombre':nombre,'tono':tono,'pasos':s.l}
    async def ve(s,p,t,d='',loc=None,toca=True,espera=700,caja=None):
        """Foto de ahora, dónde se toca, y después el toque de verdad."""
        await p.evaluate('document.activeElement&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&document.activeElement.blur()'); await p.wait_for_timeout(450); box=None
        if loc is not None:
            l=p.locator(loc) if isinstance(loc,str) else loc; l=l.first
            await l.wait_for(timeout=7000); await l.evaluate("e=>{const r=e.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-10)e.scrollIntoView({block:'center'})}"); await p.wait_for_timeout(300); b=await l.bounding_box(); box=[b['x'],b['y'],b['width'],b['height']]; pt=[b['x']+b['width']/2,b['y']+b['height']/2]
            if caja is not None: q=await caja.last.bounding_box(); box=[q['x'],q['y'],q['width'],q['height']]
        f=f'{s.id}_{len(s.l):02}.jpg'; await p.screenshot(path=T+f,type='jpeg',quality=92); v=p.viewport_size
        s.l.append({'img':f,'t':t,'d':d,'box':box,'toca':bool(loc is not None and toca),'w':v['width'],'h':v['height'],**({'pt':pt} if loc is not None and caja is not None else {})})
        if loc is not None and toca: await l.tap()
        await p.wait_for_timeout(espera)
def B(p,t): return p.locator('.btn:not([disabled])',has_text=t).last
def R(p,t): return p.locator('.reng, .tb, .piso, .gente button.crece',has_text=t).first
async def casa(p): await p.locator('.cab-l').last.tap(); await p.wait_for_selector('.puestos'); await p.wait_for_timeout(500)
async def pin(p,x):
    for c in x: await p.locator('.teclado button',has_text=c).first.tap()
    await p.wait_for_timeout(600)
LL="async([it,c,canal,min,paga,dir])=>{const items=it.map(([id,q,n],i)=>{const p=pz.mem.products.m.get(id);return {id:'r'+i,productId:id,name:p.name,price:p.price,qty:q,note:n}});const t=items.reduce((a,r)=>a+r.price*r.qty,0);const o=await pz.crearPedido({channel:canal,items,deliveryFee:0,customer:{name:c,phone:canal==='domicilio'?'3001234567':'',address:canal==='domicilio'?(dir||'Cra 24 # 50-12 Sur, apto 302'):''}},paga?[pz.nuevoPago('efectivo',t)]:[]);if(min){const at=Date.now()-min*6e4;await pz.guardar('orders',{...pz.mem.orders.m.get(o.id),createdAt:at,entro:at,statusAt:at})}return o.id}"
async def llena(a):
    """Cuenta justo lo que debe haber."""
    q=DEBE[0]
    for v in (100000,50000,20000,10000,5000,2000,1000,500,200,100,50):
        n,q=divmod(q,v)
        if n:
            r=a.locator('.reng',has=a.get_by_text('$'+f'{v:,}'.replace(',','.'),exact=True)).first
            for _ in range(n): await r.locator('button').last.tap()
    await a.evaluate('scrollTo(0,0)'); print('sobra',q)
DEBE=[0]
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch()
        async def nuevo(w,h,url=APP,dpr=2):
            c=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=True,is_mobile=True,locale='es-CO',timezone_id='America/Bogota',permissions=['clipboard-read','clipboard-write'],service_workers='block',geolocation={'latitude':4.5787,'longitude':-74.1300})
            await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); p=await c.new_page(); p.set_default_timeout(8000); p.on('pageerror',lambda e:print('ERROR',e)); await p.goto(url); return c,p
        TAB=(1180,708)
        # ---------- 1. entrar
        C,a=await nuevo(*TAB)
        k=Cap('01_entrar','Entrar y empezar turno','naranja')
        await k.ve(a,'Primer equipo','«Empezar aquí» arma el negocio. Los demás equipos se conectan a este.',R(a,'Empezar aquí'))
        await a.locator('.entrada').fill('Marta'); await k.ve(a,'Tu nombre','Así queda claro quién hizo cada cosa.',B(a,'Seguir'))
        await a.locator('.ficha',has_text='Tunal').tap(); await k.ve(a,'La sede de este equipo','Cada sede lleva sus pedidos y su caja aparte.',B(a,'Seguir'))
        await k.ve(a,'Crea tu PIN','Cuatro números que nadie adivine. Es tu firma.','.teclado',toca=False); await pin(a,'2580'); await pin(a,'2580')
        await k.ve(a,'Guarda este código','Si olvidas el PIN, con él vuelves a entrar. Escríbelo en papel.',B(a,'Ya lo anoté'))
        for _ in range(5):
            await a.wait_for_timeout(500)
            if not await a.locator('.turno').count(): break
            for t,x,d in (('Empezar turno','Empieza tu turno','Desde aquí cuentan tus horas.'),('Abrir con','Abre la caja','Escribe con cuánta plata arrancas para dar vueltas.'),('Hay de todo','¿Falta algo hoy?','Lo que marques deja de venderse en la caja y en la página.')):
                l=a.locator('.turno .btn',has_text=t)
                if await l.count():
                    if t=='Abrir con': await a.locator('.turno input').first.fill('100000'); await a.wait_for_timeout(300); l=a.locator('.turno .btn',has_text='Abrir con')
                    await k.ve(a,x,d,l); break
        # deja el negocio listo: horario, llave, oficial, ventas pasadas
        await a.evaluate("async()=>{await pz.guardarNegocio({oficial:Date.now()-864e5,legal:{nombre:'x',nit:'1-1'}});for(const s of ['trailer','tunal'])await pz.guardarSede(s,{abre:'00:00',cierra:'23:59',web:true,lat:4.5787,lng:-74.13,llave:{valor:'@ejemplo',nombre:'Prenzao'}});for(const p of pz.mem.products.todos())if(p.porConfirmar)await pz.guardar('products',{...p,porConfirmar:false})}")
        await a.wait_for_function("pz.estado().conexion==='enVivo'"); print('puerta',await a.evaluate("pz.motor.pagina('PRUEBA')")); await a.evaluate(JS,['tunal',5,7]); await a.evaluate("async()=>{const h=new Date().toLocaleDateString('en-CA');let n=0;for(const o of await pz.db.table('orders').where('dayKey').equals(h).toArray()){o.number=++n;o.log=(o.log||[]).filter(e=>e.status!=='listo');await pz.db.table('orders').put(o)}}")
        idp=await a.evaluate("async()=>{const id=pz.uid();await pz.guardar('people',{id,name:'Juan',owner:false,rol:'equipo',tono:2,active:true,createdAt:2});return id}")
        await a.reload(); await a.wait_for_selector('.pin'); await pin(a,'2580'); await a.wait_for_timeout(900)
        if not await a.locator('.puestos').count(): await casa(a)
        await k.ve(a,'Escoge tu puesto','Caja, Cocina, Domicilios o Negocio. El equipo se acuerda para la próxima.','.puestos',toca=False)
        await k.ve(a,'Siempre hay ayuda','Este signo está en todas las pantallas. Pregunta lo que sea.','.pregunta',toca=False)
        async def a_casa(p):
            for _ in range(5):
                if await p.locator('.puestos').count() and not await p.locator('[aria-modal]').count(): return
                if await p.locator('[aria-modal]').count(): await p.keyboard.press('Escape'); await p.wait_for_timeout(400); continue
                await p.locator('.cab-l').last.tap(); await p.wait_for_timeout(700)
        async def en(p,t): await a_casa(p); await p.locator('.capa',has_text=t).first.tap(); await p.wait_for_timeout(900)
        sec=lambda c: a.locator('.tm-lista section',has=a.locator('h2',has_text=c)).locator('.tm-p > button:first-child')
        async def cierra():
            if await a.locator('.bu-x').count(): await a.locator('.bu-x').tap(); await a.wait_for_timeout(300)
        FN=[]
        def cap(f): FN.append(f); return f
        @cap
        async def pedido():
            k=Cap('02_pedido','Tomar un pedido','naranja'); await a_casa(a)
            await k.ve(a,'Entra a Caja','',a.locator('.capa',has_text='Caja').first)
            await a.locator('.tm-cats button',has_text='Prenzaos').tap(); await a.wait_for_timeout(500)
            await k.ve(a,'Toca el plato','Cada toque suma uno. También lo encuentras en Buscar, por nombre o por ingrediente.',sec('Prenzaos').nth(1))
            await k.ve(a,'Cámbialo ahí mismo','Sale una burbuja con lo que se le puede quitar o agregar.',a.locator('.bu-f',has_text='jalapeños'))
            await k.ve(a,'¿En combo?','Un toque más y suma papas y gaseosa.',a.locator('.bu-f',has_text='combo'))
            await k.ve(a,'Cierra la burbuja','Todo se guardó solo. Mira la cuenta a la derecha.','.bu-x')
            await k.ve(a,'¿Para dónde va?','Comer aquí, llevar o domicilio.','[data-g=canal]',toca=False)
            await k.ve(a,'¿No se decide?','«Dejar en espera» y atiendes al que sigue. Lo retomas arriba.',a.locator('.enlace',has_text='espera'),toca=False)
            await k.ve(a,'Cobra','',a.locator('[data-g=cobrar]'))
        @cap
        async def cobrar():
            k=Cap('03_cobrar','Cobrar sin enredos','naranja')
            await k.ve(a,'Primero, cómo paga','Efectivo, una cuenta, las dos, o aún no paga.','[data-g=metodo]',toca=False)
            await k.ve(a,'En efectivo','Toca el billete que te dan. Abajo dice cuánto devolver.',a.locator('.billete',has_text='$50.000'))
            await k.ve(a,'Número y vueltas, en grande','Dile el número al cliente. En la cocina ya está sonando.',toca=False)
            await B(a,'Otro pedido').tap(); await a.wait_for_timeout(500); await sec('Hamburguesas').nth(0).tap(); await a.wait_for_timeout(300); await cierra(); await a.locator('[data-g=cobrar]').tap(); await a.wait_for_timeout(500)
            await k.ve(a,'Por transferencia','Toca la cuenta a la que llegó.',a.locator('.ficha',has_text='Nequi'))
            await k.ve(a,'Mira el banco antes de confirmar','Nunca con un pantallazo. Si no ha llegado, dilo: el pedido espera.','.pie',toca=False)
            await k.ve(a,'Mitad y mitad','En «Las dos» escribes cuánto da en efectivo.',a.locator('.ficha',has_text='Las dos'))
            await k.ve(a,'Aún no paga','Primero se paga, después se cocina.',a.locator('.ficha',has_text='Aún no paga'))
            await k.ve(a,'Queda en «Esperan pagar»','Cuando pague, lo tocas arriba, cobras y entra solo a la cocina.',B(a,'Dejarlo esperando')); await B(a,'Otro pedido').tap(); await a.wait_for_timeout(500)
            await k.ve(a,'Aquí lo encuentras','Se pone dorado si ya lleva mucho.',a.locator('.pend',has_text='cobrar'),toca=False)
        @cap
        async def cocina():
            await a.evaluate("async()=>{for(const o of pz.mem.orders.todos())if(['preparando','listo'].includes(o.status)&&!o.espera)await pz.avanzar(o.id,'entregado')}")
            for it,c,ca,m in (([['prenzado-mexicano',2,'Sin cebolla'],['prenzado-mixto',1]],'Carlos','aqui',7),([['prenzado-pollo-champinon',1]],'Rosa','llevar',5),([['prenzado-mexicano',1]],'Paola','llevar',3),([['prenzado-mixto',2]],'Andrés','aqui',1),([['prenzado-mexicano',1]],'Luis','aqui',1)): await a.evaluate(LL,[it,c,ca,m,1,None])
            await a_casa(a); k=Cap('04_cocina','La cocina','espresso')
            await k.ve(a,'Entra a Cocina','Un pedido nuevo suena hasta que alguien toque la pantalla.',a.locator('.capa',has_text='Cocina').first)
            await k.ve(a,'Un pedido a la vez','Arriba, el número y cuánto queda. Si se pasa, cambia de color.','.foco-cab',toca=False)
            await k.ve(a,'Al ponerlo en la plancha, tócalo','Queda «en la plancha» y empieza a contar.','[data-g=cosa]')
            await k.ve(a,'Cuando esté hecho, otra vez','','[data-g=cosa]')
            await k.ve(a,'¿Qué llevaba?','Toca «Qué lleva».','[data-g=lleva]'); await k.ve(a,'Los ingredientes, claros','Con lo que el cliente pidió quitar.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'Muchos pedidos: Tandas','Junta los platos iguales.',a.locator('.vistas button',has_text='Tandas'))
            await k.ve(a,'Una pasada, varios pedidos','Cada plato dice de qué números es.',toca=False); await a.locator('.vistas button',has_text='Uno').tap(); await a.wait_for_timeout(400)
            if await a.locator('.pregunta').count(): await k.ve(a,'Se juntaron: ¿por dónde empiezo?','','.pregunta'); await k.ve(a,'La app te da el orden','Qué va primero y a qué pedidos les sirve.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'Háblale a la caja','Sin gritar.','[data-g=avisar]'); await k.ve(a,'Escoge el mensaje','A la caja le sale en la pantalla.',R(a,'5 minutos'),toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'¿Se acabó algo?','',a.locator('.sig-pie [data-g=acabo]')); await k.ve(a,'Marca el ingrediente','Salen de la venta los platos que lo llevan, aquí y en la página. Mañana vuelven.',a.locator('.reng',has_text='Tocineta').first.locator('.btn'),toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(600)
            await k.ve(a,'Todo hecho: Listo','La caja lo ve al instante. Si fue sin querer, toca Deshacer.','[data-g=listo]')
        @cap
        async def entregar():
            await en(a,'Caja'); k=Cap('05_entregar','Entregar y pedidos de WhatsApp','naranja')
            await k.ve(a,'Lo que está listo','Sale arriba, en «por entregar».',a.locator('.pend',has_text='entregar')); await k.ve(a,'Entrégalo','Toca cuando el cliente ya lo tenga en la mano.',a.locator('.reng .btn').first,caja=a.locator('.reng',has=a.locator('.btn')))
            await en(a,'Caja')
            await k.ve(a,'¿Llegó por WhatsApp?','Copia el mensaje del cliente y abre el Menú.','[data-g=menu]'); await k.ve(a,'«Llegó por WhatsApp»','',R(a,'WhatsApp'))
            await a.locator('textarea').fill('Hola, me regalas 2 prenzaos mexicanos sin cebolla y un combo, pago con 100 mil. Cra 26 # 48c-07 sur, soy Camila 3001234567'); await k.ve(a,'Pega el mensaje','Tal como lo escribió. No hay que arreglarlo.','textarea',toca=False); await k.ve(a,'Toca Leer','',B(a,'Leer pedido')); await k.ve(a,'Se arma solo','Platos, cambios, dirección y con cuánto paga. Compáralo antes de cobrar.','.tm-cuenta',toca=False)
            await a.locator('.enlace',has_text='Borrar todo').first.tap(); await a.wait_for_timeout(400); await a.locator('[data-g=menu]').tap(); await a.wait_for_timeout(500)
            await k.ve(a,'Cambiar o cancelar un pedido','Búscalo en «Pedidos de hoy».',R(a,'Pedidos de hoy')); await k.ve(a,'Por número, plato o cliente','','button.reng'); await k.ve(a,'Desde aquí se cambia o se cancela','Devolver plata pide el PIN de un encargado y queda escrito.',toca=False)
        @cap
        async def pagina():
            k=Cap('06_pagina','Los pedidos de prenzao.com','verde'); D,q=await nuevo(412,860,SRV+'/',2); await D.add_init_script("new MutationObserver(()=>{for(const e of document.querySelectorAll('div,p,aside'))if(e.children.length<3&&/^De prueba\\. Aquí nada/.test(e.textContent))e.style.display='none'}).observe(document,{childList:true,subtree:true})"); await q.evaluate("localStorage.setItem('pz.sede','\"tunal\"')"); await q.goto(SRV+'/1'); await q.wait_for_timeout(1800)
            await k.ve(q,'El cliente escanea el QR','O entra a prenzao.com. No baja nada ni crea cuenta.')
            await k.ve(q,'Escoge su plato','Con los mismos precios de la carta.',q.locator('.tarj',has_text='Mexicano').first,espera=1000)
            await k.ve(q,'Quita lo que no le gusta','Toca un ingrediente y sale del prenzao.',q.locator('.arma-l button').first)
            await k.ve(q,'Lo prenza','',q.locator('.arm-p .btn'),espera=2200)
            await k.ve(q,'Abre su pedido','',q.locator('.flota'),espera=900)
            await k.ve(q,'Revisa y sigue','',q.locator('.paso-p .btn'),espera=900)
            for _ in range(4):
                if await q.locator('[autocomplete=given-name]').count(): await q.locator('[autocomplete=given-name]').fill('Laura'); 
                if await q.locator('[type=tel]').count(): await q.locator('[type=tel]').fill('3001234567')
                if await q.locator('.medios').count(): break
                await k.ve(q,'Dice cómo se llama' if await q.locator('[autocomplete=given-name]').count() else 'Dice dónde se lo come','',q.locator('.paso-p .btn'),espera=900)
            await k.ve(q,'Escoge cómo pagar','Bre-B desde su banco, o en efectivo.','.medios',toca=False)
            await k.ve(q,'Confirma','',q.locator('.paso-p .btn'),espera=1800)
            await k.ve(q,'Paga el valor exacto','Cada pedido tiene un valor único: así la app sabe de quién es la plata.',toca=False)
            oid=q.url.split('/seguir/')[1]; tot=await q.evaluate("async(id)=>(await (await fetch('/api/pedido/'+id)).json()).total",oid)
            await en(a,'Caja'); await k.ve(a,'La caja ve que está pagando','Todavía no es un pedido. No hay que hacer nada.',toca=False)
            t=await a.evaluate("pz.motor.timbre()"); import urllib.request,time
            urllib.request.urlopen(urllib.request.Request(t['url'].replace('?timbre','?aviso'),data=json.dumps({'id':'b1','texto':f'Recibiste ${tot} de LAURA','at':int(time.time()*1000)}).encode(),headers={'authorization':'Bearer '+t['clave'],'content-type':'application/json'})); await a.wait_for_timeout(1500)
            await k.ve(a,'Pagó: entra solo a la cocina','El banco avisa y la app lo reconoce.',toca=False)
            await q.wait_for_timeout(500); await k.ve(q,'El cliente mira en qué va','Sin llamar a preguntar.',toca=False)
            r=await a.evaluate("async()=>{const x=pz.mem.orders.todos().find(o=>o.source==='web'&&o.status==='preparando');return x&&x.id}"); await a.evaluate("id=>pz.avanzar(id,'listo')",r); await q.wait_for_timeout(1200); await k.ve(q,'Y le avisa cuando está','',toca=False); await D.close()
        @cap
        async def domicilios():
            await a.evaluate(LL,[[['prenzado-mixto',2]],'Julián','domicilio',9,1,None]); await a.evaluate(LL,[[['prenzado-pollo-teriyaki',1]],'Sandra','domicilio',7,0,'Cll 48 Sur # 24-31, casa'])
            await a.evaluate("async()=>{for(const o of pz.mem.orders.todos())if(o.channel==='domicilio'&&o.status==='preparando'){if(o.espera)await pz.guardar('orders',{...pz.mem.orders.m.get(o.id),entro:Date.now()});await pz.avanzar(o.id,'listo')}}")
            cod=await a.evaluate('pz.motor.codigo(false)'); C2,q=await nuevo(412,860); k=Cap('07_domicilios','Domicilios','dorado')
            await k.ve(q,'En el celular del domiciliario','Conéctalo con el equipo del dueño.',R(q,'Conectar con otro equipo')); await q.locator('.entrada').fill(cod); await B(q,'Conectar').tap(); await q.locator('.btn:not([disabled])',has_text='Seguir').tap(timeout=25000); await q.locator('.ficha',has_text='Tunal').tap(); await B(q,'Seguir').tap(); await q.wait_for_timeout(600); await R(q,'Juan').tap(); await q.wait_for_timeout(400); await pin(q,'1379'); await pin(q,'1379')
            for _ in range(4):
                await q.wait_for_timeout(500)
                l=q.locator('.turno .btn:not([disabled])')
                if await q.locator('.turno').count() and await l.count(): await l.first.tap()
            await en(q,'Domicilios')
            await k.ve(q,'Marca los que llevas','',q.locator('.reng').nth(0)); 
            if await q.locator('.reng').count()>1: await k.ve(q,'Puedes llevar varios','',q.locator('.reng').nth(1))
            await k.ve(q,'Toca Salir','Te dice cuánto cambio cargar.',B(q,'Salir con'),espera=900)
            await k.ve(q,'Dirección, mapa y llamada','Los mensajes al cliente ya vienen escritos.','[data-g=acciones]',toca=False)
            await k.ve(q,'¿No abrieron?','Escoge la razón. Vuelve a la lista y queda anotado.',q.locator('.enlace',has_text='No lo pude'),toca=False)
            await k.ve(q,'Cuando lo entregues','Pasa solo a la siguiente parada.',q.locator('.pie .btn').last,espera=1000)
            await k.ve(q,'Este falta por cobrar','Toca «Ya llegué» y te muestra cuánto y cómo.',q.locator('.pie .btn').last,espera=1000)
            await k.ve(q,'Cobra en la puerta','La app dice cuánto devolver.',toca=False)
            await C2.close()
        @cap
        async def plata():
            await en(a,'Caja'); k=Cap('08_plata','La plata del día','naranja'); await a.locator('[data-g=menu]').tap(); await a.wait_for_timeout(500)
            await k.ve(a,'Menú, «La plata de hoy»','',R(a,'La plata de hoy'))
            DEBE[0]=int(re.sub(r'\D','',await a.locator('.van .precio').first.inner_text())); print('debe',DEBE)
            await k.ve(a,'Esto debe haber en la caja','Lo que arrancó, más las ventas en efectivo, menos los gastos.','.van',toca=False)
            await k.ve(a,'¿Compraste algo?','Anótalo. Si no, al cerrar va a faltar.',R(a,'Anotar un gasto')); await k.ve(a,'Cuánto, en qué y cómo','Puedes tomarle foto a la factura.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'Pagarle a alguien','Días, extras y adelantos. El adelanto se descuenta solo después.',R(a,'Pagarle a alguien'),toca=False)
            await k.ve(a,'Al terminar, cierra','',R(a,'Cerrar la caja')); await k.ve(a,'Cuenta cada billete','La app va sumando.','.medio .reng',toca=False)
            d=await a.evaluate("()=>{const t=document.querySelector('.ojo');return 0}"); await llena(a)
            await k.ve(a,'Toca «Ya conté»','',B(a,'Ya conté')); await k.ve(a,'Te dice si cuadra','Si falta, revisa un gasto sin anotar o un cobro mal marcado.',toca=False)
        @cap
        async def negocio():
            await a_casa(a); k=Cap('09_negocio','El negocio, para dueños','ajo')
            await k.ve(a,'Entra a Negocio','Solo lo ven los dueños.',a.locator('.capa',has_text='Negocio').first)
            await k.ve(a,'Cuánto va hoy','Cada bloque muestra lo que pasa adentro.','.tb-v',toca=False)
            await k.ve(a,'La carta','',R(a,'La carta')); await k.ve(a,'Escoge la categoría','',R(a,'Prenzaos')); await k.ve(a,'Y el plato','',a.locator('.reng, .pl, button',has_text='Mexicano').first)
            await k.ve(a,'Cambia lo que quieras','Precio, ingredientes, frase y alérgenos. Al guardar, la página cambia en ese momento.',toca=False)
            await a.evaluate("pz.ir({p:'negocio',v:'ventas'})"); await k.ve(a,'Ventas','A qué hora se vende, qué se vende y cómo pagaron.',a.locator('.ficha',has_text='7 días'))
            await a.evaluate("pz.ir({p:'negocio',v:'equipo'})"); await k.ve(a,'El equipo','Dueño, encargado o equipo: cada quien ve solo lo suyo.',toca=False)
            await a.evaluate("pz.ir({p:'negocio',v:'pagina'})"); await k.ve(a,'Pausar la página','Apaga la sede y deja de recibir pedidos. Los pagos siguen su camino.',a.locator('.inter, [role=switch], label',has_text='Tunal').first,toca=False)
            await a.evaluate("pz.ir({p:'negocio',v:'registro'})"); await k.ve(a,'Quién hizo qué','Cancelaciones, descuentos, precios. No se puede borrar.',toca=False)
            await a.evaluate("pz.ir({p:'negocio',v:'equipos'})"); await k.ve(a,'Conectar o sacar un celular','Si se pierde uno, toca «Sacar»: se borra solo.',toca=False)
        @cap
        async def inventario():
            k=Cap('10_inventario','El inventario se lleva solo','ajo')
            ids=await a.evaluate("""async()=>{const mk=async(nombre,unidad,paquete,trae,prov,sort)=>{const id=pz.uid();await pz.guardar('insumos',{id,nombre,unidad,paquete:{nombre:paquete,trae},proveedor:prov,entrega:1,cubre:3,sort,active:true});return id};const pan=await mk('Pan','und','Bolsa',10,'Panadería',1),q=await mk('Queso mozzarella','g','Bloque',2500,'Lácteos',2),po=await mk('Pollo','g','Bolsa',1000,'Carnes',3),toc=await mk('Tocineta','g','Paquete',500,'Carnes',4);
              for(const p of pz.mem.products.todos().filter(x=>x.category==='prenzados')){const t=(p.ing||[]).join(' ').toLowerCase()+p.description.toLowerCase();const g=[{i:pan,n:1},{i:q,n:40}];if(/pollo/.test(t))g.push({i:po,n:90});if(/tocineta/.test(t))g.push({i:toc,n:25});await pz.guardar('products',{...pz.mem.products.m.get(p.id),gasta:g})}
              const at=Date.now()-3*36e5;for(const [i,n] of [[pan,22],[q,2600],[po,1500],[toc,900]])await pz.guardar('movs',{id:pz.uid(),at,sede:'tunal',insumo:i,tipo:'conteo',n});return 1}""")
            await a.evaluate("pz.ir({p:'negocio',v:'inventario'})"); await a.wait_for_timeout(1200)
            await k.ve(a,'Descuenta con cada venta','Y avisa a qué hora se acaba algo, según lo que vendes cada día.',toca=False)
            await k.ve(a,'Toca uno y mira','',a.locator('.inv section button').first); await k.ve(a,'Cuánto hay y hasta cuándo','Cuando llegue el proveedor, anótalo aquí.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'La lista de compras','',a.locator('.inv .btn',has_text='compras')); await k.ve(a,'Por proveedor','Lista para mandar por WhatsApp.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'Una vez por semana, cuenta','',a.locator('.inv .btn',has_text='Contar')); await k.ve(a,'En unidades o en bolsas','Así aprende cuánto se gasta de verdad.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
        @cap
        async def ayudante():
            for it,c,ca,m in (([['prenzado-mexicano',2,'Sin cebolla'],['prenzado-mixto',1]],'Carlos','aqui',14),([['prenzado-mixto',1]],'Rosa','llevar',9),([['prenzado-mexicano',1]],'Paola','llevar',6),([['prenzado-mixto',2]],'Andrés','aqui',4),([['prenzado-pollo-tocineta',1]],'Luis','aqui',2)): await a.evaluate(LL,[it,c,ca,m,1,None])
            await a_casa(a); k=Cap('11_ayudante','Pregúntale a la app','ajo')
            await k.ve(a,'Está en todas las pantallas','','.pregunta')
            async def di(q,t,d):
                await a.locator('.pide input').fill(q); await k.ve(a,t,d,B(a,'Enviar'),espera=1200,caja=a.locator('.pide'))
            await k.ve(a,'Te dice qué falta ahora','Y si se juntan pedidos, por dónde empezar.',toca=False)
            await di('estamos llenos','Con la cocina llena','Escríbelo como lo dirías.'); await k.ve(a,'El orden exacto','Qué plato primero y a cuántos pedidos les sirve.',toca=False)
            await di('2 mexicanos y 1 combo, me pagan con 100 mil','Hace cuentas',''); await k.ve(a,'Con los precios de hoy','Y las vueltas, billete por billete.',toca=False)
            await di('se acabó la tocineta','También hace cosas',''); await k.ve(a,'Pero tú confirmas','Nada cambia hasta que toques el botón.',a.locator('.fi-a .btn').last,toca=False,caja=a.locator('.fi-a'))
            await di('¿cuánto llevamos hoy?','Pregunta por tus ventas','Solo se las cuenta a los dueños.'); await k.ve(a,'Con tus datos de verdad','Funciona aunque se vaya el internet.',toca=False)
            await di('se quemó la mano una compañera','En una emergencia',''); await k.ve(a,'Qué hacer, ya','Y siempre, el 123.',toca=False)
        @cap
        async def turno():
            await a_casa(a); k=Cap('12_turno','Cambiar de persona y salir','naranja')
            await k.ve(a,'¿Sigue otra persona?','Toca tu nombre.',a.locator('.soy button').last)
            await k.ve(a,'Que entre con su PIN','Así cada venta queda a nombre de quien la hizo.',toca=False); await a.locator('.reng, .gente button',has_text='Marta').first.tap(); await a.wait_for_timeout(500); await pin(a,'2580'); await a.wait_for_timeout(900); await a_casa(a)
            await k.ve(a,'¿Alguien nuevo? Que practique','«Aprender a usarla» trae pedidos inventados. No se daña nada.',a.locator('.enlace',has_text='Aprender'))
            await k.ve(a,'Una lección por puesto','La app señala qué tocar.',toca=False); await a.keyboard.press('Escape'); await a.wait_for_timeout(500)
            await k.ve(a,'Al irte, termina tu turno','',a.locator('.enlace',has_text='Terminar turno'))
            await k.ve(a,'Mira qué queda pendiente','Pedidos sin entregar, cobros y la caja, si eres la última persona.',toca=False); await a.keyboard.press('Escape')
        @cap
        async def falla():
            await a_casa(a); k=Cap('13_falla','Si algo falla','espresso')
            await k.ve(a,'Está al pie del inicio','En todos los equipos, para todos.',a.locator('.enlace',has_text='Si algo falla'))
            await k.ve(a,'Busca lo que pasa','Con su solución al lado. Funciona sin internet.',toca=False)
            for t,x,d in (('Se fue el internet','Se fue el internet','Sigan vendiendo. Todo se guarda y se pone al día solo.'),('pagó y no aparece','Pagó y no aparece','Mira el banco. Nunca entregues por un pantallazo.'),('Se perdió o se dañó','Se perdió un equipo','Sácalo desde otro: se borra solo.')):
                l=a.locator('.dudas > div, .dudas > details',has_text=re.compile(t,re.I))
                if not await l.count(): print('sin',t); continue
                await k.ve(a,x,d,l.first,toca=False)
        for f in FN:
            if SOLO and f.__name__ not in SOLO and f.__name__ not in ('pedido','cobrar'): continue
            try: await asyncio.wait_for(f(),120); print('bien',f.__name__)
            except Exception as e:
                print('MAL',f.__name__,str(e)[:300].replace('\n',' ')); await a.screenshot(path=f'/tmp/mira/mal_{f.__name__}.png')
            json.dump(CAP,open('cap.json','w'),ensure_ascii=False,indent=1)
        await b.close()
asyncio.run(main())
