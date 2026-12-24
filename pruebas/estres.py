#!/usr/bin/env python3
"""Estrés: 10 equipos y la página pidiendo al tiempo, con cortes de internet y el servidor cayéndose.
Al final los 10 equipos deben tener EXACTAMENTE lo mismo y ningún pedido puede faltar.
  VITE_PRUEBA=1 npx vite build --outDir /tmp/bprueba && npx vite preview --outDir /tmp/bprueba --port 4180 &
  cd servidor && npx wrangler dev --port 8787 --var SIN_LIMITE:1 --var ACTIVACION:<sha256 de PRUEBA> &   ·   python3 pruebas/estres.py"""
import asyncio, json, os, random, statistics as st, subprocess, sys, time, urllib.request, uuid
from playwright.async_api import async_playwright
APP = os.environ.get('URL_APP', 'http://localhost:4180/'); SRV = os.environ.get('SRV', 'http://localhost:8787'); N = int(os.environ.get('EQUIPOS', 10)); SEG = int(os.environ.get('SEG', 60))
MAL = []; random.seed(7)
def ok(c, m): print('OK   ' if c else 'FALLA', m, flush=True); c or MAL.append(m)
def http(ruta, cuerpo=None, clave=None):
    r = urllib.request.Request(SRV + ruta, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers={'content-type': 'application/json', **({'authorization': 'Bearer ' + clave} if clave else {})})
    try:
        with urllib.request.urlopen(r, timeout=20) as x: return x.status, json.load(x)
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')
    except (OSError, ValueError): return 0, {}  # sin señal: la página reintenta con la misma marca
ahttp = lambda *a: asyncio.to_thread(http, *a)
VENDER = """async(k)=>{const c=pz.mem.products.todos().filter(p=>p.price>0);const p=c[k%c.length];const o=await pz.crearPedido({channel:'aqui',items:[{id:'a',productId:p.id,name:p.name,price:p.price,qty:1+k%3}],deliveryFee:0,note:'t'+performance.timeOrigin.toFixed(0)},k%2?[pz.nuevoPago('efectivo',p.price*(1+k%3))]:[]);return o&&o.id}"""
MOVER = """async(k)=>{const l=pz.mem.orders.todos();const v=l.filter(o=>['nuevo','preparando','listo'].includes(o.status));if(!v.length)return;const o=v[k%v.length];if(o.status==='nuevo')await pz.aceptar(o.id,{domicilio:3000,minutos:15});else await pz.avanzar(o.id);if(o.payStatus==='pendiente'&&k%3===0&&o.status!=='nuevo')await pz.pagar(o.id,[pz.nuevoPago('efectivo',o.total)])}"""
HUELLA = "()=>{const l=[...pz.mem.orders.todos()].sort((a,b)=>a.id<b.id?-1:1);return pz.canon(l)}"
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); E = []
        async def equipo(i):
            c = await b.new_context(viewport={'width': 800, 'height': 600}, timezone_id='America/Bogota', service_workers='block')
            await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}')")
            p = await c.new_page(); p.on('pageerror', lambda e: ok(False, f'error en el equipo {i}: {e}')); await p.goto(APP); await p.wait_for_function('window.pz'); E.append((c, p)); return p
        a = await equipo(0)
        await a.evaluate("async()=>{const id=pz.uid();await pz.guardar('people',{id,name:'Prueba',owner:true,rol:'dueno',tono:0,active:true,createdAt:1});await pz.guardarNegocio({});for(const s of ['trailer','tunal'])await pz.guardarSede(s,{llave:{valor:'@prueba',nombre:'Prueba'},abre:'00:00',cierra:'23:59',web:true});await pz.motor.crear('Prueba');await pz.ajustar({onboarded:true,sede:'trailer',personId:id})}")
        cod = await a.evaluate('pz.motor.codigo()'); sec = cod.split('.')[1]
        for i in range(1, N):
            p = await equipo(i)
            await p.evaluate("async([s,i])=>{const u=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));await pz.ajustar({onboarded:true,sede:i%4===3?'tunal':'trailer'});await pz.motor.unirse(u,'P')}", [sec, i])
        for _, p in E: await p.wait_for_function("pz.estado().conexion==='enVivo'&&pz.mem.people.m.size>0", timeout=20000)
        ok(True, f'{N} equipos conectados en vivo')
        r = await a.evaluate("pz.motor.pagina('PRUEBA')"); ok(r.get('estado') == 'mia', f'la página quedó conectada {r}')
        for _ in range(40):
            s, m = await ahttp('/api/menu')
            if s == 200 and all(x['abierto'] for x in m['sedes']): break
            await asyncio.sleep(.5)
        ok(s == 200 and len(m['platos']) == 28, f'la página tiene la carta ({len(m.get("platos", []))} platos con precio)'); platos = [x['id'] for x in m['platos'] if x['cat'] == 'prenzados']
        # 1. cuánto tarda un pedido de la caja en verse en los otros
        await a.evaluate("()=>{window.t=0}"); L = []
        for k in range(20):
            for _, p in E[1:]: await p.evaluate("()=>{window.vio=null;const n=pz.mem.orders.m.size;const q=pz.mem.orders.oir(()=>{if(pz.mem.orders.m.size>n&&!window.vio){window.vio=Date.now();q()}})}")
            t0 = await a.evaluate("async(k)=>{const t=Date.now();await (" + VENDER + ")(k);return t}", k)
            for _, p in E[1:]: await p.wait_for_function('window.vio', timeout=8000, polling=20); L.append(await p.evaluate('window.vio') - t0)
        L.sort(); ok(L[-1] < 1500, f'caja → otros {N-1} equipos: mitad en {st.median(L):.0f} ms, el 95 % en {L[int(len(L)*.95)]} ms, el peor {L[-1]} ms')
        # 2. todos a la vez, con cortes
        hechos = await a.evaluate('pz.mem.orders.todos().map(o=>o.id)'); web = []; fallos = []; fin = time.time() + SEG
        async def trabaja(i, c, p):
            k = i * 1000
            while time.time() < fin:
                k += 1; x = random.random()
                if x < .5: hechos.append(await p.evaluate(VENDER, k))
                else: await p.evaluate(MOVER, random.randrange(10**6))
                await asyncio.sleep(random.uniform(.05, .5))
        async def cortes(c):
            while time.time() < fin - 5:
                await asyncio.sleep(random.uniform(4, 14)); await c.set_offline(True); await asyncio.sleep(random.uniform(1, 7)); await c.set_offline(False)
        async def clientes(j):
            while time.time() < fin:
                q = {'idem': str(uuid.uuid4()), 'sede': random.choice(['trailer', 'trailer', 'tunal']), 'canal': 'aqui', 'punto': random.randint(1, 6), 'items': [{'id': random.choice(platos), 'qty': random.randint(1, 3)}], 'nombre': f'Cliente {j}', 'pago': 'llave'}
                t = time.time(); s, r = await ahttp('/api/pedido', q)
                while s in (0, 500, 502, 503): await asyncio.sleep(.8); s, r = await ahttp('/api/pedido', q)
                if s != 201: fallos.append((s, r)); continue
                TW.append(time.time() - t); web.append(q['idem'])
                t = time.time(); av = {'id': 'a' + q['idem'], 'texto': f"Recibiste ${r['total']:,}", 'at': int(t * 1000)}
                s1, x = await ahttp(BANCO[0], av, BANCO[1])
                while s1 != 200: await asyncio.sleep(.8); s1, x = await ahttp(BANCO[0], av, BANCO[1])
                PG.append(time.time() - t)
                if x.get('pedido') != r['id']: fallos.append(('pago cruzado', x, r['id']))
                if random.random() < .2: s2, r2 = await ahttp('/api/pedido', q); assert s != 201 or s2 not in (200, 201) or r2['numero'] == r['numero'], 'el reenvío duplicó'
                await asyncio.sleep(random.uniform(.1, .8))
        async def apagon():
            if os.environ.get('TUMBAR'):
                await asyncio.sleep(SEG / 2); print('     se apaga el servidor a la fuerza', flush=True); subprocess.run(os.environ['TUMBAR'], shell=True)
                t = time.time(); await asyncio.sleep(2)
                while (await ahttp('/api/vivo'))[0] != 200: await asyncio.sleep(.5)
                print(f'     volvió a los {time.time()-t:.0f} s', flush=True)
        TW = []; PG = []
        tb = await a.evaluate('pz.motor.timbre()'); BANCO = (tb['url'].replace(SRV, '').replace('?timbre', '?aviso'), tb['clave'])
        await asyncio.gather(*(trabaja(i, c, p) for i, (c, p) in enumerate(E)), *(cortes(c) for c, _ in E[:5]), *(clientes(j) for j in range(6)), apagon())
        for c, _ in E: await c.set_offline(False)
        hechos = [h for h in hechos if h]; todos = set(hechos) | {f'web-{w}' for w in web}
        print(f'     {len(hechos)} pedidos en caja y {len(web)} de la página en {SEG} s ({(len(hechos)+len(web))/SEG*60:.0f} por minuto), 5 equipos perdiendo la señal')
        TW.sort(); ok(not fallos, f'la página aceptó todos: mitad en {st.median(TW)*1000:.0f} ms, 95 % en {TW[int(len(TW)*.95)]*1000:.0f} ms' + (f' · fallos {fallos[:3]}' if fallos else ''))
        PG.sort(); ok(len(PG) == len(web), f'cada pago quedó en su pedido: {len(PG)} pagos, mitad en {st.median(PG)*1000:.0f} ms, 95 % en {PG[int(len(PG)*.95)]*1000:.0f} ms')
        async def iguales(seg):
            t = time.time()
            while time.time() - t < seg:
                h = [await p.evaluate(HUELLA) for _, p in E]; q = [await p.evaluate("pz.db.table('outbox').count()") for _, p in E]
                if len(set(h)) == 1 and not any(q): return time.time() - t, h
                await asyncio.sleep(.3)
            print('     por enviar:', q, 'estado:', [await p.evaluate('pz.estado().conexion') for _, p in E])
            x = [{o['id']: o for o in json.loads(y)} for y in h]
            d = [i for i in x[0] if any(y.get(i) != x[0][i] for y in x)]; print('     distintos:', len(d)); [print('    ', json.dumps(y.get(d[0]))[:1500]) for y in x[:3]]
            return None, h
        t, h = await iguales(40); ok(t is not None, f'los {N} equipos quedaron idénticos en {t or 0:.1f} s' if t is not None else f'quedaron distintos: {len(set(h))} versiones')
        ids = {o['id'] for o in json.loads(h[0])}; ok(ids == todos, f'no falta ni sobra ningún pedido: {len(ids)} de {len(todos)}')
        l = json.loads(h[0]); n = {}
        for o in l:
            if o.get('source') == 'web': n.setdefault((o['sede'], o['dayKey']), []).append(o['number'])
        ok(all(len(v) == len(set(v)) for v in n.values()), 'ningún número de la página se repite')
        ok(all(sum(p['monto'] for p in o['payments']) == o['total'] for o in l if o['payStatus'] == 'pagado' and len(o['payments']) == 1), 'los pagos cuadran')
        # 3. un equipo que llega nuevo trae todo
        t = time.time(); p = await equipo(N); await p.evaluate("async(s)=>{const u=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));await pz.ajustar({onboarded:true,sede:'trailer'});await pz.motor.unirse(u,'P')}", sec)
        await p.wait_for_function(f"pz.mem.orders.m.size>={len(ids)}", timeout=30000); ok(True, f'un equipo nuevo trae los {len(ids)} pedidos en {time.time()-t:.1f} s')
        # 4. respaldo: una red que bloquea las conexiones en vivo
        c = await b.new_context(service_workers='block'); await c.add_init_script(f"localStorage.setItem('prenzao.servidor','{SRV}');window.WebSocket=class{{constructor(){{this.readyState=0;setTimeout(()=>this.onerror&&this.onerror(),30)}}send(){{}}close(){{}}}}")
        p = await c.new_page(); await p.goto(APP); await p.wait_for_function('window.pz'); await p.evaluate("async(s)=>{const u=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));await pz.ajustar({onboarded:true,sede:'trailer'});await pz.motor.unirse(u,'P')}", sec)
        await p.wait_for_function(f"pz.mem.orders.m.size>={len(ids)}", timeout=40000); i = await p.evaluate(VENDER, 5); await a.wait_for_function("i=>pz.mem.orders.m.has(i)", arg=i, timeout=15000); ok(True, 'con la conexión en vivo bloqueada también recibe y envía')
        s, r = await ahttp('/api/pedido', {'idem': str(uuid.uuid4()), 'sede': 'trailer', 'canal': 'aqui', 'items': [{'id': platos[0], 'qty': 1, 'precio': 1}], 'nombre': 'x', 'pago': 'llave'}); ok(s == 201 and r['total'] > 10000, 'el precio lo pone el servidor, no el celular del cliente')
        await b.close()
    print(f'\n{len(MAL)} fallas'); sys.exit(bool(MAL))
asyncio.run(main())
