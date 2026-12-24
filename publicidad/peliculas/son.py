import numpy as np, wave, sys
from scipy.signal import lfilter, butter, sosfilt
S=48000; r=np.random.default_rng(5); BPM=110; B=60/BPM
def t(d): return np.arange(int(d*S))/S
def bp(x,a,b): return sosfilt(butter(2,[a,b],'band',fs=S,output='sos'),x)
def lp(x,a): return sosfilt(butter(2,a,'low',fs=S,output='sos'),x)
def cuerda(f,d=1.1,br=.5):  # cuerda pulsada: calor de guitarra, sin muestras de nadie
    n=int(S/f); x=np.zeros(int(d*S)); x[:n]=lp(r.uniform(-1,1,n),2500+5000*br); a=np.zeros(n+2); a[0]=1; a[n]=-.4985; a[n+1]=-.4985; y=lfilter([1],a,x); k=t(d); return y[:len(k)]*np.exp(-k*1.6)
def marimba(f,d=.7): k=t(d); return (np.sin(2*np.pi*f*k)+.3*np.sin(2*np.pi*f*3.93*k)*np.exp(-k*22)+.12*np.sin(2*np.pi*f*9.5*k)*np.exp(-k*60))*np.exp(-k*6.5)
def bajo(f,d): k=t(d); y=sum(np.sin(2*np.pi*f*m*k)/m for m in(1,2,3,4)); return lp(y,420)*np.minimum(1,k*90)*np.exp(-k*2.6)*np.minimum(1,(d-k)*40)
def bombo(): k=t(.34); return np.sin(2*np.pi*(46*k+10*(1-np.exp(-k*30))))*np.exp(-k*10)
def palma(): k=t(.2); y=bp(r.normal(size=len(k)),900,3800); e=sum(np.where(k>=o,np.exp(-(k-o)*(150 if o<.02 else 26)),0) for o in(0,.009,.021)); return y*e
def maraca(v=1): k=t(.06); return bp(r.normal(size=len(k)),5200,13000)*np.exp(-k*70)*np.minimum(1,k*400)*v
def pop(f=520): k=t(.12); return np.sin(2*np.pi*(f*k+1040*k*k))*np.exp(-k*32)
def aire(d=.45): k=t(d); return bp(r.normal(size=len(k)),400,3600)*np.sin(np.pi*k/d)**2
def plancha(d=.9): k=t(d); y=np.sin(2*np.pi*(38*k+9*(1-np.exp(-k*22))))*np.exp(-k*5.5); m=sum(np.sin(2*np.pi*f*k)*a for f,a in((311,.3),(523,.2),(842,.14),(1310,.08)))*np.exp(-k*9); return 1.2*y+.5*m+.5*bp(r.normal(size=len(k)),120,2400)*np.exp(-k*28)
def chis(d): k=t(d); p=np.arange(0,d+.03,.02); g=np.interp(k,p,r.uniform(.25,1,len(p))**2); return bp(r.normal(size=len(k)),3200,12000)*g*np.minimum(1,k*20)*np.exp(-k*.9)
def camp(f): k=t(1.8); return sum(np.sin(2*np.pi*f*m*k)*a for m,a in((1,1),(2.76,.35),(5.4,.12)))*np.exp(-k*3.2)
class Pista:
    def __init__(s,d): s.x=np.zeros((int(d*S)+S,2))
    def pon(s,at,y,v=1,p=0):
        i=int(at*S)
        if i<0: y=y[-i:]; i=0
        n=min(len(y),len(s.x)-i)
        if n>0: s.x[i:i+n,0]+=y[:n]*v*np.sqrt((1-p)/2)*1.41; s.x[i:i+n,1]+=y[:n]*v*np.sqrt((1+p)/2)*1.41
    def guarda(s,n,d,pico=.86):
        x=s.x[:int(d*S)]; f=np.ones(len(x)); m=int(.5*S); f[-m:]=np.linspace(1,0,m)**1.5; e=np.zeros_like(x); # sala chica
        for ms,g in((23,.16),(41,.12),(67,.08),(97,.05)): k=int(ms*S/1000); e[k:]+=x[:-k][:,::-1]*g
        x=np.tanh((x+e)*1.25)*f[:,None]; x=x/np.abs(x).max()*pico
        w=wave.open(n,'wb'); w.setparams((2,2,S,0,'NONE','')); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
M=lambda n:440*2**((n-69)/12)
# Do mayor: Do, La menor, Fa, Sol
AC=[(48,[60,64,67,72]),(45,[57,60,64,69]),(41,[57,60,65,69]),(43,[59,62,67,71])]
MEL=[[79,None,76,79,None,81,79,76],[76,None,72,76,None,74,72,69],[77,None,74,77,None,79,77,72],[74,None,79,78,None,79,83,79]]
def musica(P,b0,b1,nivel=1.0,bat=1,mel=1,cuer=1,baj=1):
    for b in range(b0,b1):
        T=b*B; c=(b//4)%4; root,ac=AC[c]; q=b%4
        if bat:
            if q in(0,2): P.pon(T,bombo(),.85*nivel)
            if q==3: P.pon(T+B/2,bombo(),.5*nivel)
            if q in(1,3): P.pon(T,palma(),.55*nivel,.1)
            for h in range(4): P.pon(T+h*B/4,maraca(),(.34 if h==2 else .16)*nivel,.35)
        if baj:
            for o,n,d in(((0,root,.7*B),(1.5,root+12,.4*B)) if q==0 else ((0,root+7,.6*B),) if q==2 else ((.5,root+(9 if c else 7),.45*B),) if q==3 else ()): P.pon(T+o*B,bajo(M(n-12 if n>47 else n),d),.5*nivel)
        if cuer:
            for o in((.5,) if q%2==0 else (0,.5)):
                for i,n in enumerate(ac): P.pon(T+o*B+i*.011,cuerda(M(n),.5),.13*nivel,-.4+.12*i)
        if mel:
            for h in(0,1):
                n=MEL[c][(q*2+h)]
                if n: P.pon(T+h*B/2,marimba(M(n)),.2*nivel,.3)
if __name__=='__main__':
    E=[n*B for n in(0,12,20,30,56,84,98,120,140)]; D=E[8]+1.2; P=Pista(D)
    # 1. noche en el parque: solo marimba y bombillos que prenden
    for b in range(1,12):
        c=(b//4)%4
        for h in(0,1):
            n=MEL[c][(b%4)*2+h]
            if n: P.pon(b*B+h*B/2,marimba(M(n-12),1.0),.24,.2)
        if b%4==0: P.pon(b*B,bajo(M(AC[c][0]),1.8),.32)
    P.pon(0,aire(1.1),.35); P.pon(1.1,pop(300),.4)
    for i in range(9): P.pon(1.1+i*.2,pop(520+i*60),.2,-.8+i*.2)
    for i in range(70): P.pon(r.uniform(0,6.2),maraca(),.02,r.uniform(-1,1))
    # 2. la plancha
    h=E[1]+5*B; musica(P,12,17,.7,mel=0); P.pon(E[1],chis(5*B),.10); P.pon(h-.5,aire(.5),.5); P.pon(h,plancha(1.2),1.5); P.pon(h+.03,chis(4.5),.5)
    musica(P,20,30,.95); musica(P,30,56,1); musica(P,56,84,1); musica(P,84,98,1); musica(P,98,120,.95)
    # golpes de imagen
    for a in(E[2],E[3],E[4],E[5],E[6],E[7]): P.pon(a-.3,aire(.36),.5); P.pon(a,plancha(.5),.55)
    for i in range(8): P.pon(E[3]+1.5+i*B/2+.12,pop(360+i*50),.32,-.4+.1*i)
    P.pon(E[3]+6*B,plancha(),1.0)
    for i in range(5): P.pon(E[3]+(20+i)*B,plancha(.35),.45)
    P.pon(E[4]+.85,pop(240),.7); P.pon(E[4]+.85,camp(1046),.12)
    for i in range(4): P.pon(E[4]+5.2*B+i*B*.55+.2,pop(420+i*80),.4)
    P.pon(E[4]+10*B,plancha(.5),.4)
    for i in(1,3): P.pon(E[4]+(22.6+i)*B,plancha(.5),.7)
    for i in range(5): P.pon(E[5]+i*1.5*B,plancha(.4),.5)
    P.pon(E[5]+7.5*B+1.42,plancha(.7),.9)
    for i in range(4): P.pon(E[6]+i*5.5*B+5.5*B*.31,pop(620),.35); P.pon(E[6]+i*5.5*B+5.5*B*.81,pop(700),.35)
    P.pon(E[6]+16.5*B+2.75*B,camp(880),.22); P.pon(E[6]+16.5*B+2.75*B+.16,camp(1174),.22)
    # 8. respira y cierra
    musica(P,120,132,.6,bat=0); P.pon(E[7]+5.4*B,aire(.6),.45); P.pon(E[7]+7*B,plancha(.4),.35); P.pon(E[7]+12*B,aire(.62),.5); f=E[7]+12*B+.62; P.pon(f,plancha(1.3),1.5); P.pon(f,chis(1.6),.3)
    for i,n in enumerate((48,55,60,64,67,72,76)): P.pon(f+.02*i,cuerda(M(n),2.8),.4,-.5+.16*i)
    for i,n in enumerate((79,84,88)): P.pon(f+.5+i*.12,marimba(M(n),1.4),.3)
    P.guarda('marca.wav',D)
