# Primero se paga y después se cocina: todo el recorrido, con la página de verdad y el aviso del banco simulado.
import asyncio, json, sys, time, uuid, urllib.request, urllib.error
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, SRV
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
def http(u,d=None,hd={},metodo=None):
    try: r=urllib.request.urlopen(urllib.request.Request(SRV+u,data=json.dumps(d).encode() if d is not None else None,headers={'content-type':'application/json',**hd},method=metodo),timeout=10); return r.status,json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b'{}')
def pedir(nombre='Ana',cel='3001234567',canal='llevar',sede='tunal',**x): return http('/api/pedido',{'idem':str(uuid.uuid4()),'sede':sede,'canal':canal,'items':[{'id':'prenzado-mixto','qty':1}],'nombre':nombre,'celular':cel,'direccion':'Cra 1 # 2-3 torre 4','pago':'llave',**x})
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=360,h=780); await p.wait_for_timeout(1200)
        t=await p.evaluate("pz.motor.timbre()"); A={'authorization':'Bearer '+t['clave']}; ru=t['url'].replace(SRV,''); av=lambda i,txt,at=None: http(ru.replace('?timbre','?aviso'),{'id':i,'texto':txt,'at':at or int(time.time()*1000)},A)
        # ---- el cliente pide con sus dedos
        k=await b.new_context(viewport={'width':360,'height':780},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='block'); q=await k.new_page(); q.on('pageerror',lambda e:ok(False,f'error web {e}')); q.on('console',lambda m:m.type=='error' and ok(False,'consola '+m.text[:200]))
        await q.goto(SRV+'/'); await q.wait_for_timeout(3500); await q.screenshot(path='/tmp/p0.png'); await q.goto(SRV+'/carta'); await q.wait_for_selector('.tarj'); await q.wait_for_timeout(400); await q.locator('.tarj',has_text='Mixto').first.tap(); await q.wait_for_timeout(500); await q.locator('.arma-l button',has_text='Tomate').tap(); await q.locator('.arm-p .btn').tap(); await q.wait_for_selector('.flota'); await q.goto(SRV+'/'); await q.wait_for_timeout(900); ok('esperando' in await q.locator('.viva').inner_text(),'quien dejó el pedido a medias lo retoma desde la barra'); await q.screenshot(path='/tmp/p1.png')
        await q.locator('.v-b').tap(); await q.wait_for_selector('.paso'); await q.wait_for_timeout(300); await q.screenshot(path='/tmp/p2.png'); await q.locator('.paso-p .btn').tap(); await q.wait_for_timeout(300); await q.locator('.gr',has_text='Paso por él').tap(); await q.locator('.gr',has_text='Tunal').tap(); await q.screenshot(path='/tmp/p3.png'); await q.locator('.paso-p .btn').tap(); await q.wait_for_timeout(300); await q.locator('.paso-p .btn').tap(); await q.wait_for_timeout(200); ok('nombre' in await q.locator('[role=alert]').inner_text(),'dice qué falta')
        await q.locator('[autocomplete=given-name]').fill('Laura'); await q.locator('[type=tel]').fill('300 111 2233'); await q.screenshot(path='/tmp/p4.png'); await q.locator('.paso-p .btn').tap(); await q.wait_for_timeout(300); await q.screenshot(path='/tmp/p5.png'); ok(await q.locator('.gr.pronto').count()==2,'PSE y tarjeta se ven como lo que viene'); await q.locator('.paso-p .btn').tap(); await q.wait_for_selector('.tres',timeout=6000); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/p6.png',full_page=True)
        oid=q.url.split('/')[-1]; s,o=http('/api/pedido/'+oid); ok(o['estado']=='porpagar' and o['total']==o['subtotal']-1,f"valor único {o['total']} de {o['subtotal']}"); ok(o['pagar']['llave']=='@prenzao123','la llave sale del servidor')
        ok(len(await p.evaluate("pz.mem.orders.todos()"))==0,'sin pagar no entra a la app')
        await q.goto(SRV+'/'); await q.wait_for_timeout(900); ok('Falta tu pago' in await q.locator('.viva').inner_text(),'la barra dice que falta pagar'); await q.locator('.v-b').tap(); await q.wait_for_selector('.tres')
        # ---- banco
        ok(av('x1',f"Pagaste ${o['total']} en Éxito")[1]['usado'] is False,'plata que sale no paga nada'); ok(av('x2',f"Recibiste ${o['total']+2} de LAURA")[1]['usado'] is False,'otro valor no paga')
        ok(http(ru.replace('?timbre','?aviso'),{'id':'f','texto':f"Recibiste ${o['total']}",'at':1},{'authorization':'Bearer '+'x'*43})[0]==401,'un aviso sin la clave del negocio se rechaza')
        t0=time.time(); r=av('b1',f"Recibiste plata. LAURA G te envió ${o['total']:,}")[1]; ok(r['usado'],'el aviso del banco paga el pedido'); await q.wait_for_selector('.fiesta',timeout=3000); ms=int((time.time()-t0)*1000); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/p7.png'); ok(ms<1500,f'el cliente ve «pago recibido» en {ms} ms'); ok(av('b1',f"Recibiste ${o['total']}")[1]['usado'],'el mismo aviso repetido no paga otro')
        await p.wait_for_timeout(500); w=await p.evaluate("pz.mem.orders.todos().map(o=>[o.status,o.payStatus,o.total,o.payments.length,o.payments[0].monto,o.prometido,!!o.visto,o.items[0].note])"); ok(w==[['preparando','pagado',o['total'],1,o['total'],w[0][5],False,'Sin tomate']],f'entra a la app ya pago y en cocina: {w}')
        ok(len(http(ru,hd=A)[1]['l'])==1,'timbra hasta que alguien lo vea'); await q.wait_for_timeout(2500); await q.screenshot(path='/tmp/p8.png')
        await p.evaluate(f"pz.marcarVisto('web-{oid}')"); await p.wait_for_timeout(600); ok(http(ru,hd=A)[1]['l']==[],'visto, deja de timbrar')
        await p.evaluate(f"pz.cambiarMinutos('web-{oid}',25)"); await p.wait_for_timeout(500); ok(http('/api/pedido/'+oid)[1]['min']==25,'la cocina cambia el tiempo y el cliente lo ve')
        await q.goto(SRV+'/'); await q.wait_for_timeout(900); ok('En la plancha' in await q.locator('.viva').inner_text(),'barra en vivo: en la plancha'); await q.screenshot(path='/tmp/p9.png')
        await p.evaluate(f"pz.avanzar('web-{oid}')"); await q.wait_for_timeout(700); ok('listo' in await q.locator('.viva').inner_text(),'barra: listo, sin recargar'); await p.evaluate(f"pz.avanzar('web-{oid}')"); await q.wait_for_timeout(700); ok('provecho' in await q.locator('.viva').inner_text(),'barra: entregado'); await q.locator('button.v-x').tap(); await q.wait_for_timeout(300); ok('de la otra vez' in await q.locator('.viva').inner_text(),'y se quita: ofrece repetir')
        await q.goto(SRV+'/recibo/'+oid); await q.wait_for_selector('.recibo'); await q.wait_for_timeout(500); await q.screenshot(path='/tmp/p10.png',full_page=True)
        # ---- casos raros
        a=[pedir(f'Cliente{i}',f'30011122{i:02}')[1] for i in range(12)]; v=[x['total'] for x in a]; ok(len(set(v))==12,f'12 pedidos iguales, 12 valores distintos: {sorted(v)[:4]}…')
        for x in a: av('m'+x['id'],f"Te enviaron ${x['total']}")
        e=[http('/api/pedido/'+x['id'])[1]['pagado'] for x in a]; ok(all(e),'cada pago cae en el suyo')
        r=pedir('Camila','3009990001')[1]; r2=pedir('Pedro','3009990002')[1]; ok(av('r1',f"CAMILA RUIZ te envió ${r['subtotal']}")[1].get('pedido')==r['id'],'pagó el valor redondo: se reconoce por el nombre'); ok(av('r2',f"MARTA te envió ${r2['subtotal']}")[1]['usado'] is False,'redondo y con otro nombre: no se adivina')
        # a mano
        http(f"/api/pedido/{r2['id']}/avise",{'quien':'Marta Pérez'}); await p.wait_for_timeout(500); es=await p.evaluate("pz.esperan()"); ok(len(es)==1 and es[0]['quien']=='Marta Pérez','la caja ve quién dice que pagó'); 
        await p.evaluate(f"pz.motor.resolver('{r2['id']}',false)"); ok(http('/api/pedido/'+r2['id'])[1].get('noVemos'),'«no aparece» le avisa al cliente'); http(f"/api/pedido/{r2['id']}/avise",{}); await p.evaluate(f"pz.motor.resolver('{r2['id']}',true)"); await p.wait_for_timeout(500); ok(http('/api/pedido/'+r2['id'])[1]['pagado'],'confirmado a mano entra igual')
        # devolución
        await p.evaluate(f"pz.cancelar('web-{r2['id']}','Se acabó un ingrediente','pendiente')"); await p.wait_for_timeout(600); d=http('/api/pedido/'+r2['id'])[1]; ok(d['estado']=='cancelado' and d['devol']['estado']=='pendiente' and d['devol']['monto']==r2['total'],f"cancelado, le debemos {d['devol']}")
        http(f"/api/pedido/{r2['id']}/devolver",{'llave':'@marta99'}); await p.wait_for_timeout(700); ok(await p.evaluate(f"pz.mem.orders.m.get('web-{r2['id']}').devol.llave")=='@marta99','el cliente escribe su llave y llega a la app')
        ca=await p.evaluate("(()=>{const f=pz.flujo(pz.mem.orders.todos());return f.filter(x=>x.metodo==='efectivo').reduce((a,x)=>a+x.monto,0)})()"); await p.evaluate(f"pz.devolverPlata('web-{r2['id']}','efectivo')"); await p.wait_for_timeout(600); cb=await p.evaluate("(()=>{const f=pz.flujo(pz.mem.orders.todos());return f.filter(x=>x.metodo==='efectivo').reduce((a,x)=>a+x.monto,0)})()"); ok(cb-ca==-r2['total'],f'devuelto en efectivo: la caja baja {ca-cb}'); d=http('/api/pedido/'+r2['id'])[1]; ok(d['devol']['estado']=='hecha' and d['devol']['medio']=='efectivo','el cliente ve que ya se le devolvió')
        # seguridad del pedido
        ok(pedir(canal='domicilio',cerca=True)[1]['domicilio']==0 and pedir(canal='domicilio',cerca=False)[1]['domicilio']==2000,'cerca sin costo, lejos lo que diga la sede'); ok(pedir(canal='domicilio',lugar={'lat':4.5835,'lng':-74.1335},cerca=False)[1]['domicilio']==0 and pedir(canal='domicilio',lugar={'lat':4.61,'lng':-74.1},cerca=True)[1]['domicilio']==2000,'con ubicación manda la distancia, no lo que diga el cliente'); ok(all(k not in s for s in http('/api/menu')[1]['sedes'] for k in ('llave',)),'la llave no sale en la carta pública')
        x=http('/api/pedido',{'idem':str(uuid.uuid4()),'sede':'tunal','canal':'llevar','items':[{'id':'prenzado-mixto','qty':1,'precio':1}],'nombre':'<script>x','celular':'3001234567','pago':'llave','total':1})[1]; ok(x['subtotal']==16500,'el precio lo pone el servidor')
        # efectivo: al recoger espera a la sede; desde la mesa no se cocina hasta que pague en la caja
        s1,z1=pedir('Efe','3017770001',pago='efectivo',billete=20000); ok(s1==201 and z1['estado']=='nuevo' and z1['total']==z1['subtotal'],'efectivo: sin descuento y sin apartar valor'); await p.wait_for_timeout(700); ok(await p.evaluate(f"pz.mem.orders.m.get('web-{z1['id']}').status")=='nuevo','llega a la app sin cocinar'); pass
        await p.evaluate(f"pz.aceptar('web-{z1['id']}',{{minutos:15}})"); await p.wait_for_timeout(700); g=http('/api/pedido/'+z1['id'])[1]; ok(g['estado']=='preparando' and g['min']==15 and g.get('desde') and not g.get('pagado'),'la sede acepta y el cliente ve los minutos')
        s2,z2=pedir('Mesa','',canal='aqui',punto=2,pago='efectivo'); await p.wait_for_timeout(700); o2=await p.evaluate(f"(()=>{{const o=pz.mem.orders.m.get('web-{z2['id']}');return [o.status,!!o.espera,!!o.entro]}})()"); ok(o2==['preparando',True,False] and http('/api/pedido/'+z2['id'])[1]['estado']=='nuevo',f'mesa en efectivo: espera el pago en la caja {o2}')
        await p.evaluate(f"pz.pagar('web-{z2['id']}',[pz.nuevoPago('efectivo',{z2['total']},{{recibido:20000}})])"); await p.wait_for_timeout(800); g=http('/api/pedido/'+z2['id'])[1]; ok(g['estado']=='preparando' and g['pagado'],f"paga en la caja y entra a la plancha: {g['estado']}")
        # sin nadie atendiendo no se recibe plata
        await c.close(); await asyncio.sleep(1); s,z=http('/api/menu'); y=pedir('Nadie','3005550001')[1]; print('   sin equipos:',y.get('cocina'),y.get('pagar'))
        await b.close()
    print(len(M),'fallas',M)
asyncio.run(main())
