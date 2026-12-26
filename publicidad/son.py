import numpy as np, wave
S=48000; r=np.random.default_rng(3)
def nuevo(d): return np.zeros(int(d*S))
def pon(x,t,s,v=1):
    i=int(t*S); n=min(len(s),len(x)-i)
    if n>0: x[i:i+n]+=s[:n]*v
def t(d): return np.arange(int(d*S))/S
def mad(f,d=.5): k=t(d); return (np.sin(2*np.pi*f*k)+.35*np.sin(2*np.pi*f*4*k)*np.exp(-k*30))*np.exp(-k*8)
def bombo(): k=t(.28); return np.sin(2*np.pi*(48*k+9*(1-np.exp(-k*28))))*np.exp(-k*13)
def paso(x,a,b):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/S); F[(f<a)|(f>b)]=0; return np.fft.irfft(F,len(x))
def sh(): k=t(.07); return paso(r.normal(size=len(k)),6000,14000)*np.exp(-k*60)
def pop(f=520): k=t(.12); return np.sin(2*np.pi*(f*k+260*k*k*4))*np.exp(-k*34)
def aire(d=.5): k=t(d); return paso(r.normal(size=len(k)),500,3800)*np.sin(np.pi*k/d)**2
def golpe(): k=t(.5); return np.sin(2*np.pi*(42*k+6*(1-np.exp(-k*20))))*np.exp(-k*8)+.4*paso(r.normal(size=len(k)),100,1500)*np.exp(-k*26)
def chis(d): k=t(d); n=paso(r.normal(size=len(k)),3500,12000); g=np.clip(np.interp(k,np.arange(0,d+.03,.03),r.uniform(.3,1,len(np.arange(0,d+.03,.03)))),0,1); return n*g*np.exp(-k*1.7)
def camp(f): k=t(1.4); return sum(np.sin(2*np.pi*f*m*k)*a for m,a in((1,1),(2.76,.4),(5.4,.15)))*np.exp(-k*4)
def base(d,v,fin):
    x=nuevo(d); q=60/104; esc=[261.6,329.6,392,440,523.3,440,392,329.6]; baj=[130.8,130.8,110,98]; i=0
    while i*q/2<d-fin:
        T=i*q/2
        if i%4==0: pon(x,T,bombo(),.55)
        if i%2: pon(x,T,sh(),.16)
        if i%8 in(0,3,5,6): pon(x,T,mad(esc[(i*3)%8]),.16)
        if i%8==0: pon(x,T,mad(baj[(i//8)%4],.9),.3)
        i+=1
    return x*v
def guarda(x,n):
    x=np.tanh(x*1.1); f=np.ones(len(x)); m=int(.6*S); f[-m:]=np.linspace(1,0,m); x=x*f; x=x/np.abs(x).max()*.8
    w=wave.open(n,'wb'); w.setparams((1,2,S,0,'NONE','')); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
D=21; x=base(D,.8,1.2)
pon(x,.68,golpe(),.7)
for a in(2.6,5.3,14,18.4): pon(x,a-.05,aire(),.5)
for n in range(9): pon(x,6+n*.2+.27,pop(380+n*42),.5)
pon(x,8.95,pop(700),.6); pon(x,9.0,aire(.4),.5); pon(x,11.38,golpe(),1.3); pon(x,11.5,chis(2.2),.55); pon(x,15.5,pop(600),.5); pon(x,16.9,camp(1046),.3); pon(x,17.05,camp(1318),.3); pon(x,18.75,camp(784),.25)
guarda(x,'cliente.wav')
D=2.4+8*4.2+3; x=base(D,.45,1.2)
for i in range(9): pon(x,2.4+i*4.2-.05,aire(),.35)
for i in range(1,8): pon(x,2.4+i*4.2+3.2,pop(620),.5)
a=2.4+4*4.2+.4; pon(x,a,camp(880),.35); pon(x,a+.18,camp(1174),.35)
guarda(x,'equipo.wav')
