import sys,json; from son import *
from playwright.sync_api import sync_playwright
ks=sys.argv[1:]
with sync_playwright() as p:
    br=p.chromium.launch(); g=br.new_page()
    for k in ks:
        g.goto(f'http://localhost:8099/taller.html?c={k}'); g.wait_for_function('window.listo&&window.GUIA'); G,D=g.evaluate('[GUIA,DUR]')
        P=Pista(D); n=int((G['fin']-G['ti'])/B); off=G['ti']; import zlib; r0=zlib.crc32(k.encode())%4
        # cortina: los dos panes se cierran
        P.pon(.1,aire(.42),.5); P.pon(.52,plancha(1.0),1.0); [P.pon(.52+.02*i,cuerda(M(a),2.2),.22,-.4+.2*i) for i,a in enumerate((48,60,64,67,72))]; P.pon(G['ti']-.4,aire(.4),.35)
        # fondo tranquilo: bajo, cuerda y a ratos marimba
        Q=Pista(D); musica(Q,0,n,.3,bat=0,mel=0)
        for b in range(n):
            if b%4 in(0,2): Q.pon(b*B,bombo(),.2)
            for h in(1,3): Q.pon(b*B+h*B/4*1.0,maraca(),.05,.3)
            if (b//16)%2==r0%2:
                for h in(0,1):
                    m=MEL[(b//4)%4][(b%4)*2+h]
                    if m: Q.pon(b*B+h*B/2,marimba(M(m)),.055,.25)
        i0=int(off*S); L=min(len(P.x)-i0,len(Q.x)); P.x[i0:i0+L]+=Q.x[:L]*.8
        f=int(G['fin']*S); P.x[f-S//2:f]*=np.linspace(1,.15,S//2)[:,None]; P.x[f:]*=.15
        for i,(t0,(d,tc)) in enumerate(zip(G['t0'],G['pasos'])):
            if i: P.pon(t0,aire(.2),.10)
            if not k.startswith('00'): P.pon(t0+.6,marimba(M(84),.4),.07,.2)
            if tc: T=t0+d-.62; P.pon(T,pop(430),.55,.25); P.pon(T,maraca(),.25,.25)
        for T,q in G.get('extra',[]): P.pon(T,{'pop':pop(480),'plancha':plancha(.6)*.9,'camp':camp(988)*.25}[q],.6)
        e=G['fin']; P.pon(e,aire(.4),.4); P.pon(e+.42,plancha(1.0),.9); [P.pon(e+.44+.02*i,cuerda(M(a),2),.25,-.4+.16*i) for i,a in enumerate((48,55,60,64,67,72))]
        P.guarda(k+'.wav',D,.7); print(k,round(D,1))
    br.close()
