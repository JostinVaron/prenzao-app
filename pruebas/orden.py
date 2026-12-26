# Lo que agregó la 6.1: cancelar en efectivo, sacar un equipo, fallas a la vista, cuerpos rotos, orígenes, borrador y teclado.
import asyncio, json, sys, time, uuid, urllib.request, urllib.error
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, unir, SRV, APP
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
def http(u,d=None,hd={},crudo=None):
    try: r=urllib.request.urlopen(urllib.request.Request(SRV+u,data=crudo if crudo is not None else json.dumps(d).encode() if d is not None else None,headers={'content-type':'application/json',**hd}),timeout=10); t=r.read(); return r.status,(json.loads(t) if t[:1] in b'{[' else t.decode()),r.headers
    except urllib.error.HTTPError as e: t=e.read(); return e.code,(json.loads(t) if t[:1]==b'{' else t.decode()),e.headers
def pide(cel,**x): return http('/api/pedido',{'idem':str(uuid.uuid4()),'sede':'tunal','canal':'llevar','items':[{'id':'prenzado-mixto','qty':1}],'nombre':'Ana','celular':cel,'pago':'efectivo',**x})[1]
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=780); await p.wait_for_timeout(1000)
        est=lambda i: p.evaluate(f"pz.mem.orders.m.get('web-{i}')?.status")
        # cancelar
        o=pide('3011110001'); await p.wait_for_timeout(700); ok(await est(o['id'])=='nuevo','llega a la app'); r=http(f"/api/pedido/{o['id']}/cancelar",{})[1]; ok(r['estado']=='cancelado','el cliente cancela solo'); await p.wait_for_timeout(700); ok(await est(o['id'])=='cancelado','y en la app también queda cancelado'); ok(http('/api/pedido/'+o['id'])[1]['estado']=='cancelado','sin que la app lo reviva')
        o=pide('3011110002'); await p.wait_for_timeout(700); await p.evaluate(f"pz.aceptar('web-{o['id']}',{{minutos:15}})"); await p.wait_for_timeout(700); r=http(f"/api/pedido/{o['id']}/cancelar",{})[1]; ok(r['estado']=='preparando' and await est(o['id'])=='preparando','si ya está en la plancha, no se cancela solo')
        o=pide('',canal='aqui',punto=1); await p.wait_for_timeout(700); http(f"/api/pedido/{o['id']}/cancelar",{}); await p.wait_for_timeout(700); ok(await est(o['id'])=='cancelado','en la mesa, antes de pagar, también')
        # cuerpos rotos y origenes
        ok([http('/api/pedido',crudo=x)[0] for x in (b'{malo',b'null',b'[1]',b'"x"')]==[400]*4,'un envío roto da 400, no 500'); ok(http('/api/pqr',crudo=b'{')[0]==400 and http('/api/puerta',crudo=b'null')[0]==400,'en todas las puertas')
        ok('access-control-allow-origin' not in {k.lower() for k in http('/api/menu',hd={'origin':'https://malo.com'})[2]},'otra página no puede leer las respuestas'); ok(http('/api/menu',hd={'origin':'https://localhost'})[2].get('access-control-allow-origin')=='https://localhost','la app de Android sí')
        # titulos
        t=[http(u)[1].split('<title>')[1].split('<')[0] for u in ('/','/carta','/ayuda','/terminos','/datos')]; ok(len(set(t))==5,f'cada página tiene su título: {t[1:3]}'); ok('rel="canonical" href="https://prenzao.com/carta"' in http('/carta')[1],'y le dice a Google cuál es')
        # fallas
        http('/api/falla',{'de':'web','v':'x','msg':'TypeError: prueba 3001234567 laura@correo.com'}); s=await p.evaluate("pz.motor.salud()"); ok(s and s['fallas'] and '3001234567' not in s['fallas'][0]['msg'] and '@' not in s['fallas'][0]['msg'],f"la falla se ve en Salud y sin datos de nadie: {s['fallas'][0]['msg'] if s else None}"); await p.evaluate("setTimeout(()=>{throw new Error('Falla de prueba')},0)"); await p.wait_for_timeout(900); s=await p.evaluate("pz.motor.salud()"); ok(any('Falla de prueba' in f['msg'] and f['de']=='app' for f in s['fallas']),'una falla de la app se reporta sola')
        # sacar un equipo
        c2=await b.new_context(viewport={'width':390,'height':780},service_workers='block'); await c2.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); q=await c2.new_page(); await q.goto(APP); await q.wait_for_function('window.pz')
        await unir(p,q); await q.wait_for_function("pz.estado().conexion==='enVivo'"); await q.wait_for_timeout(1200); n=await q.evaluate("pz.mem.orders.todos().length"); ok(n>=3,f'el segundo equipo se une y trae {n} pedidos')
        eq=await q.evaluate("(async()=>(await pz.db.table('kv').get('device')).value.deviceId)()"); ok(await p.evaluate(f"pz.motor.sacar('{eq}')"),'se saca desde el otro celular'); await q.wait_for_timeout(2500); await q.wait_for_function('window.pz'); k=await q.evaluate("(async()=>({l:pz.mem.orders.todos().length,s:(await pz.db.table('kv').get('sync'))?.value?.secret,o:pz.estado().vinculado}))()"); ok(k['l']==0 and not k['s'],f'y se borra solo: {k}')
        ok(await p.evaluate("pz.estado().conexion")=='enVivo','el que lo sacó sigue trabajando')
        # el cliente no pierde lo que escribía, y el teclado no se sale
        c3=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,service_workers='block'); w=await c3.new_page(); w.on('pageerror',lambda e:ok(False,f'error web {e}'))
        await w.goto(SRV+'/carta'); await w.wait_for_timeout(700); await w.locator('.cats a',has_text='Hamburguesas').tap(); await w.wait_for_timeout(1500); ok('Criolla' in await w.locator('.lista li.on').inner_text() and await w.locator('.cats [aria-current=true]').inner_text()=='Hamburguesas','la categoría lleva a su parte y muestra servido su primer plato')
        await w.goto(SRV+'/carta'); await w.wait_for_timeout(500); await w.locator('.pon').nth(2).tap(); await w.wait_for_timeout(400); ok(await w.locator('.flota').count()==1 and 'papas' in await w.locator('.recien').inner_text(),'un toque agrega el plato y ofrece las papas ahí mismo'); await w.locator('.recien button',has_text='Ya no lo quiero').tap(); await w.wait_for_timeout(300); ok(await w.locator('.flota').count()==0,'y se deshace igual de fácil'); await w.locator('.tarj',has_text='Teriyaki').tap(); await w.wait_for_selector('.arm'); await w.locator('.arm .letras button').nth(1).tap(); ok(await w.locator('.arm .letras [aria-pressed=false]').count()==1,'en la hoja se quita lo que no se quiere')
        for _ in range(60): await w.keyboard.press('Tab')
        ok(await w.evaluate("!!document.activeElement.closest('.arm')"),'el teclado no se sale de la hoja'); await w.locator('.arm-p .btn').tap(); await w.wait_for_timeout(1800)
        await w.goto(SRV+'/pedido'); await w.wait_for_timeout(500); await w.fill('[autocomplete=given-name]','Laura'); await w.wait_for_timeout(250); await w.reload(); await w.wait_for_timeout(700); ok(await w.input_value('[autocomplete=given-name]')=='Laura','al recargar no se pierde lo escrito')
        await w.route('**/api/pqr',lambda r:r.abort()); await w.goto(SRV+'/ayuda'); await w.wait_for_timeout(500); r=await w.evaluate("(async()=>{const f=document.querySelector('form');for(const e of f.querySelectorAll('input,textarea,select')){if(e.type==='radio'||e.type==='checkbox'){if(!e.checked)e.click();continue}if(e.tagName==='SELECT')continue;const d=Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value');d.set.call(e,e.type==='email'?'a@b.co':e.type==='tel'?'3001234567':'Prueba de texto largo');e.dispatchEvent(new Event('input',{bubbles:true}))}f.requestSubmit();await new Promise(r=>setTimeout(r,900));return document.body.innerText})()"); ok('No hay conexión' in r and 'fetch' not in r,'sin señal, el error sale en español')
        await b.close()
    print(len(M),'fallas',M)
if __name__=='__main__': asyncio.run(main())
