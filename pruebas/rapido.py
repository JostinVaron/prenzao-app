"""¿Pedir por la página es más fácil que por WhatsApp? Se cuentan toques, letras y pantallas de alguien nuevo y de alguien que vuelve,
y se estima el tiempo con el modelo KLM (Card, Moran y Newell, 1980) con los tiempos de teclado de celular de Palin et al., 2019 (36 palabras por minuto)."""
import asyncio, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from siembra import equipo, SRV
M=[]
def ok(c,m): print('OK   ' if c else 'FALLA',m); c or M.append(m)
TOQUE,PENSAR,LETRA=1.1,1.35,60/(36*5)
class Mano:
    def __init__(s,w): s.w=w; s.t=s.l=0
    async def toca(s,loc): s.t+=1; await loc.scroll_into_view_if_needed(); await loc.click(); await s.w.wait_for_timeout(250)
    async def escribe(s,loc,x): s.t+=1; s.l+=len(x); await loc.fill(x)
    def seg(s): return s.t*(TOQUE+PENSAR)+s.l*LETRA
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c,p=await equipo(b,w=390,h=780)
        await p.evaluate("pz.guardarSede('tunal',{domicilio:3000,lat:4.5806,lng:-74.13202})"); await p.wait_for_timeout(2500)
        cw=await b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,service_workers='block'); w=await cw.new_page(); w.on('pageerror',lambda e:ok(False,f'error web {e}')); w.set_default_timeout(8000)
        B=lambda x: w.get_by_role('button',name=x)
        # alguien nuevo, a domicilio
        await w.goto(SRV+'/'); await w.evaluate("localStorage.setItem('pz.sede','\"tunal\"')"); await w.goto(SRV+'/carta'); await w.wait_for_timeout(900); h=Mano(w)
        await h.toca(w.locator('.tarj').first); await h.toca(w.locator('.arm-p .btn')); await w.wait_for_timeout(1300); await h.toca(w.locator('.flota')); await h.toca(w.locator('.paso-p .btn'))
        await h.toca(B('Cerca')); await h.toca(w.locator('.paso-p .btn')); await h.escribe(w.locator('[autocomplete=given-name]'),'Laura'); await h.escribe(w.locator('[type=tel]'),'3001234567'); await h.escribe(w.locator('[autocomplete=street-address]'),'Cra 26 # 48C-20 Sur, El Tunal'); await h.toca(w.locator('.paso-p .btn'))
        x=await w.locator('main').inner_text(); ok('Te llega' in x and 'minutos' in x and 'Total' in x,'antes de pagar ve el total con domicilio y en cuánto le llega')
        await h.toca(w.locator('.gr',has_text='Efectivo')); await h.toca(w.locator('.paso-p .btn')); await w.wait_for_url('**/seguir/**'); n=h; print(f'     nuevo: {n.t} toques, {n.l} letras, {n.seg():.0f} s (estimado)')
        # la misma persona vuelve otro día
        w2=await cw.new_page(); w2.set_default_timeout(8000); await w2.goto(SRV+'/carta'); await w2.evaluate("localStorage.removeItem('pz.ultimo')"); await w2.goto(SRV+'/carta'); await w2.wait_for_timeout(900); h=Mano(w2)
        await h.toca(w2.locator('.otra')); await w2.wait_for_url('**/pedido'); await h.toca(w2.locator('.paso-p .btn')); ok(w2.url.endswith('/pedido/4'),'a quien vuelve no se le pregunta otra vez dónde vive ni cómo se llama')
        await w2.locator('.gr',has_text='Efectivo').click(); h.t+=1; await h.toca(w2.locator('.paso-p .btn')); await w2.wait_for_url('**/seguir/**'); print(f'     vuelve: {h.t} toques, {h.l} letras, {h.seg():.0f} s (estimado)'); ok(h.t<=4 and h.l==0,'quien vuelve pide sin escribir nada')
        # el mismo pedido por WhatsApp: abrir el chat, saludar, preguntar, decir qué, para dónde, cómo paga y esperar cada respuesta
        msgs=['Buenas, para un domicilio','un prenzao de pollo champiñón porfa','Cra 26 # 48C-20 Sur, El Tunal','Laura 3001234567','efectivo']; tw=2; lw=sum(map(len,msgs)); seg=(tw+2*len(msgs))*(TOQUE+PENSAR)+lw*LETRA
        print(f'     WhatsApp: {tw+2*len(msgs)} toques, {lw} letras, {seg:.0f} s (estimado) sin contar lo que tarden en contestar'); ok(h.seg()<seg/2,f'quien vuelve tarda menos de la mitad que por WhatsApp ({h.seg():.0f} s contra {seg:.0f} s)'); ok(n.seg()<seg*1.15,f'y alguien nuevo, lo mismo o menos ({n.seg():.0f} s contra {seg:.0f} s)')
        await b.close()
    print(len(M),'fallas',M)
if __name__=='__main__': asyncio.run(main())
