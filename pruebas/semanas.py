# Un negocio con cuatro semanas de ventas creíbles, para probar inventario, ventas y ayudante. Todo inventado.
JS='''async([sede,sem,semilla])=>{let z=semilla||7;const R=()=>(z=(z*1103515245+12345)%2147483648)/2147483648;const carta=pz.mem.products.todos().filter(p=>p.active&&p.price>0&&['prenzados','hamburguesas','hotdogs'].includes(p.category));
const base=carta.slice(0,14),dia=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,l=[];let num=1;
for(let k=sem*7;k>=0;k--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-k);const f=[26,14,15,17,22,38,44][d.getDay()],n=Math.round(f*(.85+R()*.3));for(let i=0;i<n;i++){const h=13+9*Math.pow(R(),.75),at=d.getTime()+h*3600e3;if(k===0&&at>Date.now())continue;const p=base[Math.floor(Math.pow(R(),1.6)*base.length)],q=R()<.2?2:1,canal=R()<.35?'llevar':R()<.5?'domicilio':'aqui';l.push({id:`s-${k}-${i}`,number:num++,sede,channel:canal,source:R()<.3?'web':'caja',status:'entregado',statusAt:at+18*6e4,createdAt:at,entro:at,dayKey:dia(d),items:[{id:'i1',productId:p.id,name:p.name,qty:q,price:p.price}],subtotal:p.price*q,discount:0,deliveryFee:0,total:p.price*q,payments:[{id:'p1',metodo:R()<.55?'efectivo':'transferencia',cuenta:'Nequi',monto:p.price*q,at}],payStatus:'pagado',log:[{at,status:'preparando',by:''},{at:at+(9+R()*9)*6e4,status:'listo',by:''}],updatedAt:at,_h:'0'})}}
await pz.db.table('orders').bulkPut(l);return l.length}'''
async def sembrar(p,sede='tunal',semanas=4,semilla=7):
    n=await p.evaluate(JS,[sede,semanas,semilla]); await p.reload(); await p.wait_for_function('window.pz'); await p.wait_for_function("pz.estado().conexion==='enVivo'"); return n
async def adentro(p):
    '''Entra como lo haría una persona: crea su PIN y dice que solo viene a mirar.'''
    for _ in range(12):
        t=await p.evaluate("document.body.innerText")
        if await p.locator('.pin').count():
            for d in '2468': await p.locator('.teclado button',has_text=d).first.click(); await p.wait_for_timeout(60)
            await p.wait_for_timeout(500); continue
        if '¿Dónde trabajas hoy?' in t: return
        for x in ('Ya lo anoté','Ahora no','Solo vengo a mirar','solo vengo a mirar','Solo mirar','Prueba'):
            l=p.get_by_role('button',name=x)
            if await l.count(): await l.first.click(); break
        await p.wait_for_timeout(500)
    print(t[:400])
