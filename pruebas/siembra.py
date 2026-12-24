# deja un equipo real conectado (la app) y la página activada; luego corre lo que se le pida
import asyncio, os
from playwright.async_api import async_playwright
APP='http://localhost:4180/'; SRV='http://localhost:8787'
async def equipo(b, sede='tunal', w=1333, h=800, horas=True, **k):
    c = await b.new_context(viewport={'width':w,'height':h}, has_touch=True, is_mobile=True, timezone_id='America/Bogota', service_workers='block', **k)
    await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')")
    p = await c.new_page(); p.on('pageerror', lambda e: print('ERROR app', e)); await p.goto(APP); await p.wait_for_function('window.pz')
    await p.evaluate("async(sede)=>{const id=pz.uid();await pz.guardar('people',{id,name:'Prueba',owner:true,rol:'dueno',tono:0,active:true,createdAt:1});await pz.guardarNegocio({});for(const s of ['trailer','tunal'])await pz.guardarSede(s,{abre:'00:00',cierra:'23:59',web:true,llave:{valor:'@prenzao123',nombre:'Jostin Prueba'}});await pz.motor.crear('P');await pz.ajustar({onboarded:true,sede,personId:id})}", sede)
    await p.wait_for_function("pz.estado().conexion==='enVivo'"); r = await p.evaluate("pz.motor.pagina('PRUEBA')"); print('puerta', r); await p.wait_for_timeout(1500)
    return c, p

async def unir(a, q, dueno='false', nombre='P'):
    """Mete el equipo q al negocio de a, con un código nuevo: cada uno sirve una sola vez."""
    cod = await a.evaluate(f'pz.motor.codigo({dueno})')
    await q.evaluate("async([c,n])=>{const [,s,pase]=c.split('.');const x=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));await pz.motor.unirse(Uint8Array.from(x,k=>k.charCodeAt(0)),n,pase)}", [cod, nombre])
