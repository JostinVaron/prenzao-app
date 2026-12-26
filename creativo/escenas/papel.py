# Papel antigrasa P1A del manual: logo en espresso y gota en naranja, rejilla escalonada a -12 grados, sobre crema
import json
from playwright.sync_api import sync_playwright
W='/home/claude/prenzao-app/servidor/web/marca/'; L=json.load(open(W+'logo.json')); G=json.load(open(W+'gota.json')); vw,vh=L['vb']
a=250; h=a*vh/vw; dx,dy=900,660; s=''
for j in range(-4,12):
    for i in range(-4,12):
        x=i*dx+(j%2)*dx/2; y=j*dy
        s+=f'<g transform="translate({x} {y}) scale({a/vw})"><path fill="#30261D" fill-rule="evenodd" d="{L["d"]}"/></g><g transform="translate({x+a/2+dx/2-138} {y+h/2-24}) scale(.20)"><path fill="#E65404" d="{G["d"]}"/></g>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="4096" height="4096" viewBox="0 0 4096 4096"><rect width="4096" height="4096" fill="#F7F0E2"/><g transform="rotate(-12 2048 2048)">{s}</g></svg>'
open('papel.svg','w').write(svg)
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':4096,'height':4096}); g.set_content(f'<body style="margin:0">{svg}'); g.screenshot(path='papel.png'); b.close()
