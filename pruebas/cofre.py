"""Los datos de los clientes en el disco del equipo: cerrados con llave, y nunca se pierde una venta por cerrarlos."""
import asyncio, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo
from orden import pide
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
CRUDO="""async(b)=>{const d=await new Promise((r,j)=>{const q=indexedDB.open(b);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});const o={};for(const n of d.objectStoreNames){o[n]=await new Promise(r=>{const q=d.transaction(n).objectStore(n).getAll();q.onsuccess=()=>r(q.result)})}d.close();return JSON.stringify(o)}"""
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=780); await p.wait_for_timeout(800)
        for i in range(3): pide(f'30155500{i:02d}',canal='domicilio',direccion=f'Calle Secreta {i} # 12-34',nombre='Mariana')
        await p.wait_for_timeout(1500); ids=await p.evaluate("pz.mem.orders.todos().map(o=>o.id)")
        for i in ids: await p.evaluate(f"pz.aceptar('{i}',{{minutos:15}})")
        await p.wait_for_timeout(1500); await p.evaluate("pz.guardar('customers',{id:'3015550000',phone:'3015550000',name:'Mariana',address:'Calle Secreta 0',orders:1,spent:1,lastAt:Date.now()})"); await p.wait_for_timeout(1200)
        x=await p.evaluate(CRUDO,'prenzao'); ok('30155500' not in x and 'Secreta' not in x and 'Mariana' not in x,f'en el disco no hay ni un nombre, celular ni dirección ({len(x)//1000} KB revisados)')
        v=await p.evaluate("(async()=>({o:(await pz.db.table('orders').toArray()).map(o=>o.customer?.phone).sort(),c:(await pz.db.table('customers').orderBy('lastAt').reverse().limit(5).toArray()).map(c=>c.phone),g:(await pz.db.table('customers').get('3015550000'))?.address,b:await pz.db.table('outbox').count()}))()"); ok(v['o']==['3015550000','3015550001','3015550002'] and v['g']=='Calle Secreta 0' and '3015550000' in v['c'],f'y la app los lee completos: {v}')
        await p.reload(); await p.wait_for_function('window.pz'); await p.wait_for_timeout(1500); ok(await p.evaluate("pz.mem.orders.todos().every(o=>o.customer?.phone)"),'también después de cerrar y abrir')
        # viene de una versión anterior: todo estaba abierto
        await p.evaluate("""(async()=>{const l=await pz.db.table('orders').toArray();pz.db.close();const d=await new Promise(r=>{const q=indexedDB.open('prenzao');q.onsuccess=()=>r(q.result)});const t=d.transaction(['orders','customers','outbox'],'readwrite');for(const o of l)t.objectStore('orders').put(o);t.objectStore('customers').clear();t.objectStore('customers').put({id:'3015550009',phone:'3015550009',name:'Vieja',address:'Calle Vieja 9',orders:2,spent:9,lastAt:5});t.objectStore('outbox').put({key:'customers/3015550009',table:'customers',id:'3015550009',at:1});await new Promise(r=>t.oncomplete=r);d.close();localStorage.removeItem('pz.cofre.ok')})()""")
        x=await p.evaluate(CRUDO,'prenzao'); ok('3015550009' in x and 'Secreta' in x,'(se dejó como lo guardaba la versión de antes)')
        await p.reload(); await p.wait_for_function('window.pz'); await p.wait_for_timeout(2500); x=await p.evaluate(CRUDO,'prenzao'); ok('30155500' not in x and 'Vieja' not in x and 'Secreta' not in x,'al actualizar, lo de antes queda cerrado')
        ok(await p.evaluate("(async()=>(await pz.db.table('customers').get('3015550009'))?.address)()")=='Calle Vieja 9','sin perder a nadie'); ok(await p.evaluate("pz.mem.orders.todos().filter(o=>o.customer?.phone).length")==3,'ni un pedido')
        # se pierde la llave del teléfono: se recupera de los otros equipos y las ventas siguen
        await p.evaluate("(async()=>{pz.db.close();await new Promise(r=>{const q=indexedDB.deleteDatabase('prenzao-cofre');q.onsuccess=q.onerror=q.onblocked=r})})()"); await p.reload(); await p.wait_for_function('window.pz'); await p.wait_for_function("pz.estado().conexion==='enVivo'"); await p.wait_for_timeout(2500)
        r=await p.evaluate("(async()=>{const l=await pz.db.table('orders').toArray();return{n:l.length,con:l.filter(o=>o.customer?.phone).length,t:l.reduce((a,o)=>a+o.total,0)}})()"); ok(r['n']==3 and r['con']==3 and r['t']>0,f'si el teléfono pierde la llave, no se pierde la venta y los datos vuelven: {r}')
        # la copia de seguridad se puede restaurar en un equipo vacío
        t=await p.evaluate("pz.respaldo()"); c2=await b.new_context(viewport={'width':390,'height':780},service_workers='block'); q=await c2.new_page(); await q.goto('http://localhost:4180/'); await q.wait_for_function('window.pz'); await q.evaluate("t=>{void pz.restaurar(t)}",t); await q.wait_for_timeout(2500); await q.wait_for_function('window.pz'); await q.wait_for_timeout(800)
        r=await q.evaluate("(async()=>{const l=await pz.db.table('orders').toArray();return[l.length,l.reduce((a,o)=>a+o.total,0),l.every(o=>o.customer?.address?.startsWith('Calle Secreta')),(await pz.db.table('customers').toArray()).length>0]})()"); a=await p.evaluate("(async()=>{const l=await pz.db.table('orders').toArray();return[l.length,l.reduce((a,o)=>a+o.total,0),true,true]})()"); ok(r==a,f'una copia se restaura completa en un equipo vacío: {r}')
        # se olvida lo viejo
        await p.evaluate("(async()=>{const o=pz.mem.orders.todos()[0],d=new Date(Date.now()-95*86400e3);await pz.guardar('orders',{...o,id:'viejo',dayKey:d.toISOString().slice(0,10),createdAt:+d})})()"); n=await p.evaluate("pz.olvidar()"); o=await p.evaluate("(async()=>(await pz.db.table('orders').get('viejo')))()"); ok(n>=1 and o['customer']=={'name':'Mariana'} and o['total']>0,f"a los 90 días queda la venta y se va la persona: {o['customer']}")
        await b.close()
    print(len(M),'fallas',M)
if __name__=='__main__': asyncio.run(main())
