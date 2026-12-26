from PIL import Image,ImageDraw
import subprocess
a=Image.open('mo_cuerpo.png').convert('RGBA'); k=a.width/4.2
subprocess.run(['python3','-c',"import cairosvg;cairosvg.svg2png(url='/home/claude/prenzao-marca/logo/Prenzao_Logo_forma_sin_fondo.svg',write_to='lg.png',output_width=600)"],check=False)
l=Image.open('lg.png').convert('RGBA'); al=l.split()[3]; bb=al.getbbox(); al=al.crop(bb); w=int(.62*k); h=int(al.height*w/al.width); al=al.resize((w,h),Image.LANCZOS)
cx=a.width/2+(-1.465+.02)*k; cy=a.height/2-(1.975-1.58)*k
c=Image.new('RGBA',(w,h),(0xEF,0xDB,0xB4,255)); a.paste(c,(int(cx-w/2),int(cy-h/2)),al)
O='/home/claude/prenzao-app/servidor/web/estatico/sitio/'
print(a.getbbox(),a.size)
for s in(1200,640): i=a.resize((s,int(a.height*s/a.width)),Image.LANCZOS); i.save(O+f'moto-{s}.webp',quality=82,method=6); i.save(O+f'moto-{s}.avif',quality=60,speed=4)
r=Image.open('mo_rueda.png'); r.resize((320,320),Image.LANCZOS).save(O+'rueda.webp',quality=82,method=6)
W=Image.new('RGB',a.size,(60,38,26)); s=int(1.28*k); q=r.resize((s,s))
for x in(-1.18,1.32): W.paste(q,(int(a.width/2+(x+.02)*k-s/2),int(a.height/2-(.62-1.58)*k-s/2)),q)
W.paste(a,(0,0),a); W.save('/home/claude/aud/act4.png')
