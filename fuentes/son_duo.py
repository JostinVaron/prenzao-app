# Sonido del video para los dueños: piano y percusión de verdad (VCSL, CC0), voz y golpes a tiempo con la imagen.
import re
src=open('/home/claude/w/hist/son_hist.py').read().split('# --- piano.')[0].replace("VOZ=sys.argv[1]; OUT=sys.argv[2]; TOT=54.6","VOZ='/home/claude/w/voz/D5'; OUT='duo.wav'; TOT=77.0")
exec(src)
h=open('/home/claude/w/hist/son_hist.py').read()
exec('bombo='+h.split('bombo=')[1].split('# --- luces')[0].split('for i in range(11)')[0])      # bombo, B, B7, cae
exec('y,_=sf.read(V+\'Idiophones'+h.split("y,_=sf.read(V+'Idiophones")[1].split('prensa(14.9')[0]) # hierro, prensa
exec('def chis'+h.split('def chis')[1].split('c=chis(')[0])
n=int(TOT*S)
def soplo(t,d,a,b,v,sube=True):
    l=int(d*S); e=np.linspace(0,1,l)**2 if sube else np.sin(np.pi*np.arange(l)/l)**2; pon(F,t,bp(r.normal(size=(l,2)),a,b)*e[:,None],v)
def tic(t,v=.12,p=0,f=2600): z=np.exp(-np.arange(900)/110)*np.sin(np.arange(900)*2*np.pi*f/S)*.5+hp(r.normal(size=900)*np.exp(-np.arange(900)/60),3000)*.5; pon(F,t,z,v,p)
def suena(t,m,v=.16):
    l=int(.9*S); q=np.arange(l)/S; pon(F,t,(np.sin(2*np.pi*440*2**((m-69)/12)*q)+.35*np.sin(4*np.pi*440*2**((m-69)/12)*q))*np.exp(-q*6),v)
# --- plancha y prensa
pon(F,0,chis(6.9,95)*np.interp(np.arange(int(6.9*S))/S,[0,.4,4.6,4.75,5.6,6.9],[0,.7,.7,1.7,.9,.3])[:,None],.42)
for t in(.45,1.05,1.4,1.75,2.1,2.45,2.8,3.75): cae(t,.32)
prensa(4.7,1); prensa(6.95,1)
# --- música: 100 por minuto, piano corto y con aire, desde el logo
B0=.6; T0=6.95
AC=[(41,[57,60,65]),(38,[57,62,65]),(46,[58,62,65]),(48,[55,60,64])]
toca(.3,[38],.3); toca(1.5,[57],.24); toca(2.7,[62,65],.26); toca(3.9,[45,57,64],.3)
c=0
while True:
    t=T0+c*B0*4
    if t>73.0: break
    baj,ac=AC[c%4]; suave=.62 if (33.4<t<40 or 55.9<t<66.3) else 1
    toca(t,[baj],.5*suave); toca(t+B0*2.5,[baj+12],.3*suave)
    for i,b in enumerate((.5,1.5,2.0,3.0,3.5)): toca(t+b*B0,ac if i%2==0 else ac[1:],(.24+.05*(i==2))*suave,.012)
    if c%2: toca(t+B0*3.5,[ac[2]+12],.22*suave)
    if t>16 and suave==1:
        for b in(0,2,2.75): pon(F,t+b*B0,B[:int(.4*S)]*np.exp(-np.arange(min(len(B),int(.4*S)))/(.12*S)),.42)
        for b in range(8): l=int(.05*S); pon(F,t+b*B0/2,hp(r.normal(size=(l,2)),7000)*np.exp(-np.arange(l)/(.012*S))[:,None],.07 if b%2 else .035,.3)
    c+=1
toca(73.4,[29,41,53,57,60,65],.66,.012); toca(74.3,[69],.36); toca(74.9,[72],.34); toca(75.5,[77],.3); pon(F,73.4,B7[:int(1.4*S)],.7)
# --- lo que se mueve
for a in(21.25,33.4,40.2,55.9,66.4,73.3): soplo(a-.4,.4,250,2400,.3); pon(F,a,B[:int(.35*S)],.5)
for a in(9.0,10.36,12.05,13.6): soplo(a-.12,.2,400,2600,.14,False); cae(a+.1,.2)
suena(12.45,81,.10); suena(12.55,76,.08)
for i in range(5): cae(16.5+i*.13,.26,-.6+i*.3)
for i in range(34): tic(17.9+i*.032,.05,r.uniform(-.7,.7),r.uniform(1500,2600))
prensa(19.78,.45)
for a in(23.45,24.4,25.15): tic(a,.16)
soplo(25.7,.65,500,3200,.2,False); suena(26.4,77,.2); suena(26.56,84,.2); cae(29.45,.3)
for i in range(60): k=i/60; tic(33.8+3.4*k,.05*(1-.4*k),r.uniform(-.8,.8),1300+900*k)
suena(37.2,72,.16); suena(38.2,77,.18); suena(38.36,81,.16)
# el viernes: un toque por pedido que entra, con los mismos tiempos de la imagen
import subprocess,json
P=json.loads(subprocess.run(['node','-e',"eval(require('fs').readFileSync('noche.js','utf8')+';global.n=noche');console.log(JSON.stringify(n(1249,30).map(o=>o.t)))"],capture_output=True,text=True).stdout)
hx=np.r_[np.linspace(43.2,46.5,200),np.linspace(46.5,52,200),np.linspace(52,53.4,200)]; hy=np.r_[np.linspace(230,360,200),np.linspace(360,500,200),np.linspace(500,613,200)]
for t in P:
    if t>230: a=float(np.interp(t,hy,hx)); tic(a,.11,-.3,1900); cae(a,.14,-.3)
cae(53.3,.5); suena(53.3,60,.14)
for i in range(9): cae(57.0+i*.14,.24,-.7+i*.17)
for i in range(8): cae(61.9+i*.13,.24,-.7+i*.17)
suena(58.1,77,.12)
for i in range(4): cae(68.4+i*.75,.34);
# --- voz
TV={'01':.75,'02':3.45,'03':6.05,'04':9.0,'05':16.5,'06':21.35,'07':22.95,'08':25.9,'09':29.55,'10':33.85,'11':40.35,'12':48.3,'13':56.35,'14':61.4,'15':66.65}
for k,t in TV.items():
    x,sr=sf.read(f'{VOZ}/{k}.wav'); x=hp(x,75); x=x+.4*lp(x,210)-.18*hp(x,6500); x/=np.sqrt((x[abs(x)>.02]**2).mean()); g=np.sqrt(lp(x**2,14,1).clip(1e-6)); x*=np.minimum(1,(g/1.05)**-.45)
    pon(VO,t,x,.17); print(k,t,round(t+len(x)/S,2))
def sala(x,d,seg,br):
    l=int(seg*S); q=r.normal(size=(l,2))*np.exp(-np.arange(l)/(seg*.16*S))[:,None]; q=lp(hp(q,180),br); q/=np.sqrt((q**2).sum(0)); return np.stack([fftconvolve(x[:,i],q[:,i])[:len(x)] for i in(0,1)],1)*d
bajo=1-.5*np.clip(lp(np.abs(VO).max(1),3,1)*9,0,1)
M=M+sala(M,.2,1.8,4500); VO=VO+sala(VO,.035,.5,5000); F=F+sala(F,.06,.8,6000)
X=(M*.24+F*.36)*bajo[:,None]+VO; X=X[:n]; z=int(.7*S); X[-z:]*=np.linspace(1,0,z)[:,None]**1.4; X=np.tanh(X*1.15)/1.15; X/=np.abs(X).max()/.9; sf.write(OUT,X,S)
rm=lambda P,a,b:round(float(20*np.log10(np.sqrt((P[int(a*S):int(b*S)]**2).mean())+1e-9)),1)
for a,b in((9,16),(23,33),(48.5,52),(56.4,60)): print('voz',rm(VO,a,b),'resto',rm((M*.24+F*.36)*bajo[:len(M),None],a,b))
