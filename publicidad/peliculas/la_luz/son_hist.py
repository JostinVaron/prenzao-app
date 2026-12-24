# Sonido de «La luz»: piano vertical de verdad (VCSL, CC0), golpes de metal reales, chisporroteo y ciudad hechos aquí.
import numpy as np,soundfile as sf,sys,glob,re,json
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
S=44100; r=np.random.default_rng(8); V='/home/claude/w/son/VCSL/'; VOZ=sys.argv[1]; OUT=sys.argv[2]; TOT=54.6
bp=lambda x,a,b,o=2:sosfilt(butter(o,[a,b],'band',fs=S,output='sos'),x,axis=0)
lp=lambda x,a,o=2:sosfilt(butter(o,a,'low',fs=S,output='sos'),x,axis=0)
hp=lambda x,a,o=2:sosfilt(butter(o,a,'high',fs=S,output='sos'),x,axis=0)
PC=dict(zip(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],range(12))); K={}
for f in glob.glob(V+'Chordophones/Zithers/Upright Piano, Knight/Sustains/*vl1*'):
    n,o=re.search(r'_([A-G]#?)(-?\d)\.wav',f).groups(); K[12*(int(o)+2)+PC[n]]=f
def tono(x,k):
    if abs(k-1)<1e-4: return x
    i=np.arange(0,len(x)-1,k); j=i.astype(int); f=(i-j)[:,None]; return x[j]*(1-f)+x[j+1]*f
C={}
def nota(m,v=.5,d=9.):
    if m not in C: b=min(K,key=lambda q:abs(q-m)); x,_=sf.read(K[b]); C[m]=tono(x,2**((m-b)/12))/.09
    x=C[m][:int(d*S)].copy(); x=lp(x,900+v*5200,1)*v; n=min(len(x),int(.9*S)); x[-n:]*=np.linspace(1,0,n)[:,None]**2; return x
M=np.zeros((int(TOT*S)+S,2)); F=M.copy(); A=M.copy(); VO=M.copy()
def pon(P,t,x,v=1,p=0):
    if x.ndim==1: x=np.c_[x*np.sqrt((1-p)/2),x*np.sqrt((1+p)/2)]*1.41
    i=max(0,int(t*S)); n=min(len(x),len(P)-i); P[i:i+n]+=x[:n]*v
def toca(t,L,v,paso=0): [pon(M,t+i*paso+r.uniform(-.008,.008),nota(m,v*r.uniform(.88,1.06))) for i,m in enumerate(L)]
# --- piano. Poco, con aire. Re menor de noche; Fa mayor cuando dice quién es.
for t,L,v in [(.35,[50],.34),(1.15,[57],.26),(1.95,[62],.28),(2.75,[65],.32),(3.55,[64],.28),(4.35,[57,62],.30),(5.15,[46,53],.36),(5.75,[58,62],.4),
 (7.0,[46],.34),(7.6,[65],.24),(8.1,[62],.22),(8.6,[53,69],.3),(9.2,[65],.22),(9.8,[60],.22),(10.3,[48,55],.34),(10.9,[64],.26),(11.4,[67],.28),(11.9,[60],.24),(12.4,[50,57],.36),(12.9,[65],.3),(13.3,[69],.32),(13.75,[46,53,58],.42),(14.3,[62,65],.4),
 (14.9,[38,50],.6),(17.25,[62,65],.28),(18.3,[69],.26),(19.3,[50,65],.24),(20.3,[64],.2),(21.3,[62],.16),(22.5,[57],.12),(24.35,[46,58],.24),(25.3,[62],.2),(27.1,[45,57],.22),(27.9,[60],.17)]: toca(t,L,v)
toca(34.15,[41,48,53,57,60,65],.36,.17); toca(35.75,[69],.34); toca(36.5,[67],.28)
toca(37.25,[40,55,60],.36,.05); toca(38.05,[67],.3); toca(38.65,[50,57,62],.38,.05); toca(39.2,[65,69],.36); toca(39.75,[29,41,53,57,60,65],.62,.012)
toca(41.85,[46,53,58],.32,.06); toca(42.7,[62,65],.28); toca(43.55,[60,72,76],.36,.03); toca(43.6,[48,55],.32); toca(44.7,[74],.26); toca(45.35,[72],.24)
toca(45.8,[50,57,62],.34,.06); toca(46.5,[65],.3); toca(47.2,[46,53,58],.38,.05); toca(47.75,[69],.38); toca(48.4,[67],.32); toca(48.95,[48,55,60],.4,.04); toca(49.45,[64,67],.4)
toca(50.0,[29,41,48,53,57,60,65],.66,.014); toca(51.1,[69],.36); toca(51.9,[72],.34); toca(52.7,[77],.3)
# --- ciudad de noche
n=int(TOT*S)+S; amb=np.cumsum(r.normal(size=(n,2)),0); amb=hp(amb,45); amb=lp(amb,420); amb/=np.abs(amb).max(); aire=bp(r.normal(size=(n,2)),500,2600)*.012
T=np.arange(n)/S; env=np.interp(T,[0,.6,5.8,6.4,16.8,17.4,23,24.2,28.7,29.6,32,33,37,41.6,42,45.5,46,50,51],[0,1,1,.25,.25,1,.8,.15,.15,.5,.25,.12,.15,.15,.8,.7,.1,.1,0]); ola=.8+.2*np.sin(T*.5)
A+=(amb*.16+aire*.5)*(env*ola)[:,None]
# --- chisporroteo: soplo fino más estallidos
def chis(d,dens):
    n=int(d*S); y=bp(r.normal(size=(n,2)),3800,13000)*.22; y*=(.7+.3*np.interp(np.arange(n),np.arange(0,n+900,900),r.uniform(0,1,len(np.arange(0,n+900,900)))))[:,None]
    for i in r.integers(0,n-2400,int(d*dens)):
        l=int(r.uniform(60,900)); e=np.exp(-np.arange(l)/(l*.22)); w=bp(r.normal(size=l+64),r.uniform(1200,4200),r.uniform(6000,14000),1)[64:]*e; p=r.uniform(.15,.85); a=r.pareto(2.6)*.35+.08; y[i:i+l,0]+=w*a*(1-p); y[i:i+l,1]+=w*a*p
    return y
c=chis(11.2,95); e=np.interp(np.arange(len(c))/S,[0,.05,.5,1.1,2.0,2.4,3.0,3.7,4.2,8.3,8.7,8.9,9.6,11.2],[0,.5,.95,1,.62,1,.65,1,.45,.42,.6,1.5,.7,0]); pon(F,6.2,c*e[:,None],.52)
pon(F,24.2,chis(4.6,30)*np.interp(np.arange(int(4.6*S))/S,[0,.4,4,4.6],[0,1,.8,0])[:,None],.13); pon(F,37.0,chis(2.8,40),.15)
# --- encendido
for t in(4.55,4.82): pon(F,t,hp(r.normal(size=700)*np.exp(-np.arange(700)/90),2200),.16,.1)
w=lp(r.normal(size=int(1.5*S)),700)*np.interp(np.arange(int(1.5*S))/S,[0,.05,.3,1.5],[0,1,.5,.35]); pon(F,5.0,w,1.0)
# --- cosas que caen
bombo=lambda v,k=1.:tono(sf.read(V+f'Membranophones/Struck Membranophones/Bass Drum 1/BDrumNew_hit_v{v}_rr1_Sum.wav')[0].reshape(-1,1)[:, :1],k)[:,0]
B=bombo(3); B/=abs(B).max(); B7=bombo(7); B7/=abs(B7).max()
def cae(t,v,p=0): l=int(.16*S); z=lp(r.normal(size=l),1500)*np.exp(-np.arange(l)/(.03*S)); pon(F,t,z,v*1.1,p); pon(F,t,B[:int(.35*S)]*np.exp(-np.arange(min(len(B),int(.35*S)))/(.09*S)),v*.7,p)
for i in range(11): cae(6.71+i*.058+(i>9)*.12,.12+.12*(i%3==0),r.uniform(-.5,.5))
for T0 in(8.32,9.22):
    l=int(.34*S); pon(F,T0-.08,bp(r.normal(size=l),300,1800)*np.sin(np.pi*np.arange(l)/l)**2,.22)
    for i in range(9): cae(T0+.62+r.uniform(0,.2),.13,r.uniform(-.6,.6))
for t,v in((10.42,.4),(10.92,.26),(11.3,.22),(11.62,.2),(11.94,.16),(12.3,.2),(12.66,.16),(13.12,.4)): cae(t,v)
y,_=sf.read(V+'Idiophones/Struck Idiophones/Anvil/Anvil_Hit1_v3_rr1_Mid.wav'); y=y.reshape(len(y),-1).mean(1); y/=abs(y).max(); hierro=lp(tono(y[:,None],.33)[:,0],2600)
def prensa(t,v): 
    l=int(.2*S); pon(F,t-.2,bp(r.normal(size=l),200,1600)*np.linspace(0,1,l)**2,.35*v); q=hierro[:int(1.6*S)].copy(); q*=np.exp(-np.arange(len(q))/(.32*S)); pon(F,t,q,.5*v); pon(F,t,B7[:int(1.4*S)],1.0*v); l=int(1.5*S); pon(F,t+.02,hp(r.normal(size=(l,2)),2600)*(np.exp(-np.arange(l)/(.38*S)))[:,None],.12*v)
prensa(14.9,1); prensa(39.75,.95)
# --- luces que se apagan, y la que se prende
for i in range(26): t=19.5+2.7*(i/26)**.8; z=np.exp(-np.arange(500)/60)*np.sin(np.arange(500)*2*np.pi*r.uniform(900,1700)/S); pon(F,t,z,.035,r.uniform(-.8,.8))
pon(F,43.53,hp(r.normal(size=900)*np.exp(-np.arange(900)/110),1500),.22); l=int(2.*S); pon(F,43.55,np.sin(2*np.pi*120*np.arange(l)/S)*np.exp(-np.arange(l)/(.6*S)),.05)
l=int(.5*S); pon(F,49.62,bp(r.normal(size=(l,2)),250,2200)*(np.sin(np.pi*np.arange(l)/l)**2)[:,None],.3)
# --- voz, cerca del micrófono
TV={a:float(b) for a,b in re.findall(r"\['(\d\d)',([\d.]+),",open('tiempos.js').read())}
for k,t in TV.items():
    x,sr=sf.read(f'{VOZ}/{k}.wav'); x=hp(x,75); x=x+.45*lp(x,210)-.18*hp(x,6500); x/=np.sqrt((x[abs(x)>.02]**2).mean()); g=np.sqrt(lp(x**2,14,1).clip(1e-6)); x*=np.minimum(1,(g/1.05)**-.45); pon(VO,t,x,.16*(.86 if k=='10' else 1))
def sala(x,d,seg,br):
    l=int(seg*S); h=r.normal(size=(l,2))*np.exp(-np.arange(l)/(seg*.16*S))[:,None]; h=lp(hp(h,180),br); h/=np.sqrt((h**2).sum(0)); return np.stack([fftconvolve(x[:,i],h[:,i])[:len(x)] for i in(0,1)],1)*d
bajo=1-.45*np.clip(lp(np.abs(VO).max(1),3,1)*9,0,1)
M=M+sala(M,.30,2.8,4200); VO=VO+sala(VO,.045,.6,5000); F=F+sala(F,.07,.9,6000)
X=M*.25*bajo[:,None]+F*.42*(1-.35*(1-bajo)/.45)[:,None]+A*.55+VO
X=X[:int(TOT*S)]; z=int(1.3*S); X[-z:]*=np.linspace(1,0,z)[:,None]**1.4; X=np.tanh(X*1.15)/1.15; X/=np.abs(X).max()/.9; sf.write(OUT,X,S)
rm=lambda P,a,b:round(float(20*np.log10(np.sqrt((P[int(a*S):int(b*S)]**2).mean())+1e-9)),1)
print('voz',rm(VO,1,7),'piano',rm(M*.155,1,7),'plancha',rm(F*.3,7,10),'golpe',rm(F*.3,14.9,15.2),'mama',rm(X,33.2,34),'acorde',rm(X,34.2,36))
