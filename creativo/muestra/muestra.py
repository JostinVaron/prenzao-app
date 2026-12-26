import re,os,shutil,subprocess,json,urllib.request
P='/home/claude/prenzao-app/servidor/public'; O='/home/claude/muestra'
subprocess.run('cd /home/claude/prenzao-app/servidor && npx vite build',shell=True,capture_output=True)
shutil.rmtree(O,ignore_errors=True); os.makedirs(O+'/assets')
from PIL import Image
menu=json.loads(urllib.request.urlopen('http://localhost:8787/api/menu').read())
for s in menu['sedes']: s['abre'],s['cierra']=('18:00','23:45') if s['id']=='trailer' else ('13:00','22:00')
menu['modo']='pruebas'; json.dump(menu,open(O+'/menu.json','w'),ensure_ascii=False)
html=urllib.request.urlopen('http://localhost:8787/').read().decode()
cssjs=[]
def cambia(t):
    t=t.replace('avif','webp').replace('-520.webp','-1000.webp')
    return re.sub(r'''(["'`(, ]|&quot;)/(bandeja|sitio|fotos|platos|letra|regalo|assets|logo\.svg|icon)''',r'\1\2',t)
js=[f for f in os.listdir(P+'/assets')]
for f in js:
    t=cambia(open(f'{P}/assets/{f}').read()).replace('location.pathname','__ruta()')
    t=re.sub(r'''[`"']serviceWorker[`"']\s*in navigator''','!1',t)
    open(f'{O}/assets/{f}','w').write(t)
SHIM=open('/home/claude/aud/shim.js').read()
html=re.sub(r'<script[^>]*id="menu".*?</script>','',html,flags=re.S) if False else html
html=re.sub(r'(<script[^>]*id="menu"[^>]*>).*?(</script>)',lambda m:m[1].replace('data-at="','data-at="0')+json.dumps(menu,ensure_ascii=False).replace('<','\\u003c')+m[2],html,flags=re.S)
html=cambia(html)
html=re.sub(r' nonce="[^"]*"','',html); html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html); html=re.sub(r'<link rel="(manifest|canonical|icon|apple-touch-icon)"[^>]*>','',html); html=re.sub(r'<meta property="og[^>]*>','',html)
html=re.sub(r'<script type="application/ld\+json".*?</script>','',html,flags=re.S)
html=re.sub(r'<title>.*?</title>','<title>Prenzao, página 7 de muestra</title>\n<meta name="claude:search" content="Muestra navegable de la página de pedidos de Prenzao: inicio con bandejas, carta, pedido armado en vivo, pago simulado, seguimiento, historia, sedes, alianzas y contacto. No recibe pedidos ni pagos de verdad.">',html,flags=re.S)
base="<script>document.write('<base href=\"'+location.href.split(/[?#]/)[0].replace(/[^/]*$/,'')+'\">')</script>"
html=html.replace('<head>','<head>'+base,1).replace('</head>','<script>'+SHIM+'</script></head>',1)
open(O+'/index.html','w').write(html)
todo=html+''.join(open(f'{O}/assets/{f}').read() for f in js)
n=0
ids=[p['id'] for p in menu['platos']]
for d in ('bandeja','sitio','fotos','letra','platos'):
    os.makedirs(f'{O}/{d}',exist_ok=True)
    for f in sorted(os.listdir(f'{P}/{d}')):
        b,e=os.path.splitext(f); src=f'{P}/{d}/{f}'
        if d=='platos' and '/platos/' not in todo and 'platos/' not in todo: continue
        if e=='.avif':
            if not os.path.exists(f'{P}/{d}/{b}.webp'): Image.open(src).save(f'{O}/{d}/{b}.webp',quality=74,method=5)
        else: shutil.copy(src,f'{O}/{d}/{f}')
for f in ('logo.svg','icon.svg'): 
    if os.path.exists(f'{P}/{f}'): shutil.copy(f'{P}/{f}',O)
print(sum(len(x) for _,_,x in os.walk(O)),subprocess.run(['du','-sh',O],capture_output=True,text=True).stdout)
