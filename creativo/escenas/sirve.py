# Sirve cada foto original sobre su mesa: sombra de contacto, un poco de la luz del cuarto y nada más
import sys,json,os
import numpy as np, cv2
F='/home/claude/prenzao-marca/fotos-productos/'
S=lambda f,**k:dict(f='prenzados/prenzao-'+f,t='sand',**k)
PL={'prenzado-pollo-champinon':S('pollo-champinon'),'prenzado-mexicano':S('mexicano'),'prenzado-pollo-teriyaki':S('pollo-teriyaki'),'prenzado-pollo-tocineta':S('pollo-tocineta'),'prenzado-colombiano':S('colombiano'),'prenzado-de-la-casa':S('de-la-casa'),'prenzado-mixto':S('mixto'),'prenzado-pollo':S('pollo'),'prenzado-super-dely':S('super-dely'),'prenzado-pernil-ahumado':S('pernil-ahumado'),'prenzado-tropical':S('tropical'),'prenzado-desmechado':S('desmechado'),'prenzado-ligero':S('ligero'),'prenzado-seitan':S('seitan'),
 **{'hamburguesa-'+a:dict(f='hamburguesas/hamburguesa-'+b,t='burger') for a,b in(('criolla','criolla'),('especial','artesanal-especial'),('sencilla','artesanal-sencilla'),('de-la-casa','artesanal-de-la-casa'))},
 **{'hotdog-'+a:dict(f='hotdogs/hotdog-'+a,t='perro') for a in('sencillo','especial','hawaiano')},
 'salchipapa-chiripapa-costeno':dict(f='salchipapas/salchipapa-chiripapa-costeno',t='bandeja'),'salchipapa-de-la-casa':dict(f='salchipapas/salchipapa-de-la-casa',t='bandeja'),'salchipapa-sencillo':dict(f='salchipapas/salchipapa-sencillo',t='bandeja'),'patacon-mixto':dict(f='patacones/patacon-mixto',t='bandeja'),'patacon-sencillo':dict(f='patacones/patacon-sencillo',t='bandeja'),'mazorcada':dict(f='mazorcada/mazorcada',t='bandeja'),'combo-papas-y-gaseosa':dict(f='combos-y-adicionales/combo-papas-y-gaseosa',t='combo')}
# por tipo: ancho del plato en el cuadro, centro x, línea de apoyo
T=json.load(open('cuadro.json'))
def sirve(id,N,mesas='m_%s.png'):
    p=PL[id]; w,cx,by=T[p['t']]; w=p.get('w',w); by=p.get('by',by)
    bg=cv2.imread(mesas%p['t']); bg=cv2.resize(bg,(N,N),interpolation=cv2.INTER_CUBIC if bg.shape[0]<N else cv2.INTER_AREA).astype(np.float32)/255
    m=cv2.imread(F+p['f']+'.png',cv2.IMREAD_UNCHANGED); a=m[...,3]; ys,xs=np.where(a>20); m=m[ys.min():ys.max()+1,xs.min():xs.max()+1]
    W=int(N*w); H=int(m.shape[0]*W/m.shape[1]); m=m.astype(np.float32); m[...,:3]*=m[...,3:]/255; m=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA)
    lay=np.zeros((N,N,4),np.float32); x0=int(N*cx-W/2); y0=int(N*by-H); X0,X1,Y0,Y1=max(0,x0),min(N,x0+W),max(0,y0),min(N,y0+H); lay[Y0:Y1,X0:X1]=m[Y0-y0:Y1-y0,X0-x0:X1-x0]
    al=lay[...,3:]/255; col=lay[...,:3]/255
    # sombra de contacto: el borde de abajo de la silueta, corrida y difuminada
    def som(dx,dy,s,k): M_=np.float32([[1,0,dx*N],[0,1,dy*N]]); z=cv2.warpAffine(al[...,0],M_,(N,N)); return 1-k*cv2.GaussianBlur(z,(0,0),s*N)
    if p['t'] in('sand','burger','combo','perro'): sh=som(.004,.010,.006,.62)*som(.012,.018,.022,.38)
    else: sh=som(.002,.008,.005,.60)*som(.008,.016,.02,.30)
    # solo cae sobre la mesa, no sube por detrás del plato
    yy=np.linspace(0,1,N)[:,None]; cae=np.clip((yy-(by-H/N*.62))/(H/N*.25),0,1); sh=1-(1-sh)*cae
    bg*=np.stack([sh**1.12,sh**1.05,sh],-1)
    bg*=np.array([.93,1.0,1.045],np.float32); esp=np.array([0x13,0x1b,0x24],np.float32)/255; k=np.clip(1-yy/.40,0,1)[...,None]; k=k*k*(3-2*k); bg=np.maximum(bg,esp*.55); bg=bg*(1-k)+esp*k
    # la luz cálida del cuarto sobre la comida: apenas
    sa=np.where(al>1e-3,col/np.maximum(al,1e-3),0); sa=np.clip(sa,0,1); g=sa*np.array([.90,.965,1.02],np.float32); g=np.clip(g,0,1); g=g+(g-g*g)*.10*(g-.35)*2.2; l=cv2.GaussianBlur(g,(0,0),N*.012); g=np.clip(g+(g-l)*.10,0,1)
    baja=1-.16*np.clip((yy-(by-H/N*.30))/(H/N*.30),0,1)[...,None]; g*=baja
    out=bg*(1-al)+g*al
    return np.clip(out,0,1)
if __name__=='__main__':
    N=int(sys.argv[1]); ids=sys.argv[2].split(',') if len(sys.argv)>2 else list(PL); os.makedirs('s',exist_ok=True)
    for i in ids: cv2.imwrite(f's/{i}.png',(sirve(i,N)*255+.5).astype(np.uint8)); print(i)
