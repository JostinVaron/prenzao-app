# Pagos de punta a punta con llaves de mentira: firma, aviso de Wompi, repetidos, firma mala, timbre y cuántos toques cuesta un pedido.
import asyncio, json, hashlib, sys, time, uuid, urllib.request, urllib.error, urllib.parse
sys.path.insert(0,'/home/claude/w')
from playwright.async_api import async_playwright
from siembra import equipo, SRV
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
class No(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a): return None
ab=urllib.request.build_opener(No)
def http(u,d=None,hd={}):
    try: r=ab.open(urllib.request.Request(SRV+u,data=json.dumps(d).encode() if d is not None else None,headers={'content-type':'application/json',**hd}),timeout=10); return r.status,r.read().decode(),r.headers
    except urllib.error.HTTPError as e: return e.code,e.read().decode(),e.headers
def aviso(ref,cent,tx,st='APPROVED',firma=None):
    t={'id':tx,'status':st,'reference':ref,'amount_in_cents':cent,'currency':'COP','payment_method_type':'PSE'}; ts=int(time.time())
    return http('/api/wompi',{'event':'transaction.updated','data':{'transaction':t},'timestamp':ts,'signature':{'properties':['transaction.id','transaction.status','transaction.amount_in_cents'],'checksum':firma or h(f'{tx}{st}{cent}{ts}test_events_y')}})[0]
def pedir(pago='pasarela'): return http('/api/pedido',{'idem':str(uuid.uuid4()),'sede':'tunal','canal':'llevar','items':[{'id':'prenzado-mixto','qty':1}],'nombre':'Laura','celular':'3001234567','pago':pago})
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=360,h=780); await p.wait_for_timeout(1200)
        ok(json.loads(http('/api/menu')[1]).get('pasarela') is True,'la página sabe que hay pago en línea')
        s,t,_=pedir(); o=json.loads(t); ok(s==201,f'pedido con pago en línea {s} {t[:80] if s!=201 else ""}'); await p.wait_for_timeout(700)
        clave=await p.evaluate("pz.motor.timbre()"); a={'authorization':'Bearer '+clave['clave']}; ru=clave['url'].replace(SRV,'')
        s,t,_=http(ru,hd=a); print('  ',t); ok(s==200 and len(json.loads(t)['l'])==1,'el timbre ve el pedido por aceptar'); ok(http(ru,hd={'authorization':'Bearer mala'})[0]==401,'el timbre no abre con otra clave')
        ok('seguir' in http(f"/api/pago/{o['id']}")[2]['location'],'sin aceptar aún no deja pagar')
        await p.evaluate(f"pz.aceptar('web-{o['id']}',{{minutos:15}})"); await p.wait_for_timeout(900)
        ok(json.loads(http(ru,hd=a)[1])['l']==[],'aceptado, el timbre calla')
        l=http(f"/api/pago/{o['id']}")[2]['location']; q=dict(urllib.parse.parse_qsl(urllib.parse.urlparse(l).query)); cent=int(q['amount-in-cents'])
        ok(l.startswith('https://checkout.wompi.co/p/') and q['signature:integrity']==h(f"{q['reference']}{cent}COPtest_integrity_x") and cent==o['total']*100,f'va a Wompi por el valor exacto y con la firma bien: {cent/100:.0f}')
        ok(aviso(q['reference'],cent,'t-1',firma='0'*64)==401,'un aviso con firma falsa se rechaza'); ok(aviso(q['reference'],cent,'t-0','DECLINED')==200,'un pago rechazado no hace nada')
        await p.wait_for_timeout(500); est=lambda: p.evaluate(f"(()=>{{const o=pz.mem.orders.m.get('web-{o['id']}');return [o.payStatus,o.payments.length,o.payments[0]?.cuenta]}})()")
        ok((await est())[0]=='pendiente','sigue pendiente'); ok([aviso(q['reference'],cent,'t-1') for _ in range(3)]==[200]*3,'aviso bueno, tres veces'); await p.wait_for_timeout(1500)
        e=await est(); ok(e==['pagado',1,'PSE'],f'la app lo marca pagado una sola vez: {e}'); ok(json.loads(http(f"/api/pedido/{o['id']}")[1]).get('pagado') is True,'el cliente lo ve pagado')
        ok('seguir' in http(f"/api/pago/{o['id']}")[2]['location'],'pagado, no deja pagar otra vez')
        # cuántos toques
        async def pin():
            await p.wait_for_selector('.teclado')
            for ch in '2580': await p.locator('.teclado button',has_text=ch).first.click()
            await p.wait_for_timeout(500)
        await p.reload(); await pin(); await pin(); await p.locator('.btn',has_text='Ya lo anoté').click(); await p.wait_for_selector('.turno'); await p.locator('.enlace',has_text='Solo vengo').click(); await p.locator('.capa',has_text='Caja').click(); await p.wait_for_selector('.tm-p'); await p.wait_for_timeout(700)
        await p.evaluate("window.T=0;addEventListener('pointerdown',()=>T++,true)")
        for x in ('.tm-p > button >> nth=3','.bu-f.sin:has-text("lechuga")','[data-g=canal] button:has-text("Llevar")','[data-g=cobrar]','.billete:has-text("20.000")'): await p.locator(x).first.tap()
        await p.wait_for_selector('.hecho'); n=await p.evaluate('T'); r=await p.evaluate("(()=>{const o=pz.mem.orders.todos().sort((a,b)=>b.createdAt-a.createdAt)[0];return [o.channel,o.items.map(i=>[i.name,i.note]),o.payStatus,o.tomo]})()"); print('  ',r)
        ok(n==5 and r[0]=='llevar' and r[1][0][1]=='Sin lechuga' and r[2]=='pagado',f'un prenzado sin lechuga para llevar, cobrado, en {n} toques'); await p.screenshot(path='/tmp/pg.png')
        await b.close()
    print(len(M),'fallas',M)
asyncio.run(main())
