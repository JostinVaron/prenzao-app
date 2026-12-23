import re
M=open('project/Main.dc.html').read(); cab=M[:M.index('<div style="position: relative')]; pie=M[M.index('</x-dc>'):]
QR={'1':'7704c3a415166aa68c012dac82328b66','2':'92794a31c34d4dc7ef555cd58dcce401','3':'410d589dd8463457afc37f392d10b28b','4':'7c753f980e3d0e9f4343c2b8d5193036','5':'0874558c81cccf6a5b6b1edf0a645148','6':'1eeb47539ca81b1597b07fd6d4adc73e'}
P="margin: 0; font-family: 'Prenzao Bold', sans-serif; font-weight: 400;"
def esc(n,t,h): open(f'project/{n}.dc.html','w').write(cab.replace('Panfleto, frente',t)+h+'\n'+pie)
paso=lambda n,t,s,y:f'''<p style="{P} position: absolute; left: 24px; top: {y}px; font-size: 40px; line-height: 1; color: #E65404">{n}</p>
<div style="position: absolute; left: 62px; top: {y+1}px; width: 168px; display: flex; flex-direction: column; gap: 2px">
<h2 style="margin: 0; font-size: 18px; line-height: 1.15; font-weight: 700">{t}</h2>
<p style="margin: 0; font-size: 13.4px; line-height: 1.3">{s}</p>
</div>'''
sede=lambda x,n,h,d,w:f'''<div style="position: absolute; left: {x}px; top: 445px; width: 176px; display: flex; flex-direction: column; gap: 2px; color: #F7F0E2; font-size: 12.5px; line-height: 1.32">
<h2 style="{P} font-size: 21px; line-height: 1.1">{n}</h2>
<p style="margin: 0; font-weight: 700">{h}</p>
<p style="margin: 0">{d}</p>
<p style="margin: 0">WhatsApp {w}</p>
</div>'''
esc('Reverso','Panfleto, reverso',f'''<div style="position: relative; width: 397px; height: 559px; box-sizing: border-box; overflow: hidden; background: #F7F0E2; color: #30261D; font-family: 'Prenzao Sans', sans-serif">
<h1 style="{P} position: absolute; left: 24px; top: 26px; width: 350px; font-size: 44px; line-height: 1">Así se pide</h1>
{paso(1,'Escanea','El QR de tu mesa o el de este panfleto.',98)}
{paso(2,'Arma tu plato','Quita y agrega. Lo ves armarse antes de pedirlo.',181)}
{paso(3,'Pide y síguelo','Te decimos en cuánto está y ves cuándo sale.',282)}
<p style="position: absolute; left: 24px; top: 379px; width: 215px; margin: 0; font-size: 12.5px; line-height: 1.3; font-weight: 700">Pagas al recibir, en efectivo o por transferencia.</p>
<img src="/_blob/867f6a8ba1d5e55661f0586b94356a40" alt="Prenzado ilustrado, separado por ingredientes" style="position: absolute; left: 240px; top: 100px; width: 142px; height: auto">
<div style="position: absolute; left: 0px; top: 427px; width: 397px; height: 132px; background: #30261D"></div>
{sede(24,'Tunal','1 pm a 10 pm','Cra 26 No. 48C-07 Sur, Local 01','300 162 9507')}
{sede(214,'Express','6 pm a 11:45 pm','Parque Bonavista 2','320 618 4428')}
</div>''')
for f,k,n,s in [('Mesa1','1','Mesa 1','Te lo llevamos a la mesa.'),('Mesa2','2','Mesa 2','Te lo llevamos a la mesa.'),('Mesa3','3','Mesa 3','Te lo llevamos a la mesa.'),('Caja','4','Caja','Recógelo aquí con tu número.'),('Barra1','5','Barra 1','Te lo llevamos a la barra.'),('Barra2','6','Barra 2','Te lo llevamos a la barra.')]:
    esc(f,'Tarjeta '+n,f'''<div style="position: relative; width: 397px; height: 559px; box-sizing: border-box; overflow: hidden; background: #E65404; color: #F7F0E2; font-family: 'Prenzao Sans', sans-serif">
<img src="/_blob/4b4ea4bb6f6c2c1bc802149ee82d6f68" alt="Prenzao" style="position: absolute; left: 24px; top: 24px; width: 62px; height: 59px">
<p style="{P} position: absolute; right: 24px; top: 36px; font-size: 32px; line-height: 1">{n}</p>
<h1 style="{P} position: absolute; left: 24px; top: 104px; width: 360px; font-size: 45px; line-height: 0.98">Escanea, arma<br>y prénzalo</h1>
<div style="position: absolute; left: 78px; top: 212px; width: 241px; height: 241px; border-radius: 20px; background: #F7F0E2"></div>
<img src="/_blob/{QR[k]}" alt="Código QR de prenzao.com/{k}" style="position: absolute; left: 102px; top: 236px; width: 193px; height: 193px">
<div style="position: absolute; left: 24px; top: 470px; width: 349px; display: flex; flex-direction: column; gap: 3px; text-align: center">
<p style="margin: 0; font-size: 19px; line-height: 1.25; font-weight: 700">{s}</p>
<p style="margin: 0; font-size: 14.7px; line-height: 1.3; font-weight: 700">Abre la cámara y apunta,<br>o entra a prenzao.com/{k}</p>
</div>
</div>''')
# versión para imprenta: A6 con 3 mm de sangrado
A={'00332687392e0beaf06749609c6337c1':'casa.png','867f6a8ba1d5e55661f0586b94356a40':'despiece.svg','4b4ea4bb6f6c2c1bc802149ee82d6f68':'logo-crema.svg','9464550afac980a7ae82958009cc778b':'Prenzao-Bold.woff2','62f75d2462d064d8fb1a4eb0469f9bea':'PrenzaoSans-Regular.woff2','0df66bb9a751eda254fb1dc19b836a25':'PrenzaoSans-Bold.woff2','1343864fa702e78e045a07e33f5fe898':'qr-sitio.svg',**{v:f'qr-{k}.svg' for k,v in QR.items()}}
def pag(ns,o):
    S=re.search(r'<style>.*?</style>',M,re.S)[0]; b=''
    for n in ns:
        h=open(f'project/{n}.dc.html').read(); h=h[h.index('<div style="position: relative'):h.index('</x-dc>')]
        fondo=re.search(r'background: (#\w+)',h)[1]; h=h.replace('overflow: hidden; background: '+fondo,'',1).replace('left: 0px; top: 427px; width: 397px; height: 132px','left: -16px; top: 427px; width: 440px; height: 160px')
        b+=f'<section style="width:112mm;height:155mm;background:{fondo};overflow:hidden;position:relative;break-after:page"><div style="position:absolute;left:3mm;top:3mm;transform-origin:0 0;transform:scale({105/25.4*96/397},{148/25.4*96/559})">{h}</div></section>'
    s='<!doctype html><meta charset=utf-8>'+S.replace('body{margin:0}','body{margin:0}@page{size:111mm 154mm;margin:0}section{margin-right:-1mm;margin-bottom:-1mm}')+b
    for k,v in A.items(): s=s.replace('/_blob/'+k,v)
    open(o,'w').write(s)
pag(['Main','Reverso'],'panfleto.html'); pag(['Mesa1','Mesa2','Mesa3','Caja','Barra1','Barra2'],'tarjetas.html')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page()
    for n in ['panfleto','tarjetas']: g.goto(f'file:///home/claude/w/pan/{n}.html'); g.wait_for_timeout(500); g.pdf(path=f'{n}_rgb.pdf',prefer_css_page_size=True,print_background=True)
    b.close()
