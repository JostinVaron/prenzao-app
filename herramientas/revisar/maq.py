import asyncio
from playwright.async_api import async_playwright
I="""clip-path: shape(from 0% 22%, curve to 9% 3% with 0% 6%/3% 1%, curve to 91% 3% with 34% 13%/66% 13%, curve to 100% 22% with 97% 1%/100% 6%, line to 100% 78%, curve to 91% 97% with 100% 94%/97% 99%, curve to 9% 97% with 66% 87%/34% 87%, curve to 0% 78% with 3% 99%/0% 94%, close);"""
CSS="""<style>
*{box-sizing:border-box}body,html{margin:0;height:100%%;background:var(--papel);overflow:hidden}
.m{position:fixed;inset:0;display:flex;flex-direction:column;font-family:var(--sans);color:var(--espresso);background:var(--papel)}
.m b,.m h1,.m .k{font-family:var(--bold);font-weight:700}
.top{height:72px;display:flex;align-items:center;gap:20px;padding:0 28px;font:700 26px var(--bold)}
.i{%s display:grid;place-content:center;justify-items:center;gap:8px;text-align:center}
</style>"""%I
def bil(v,n,s=''): return f'<div class="i" style="background:{ "var(--naranja)" if n else "#4a3e33"};color:var(--papel);height:132px;position:relative;{s}"><b style="font-size:44px;line-height:1">{v}</b>{"<span style=\"font:700 18px var(--sans)\">Te dio "+str(n)+"</span>" if n else ""}</div>'
B=CSS+f"""<div class="m"><div class="top"><span style="flex:1">Cobrar</span><span style="font:700 20px var(--sans)">Efectivo</span></div>
<div style="padding:10px 28px 0"><span style="font:700 22px var(--sans)">Total</span><br><b style="font-size:124px;line-height:.95">$33.500</b></div>
<div style="padding:34px 28px 0;flex:1"><span style="font:700 22px var(--sans)">Devuelve</span><br><b style="font-size:92px;line-height:1;color:var(--verde)">$16.500</b>
<div style="display:grid;gap:0;margin-top:22px">
{''.join(f'<div style="display:flex;align-items:baseline;gap:18px;padding:13px 0;border-top:2px solid #30261d22"><b style="font-size:44px;width:44px;color:var(--naranja)">1</b><b style="font-size:40px">{t}</b><span style="font-size:21px">{x}</span></div>' for t,x in [('$10.000','billete'),('$5.000','billete'),('$1.000','moneda o billete'),('$500','moneda')])}
</div></div>
<div style="background:var(--espresso);color:var(--papel);padding:26px 24px 26px;clip-path:shape(from 0% 26px,curve to 100% 26px with 33% -8px/66% -8px,line to 100% 100%,line to 0% 100%,close)">
<p style="margin:16px 0 16px;font:700 22px var(--sans)">Toca los billetes que te dio</p>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">{bil('100 mil',0)}{bil('50 mil',1)}{bil('20 mil',0)}{bil('10 mil',0)}{bil('5 mil',0)}{bil('2 mil',0)}</div>
<div class="i" style="margin-top:16px;height:104px;background:var(--naranja)"><b style="font-size:42px">Ya cobré</b></div></div></div>"""
K=''.join(f'<div class="i" style="background:var(--ajo);height:112px"><b style="font-size:50px">{k}</b></div>' for k in ['1','2','3','4','5','6','7','8','9','000','0','Borrar'])
C=CSS+f"""<div class="m"><div class="top"><span style="flex:1">Cobrar</span><span style="font:700 20px var(--sans)">Efectivo</span></div>
<div style="padding:0 28px 18px;display:flex;align-items:baseline;gap:16px"><span style="font:700 24px var(--sans)">Total</span><b style="font-size:64px;line-height:1">$33.500</b></div>
<svg viewBox="0 0 800 560" width="800" height="560" style="display:block">
<path d="M28 60C28 20 50 6 86 10C290 34 510 34 714 10C750 6 772 20 772 60V190C772 226 750 246 712 240C520 208 410 214 300 252C210 283 130 268 86 262C48 256 28 236 28 200Z" fill="var(--espresso)"/>
<path d="M28 330C28 286 50 268 88 276C150 290 226 304 306 272C414 234 520 228 712 260C752 266 772 284 772 322V490C772 530 750 546 714 540C510 516 290 516 86 540C50 546 28 530 28 490Z" fill="var(--verde)"/>
<g fill="var(--papel)" font-family="Prenzao Bold, var(--bold)" font-weight="700"><text x="64" y="86" style="font:700 26px var(--sans)">Te dio</text><text x="60" y="196" style="font:700 116px var(--bold)">$50.000</text>
<text x="64" y="372" style="font:700 26px var(--sans)">Devuelve</text><text x="60" y="492" style="font:700 124px var(--bold)">$16.500</text></g></svg>
<div style="padding:14px 28px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;flex:1;align-content:start">{K}</div>
<div class="i" style="margin:0 28px 24px;height:104px;background:var(--naranja);color:var(--papel)"><b style="font-size:42px">Ya cobré</b></div></div>"""
async def go():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=None); p=await b.new_page(viewport={'width':800,'height':1340})
        await p.goto('http://localhost:4190/'); await p.wait_for_timeout(1200)
        for n,h in (('B',B),('C',C)):
            await p.evaluate("h=>{document.body.innerHTML=h}",h); await p.evaluate("document.fonts.ready"); await p.wait_for_timeout(500); await p.screenshot(path=f'/home/claude/aud/n/maq{n}.png')
        await b.close()
asyncio.run(go())
