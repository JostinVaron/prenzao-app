"""La carta en vivo: se cambia un plato en la app y se mide cuánto tarda en verse en la página, en Google y en el papel.
También: corrector, historial, permisos, datos legales y quejas con respuesta."""
import asyncio, os, sys, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, unir, SRV, APP
from semanas import adentro
from orden import http
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=844); p.set_default_timeout(8000); await p.reload(); await p.wait_for_function('window.pz'); await adentro(p)
        cw=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block'); w=await cw.new_page(); w.on('pageerror',lambda e:ok(False,f'error web {e}')); await w.goto(SRV+'/carta'); await w.wait_for_timeout(4000)
        t=lambda x,**a: p.get_by_role('button',name=x,**a)
        await t('Negocio').first.click(); await p.locator('.tb-c').click(); await p.wait_for_timeout(300); await p.locator('.piso').first.click(); await p.wait_for_timeout(300); await p.locator('.reng .crece').nth(1).click(); await p.wait_for_selector('.plato')
        nom=await p.locator('.vista h2').inner_text(); n0=await p.locator('.ings .ing').count()
        await p.get_by_label('Agregar ingrediente').fill('pimenton asado y cebolla carameliada'); await p.get_by_label('Agregar ingrediente').press('Enter'); await p.wait_for_timeout(200)
        ing=await p.locator('.ings .ing').all_inner_texts(); ok(len(ing)==n0+2 and 'Pimentón asado' in ing and 'Cebolla caramelizada' in ing,f'corrige y separa lo que se escribe: {ing[-2:]}')
        await t('Sí, lleva esto').click(); await t('Confirmar',exact=True).click(); await p.locator('.largas button').first.click(); fr=await p.get_by_label('Frase del plato').input_value(); ok(20<len(fr)<=95,f'propone una frase: {fr}')
        await p.locator('.precios input').first.fill('18900'); await p.wait_for_timeout(100)
        t0=time.time(); await t('Guardar y publicar').click(); await w.get_by_text('$18.900').first.wait_for(timeout=15000); ms=round((time.time()-t0)*1000); ok(ms<3000,f'el precio nuevo sale en la página abierta en {ms} ms, sin recargar')
        ok(fr in await w.evaluate('document.body.innerText'),'y la frase también')
        h=http('/carta')[1]; ok('18.900' in h and '"price":18900' in h and fr in h,'Google lee el mismo precio y la misma frase'); ok('$18.900' in http('/imprimir')[1],'y la carta para imprimir también')
        await w.locator('.tarj',has_text='18.900').first.click(); await w.wait_for_selector('.arm'); x=await w.locator('.arm').inner_text(); ok('Contiene' in x and fr in x and 'Pimentón asado' in x,'al abrir el plato dice qué lleva y qué alérgenos contiene'); await w.keyboard.press('Escape')
        # historial
        await p.wait_for_timeout(500); await p.locator('.reng .crece').nth(1).click(); await p.wait_for_selector('.plato'); await p.locator('summary',has_text='Cómo estaba antes').click(); await t('Volver a esto').first.click(); await p.wait_for_timeout(200); ok(await p.locator('.ings .ing').count()==n0,'se puede volver a como estaba'); await p.keyboard.press('Escape')
        # un equipo que no es del dueño no cambia precios, pero sí puede decir que algo se acabó
        c2=await b.new_context(viewport={'width':390,'height':780},service_workers='block'); await c2.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')"); q=await c2.new_page(); await q.goto(APP); await q.wait_for_function('window.pz')
        await unir(p,q,nombre='Cocina'); await q.wait_for_function("pz.estado().conexion==='enVivo'"); await q.wait_for_timeout(1500)
        ok(await q.evaluate('pz.estado().nivel')==1,'el equipo de cocina entra sin mando')
        await q.evaluate("(async()=>{const x=pz.mem.products.m.get('prenzado-mixto');await pz.guardar('products',{...x,price:100,porSede:{}})})()"); await q.wait_for_timeout(2500)
        await c.close(); await q.wait_for_timeout(1200); m=http('/api/menu')[1]; pr=[y for y in m['platos'] if y['id']=='prenzado-mixto'][0]; ok(min(pr['precio'].values())>1000,f"un equipo sin mando no cambia el precio público: {pr['precio']}")
        ok(await q.evaluate("pz.motor.mando('cualquiera',true)")==False and (await q.evaluate('pz.motor.sacar("cualquiera")'))==False,'ni mete, ni saca, ni sube a otros equipos')
        # quejas con respuesta
        r=http('/api/pqr',{'nombre':'Laura','contacto':'300 123 4567','tipo':'Queja','texto':'Llegó frío el pedido de anoche','sede':'tunal'})[1]; ok(bool(r.get('radicado')),f"queja con número {r.get('radicado')}")
        ok(http('/api/pqr',{'consulta':r['radicado'],'contacto':'3009999999'})[0]==404,'con otro celular no se puede ver'); v=http('/api/pqr',{'consulta':r['radicado'],'contacto':'3001234567'})[1]; ok(v.get('radicado')==r['radicado'] and not v.get('respuesta'),'con el suyo ve que está en revisión')
        ok(await q.evaluate(f"pz.motor.responderPqr('{r['radicado']}','Gracias por avisar')")==False,'un equipo sin mando no responde quejas')
        await b.close()
    print(len(M),'fallas',M)
if __name__=='__main__': asyncio.run(main())
