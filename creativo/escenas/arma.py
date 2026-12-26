import sys,os,cv2,numpy as np
from sirve import PL,F
from PIL import Image
#        ancho del plato / ancho bandeja, centro x, apoyo y (desde abajo de la bandeja, en anchos)
Q=dict(sand=(.77,.49,.085),burger=(.50,.50,.085),perro=(.73,.50,.085),combo=(.46,.49,.075))
def arma(id,W):
    p=PL[id]; t=p['t']; H=int(W*.92)
    m=cv2.imread(F+p['f']+'.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/255; ys,xs=np.where(m[...,3]>.08); m=m[ys.min():ys.max()+1,xs.min():xs.max()+1]; m[...,:3]*=m[...,3:]
    out=np.zeros((H,W,4),np.float32)
    def pon(im,w,cx,by):
        w=int(w); h=int(im.shape[0]*w/im.shape[1]); im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA if w<im.shape[1] else cv2.INTER_CUBIC); x=int(cx-w/2); y=int(by-h); L=np.zeros((H,W,4),np.float32); X0,X1,Y0,Y1=max(0,x),min(W,x+w),max(0,y),min(H,y+h); L[Y0:Y1,X0:X1]=im[Y0-y:Y1-y,X0-x:X1-x]; return L
    if t=='bandeja': return pon(m,W*.985,W*.5,H*.985)
    b=cv2.imread(f'ch_{t}.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/255; ys,xs=np.where(b[...,3]>.08); b=b[ys.min():ys.max()+1,xs.min():xs.max()+1]; b[...,:3]*=b[...,3:]
    B=pon(b,W*.985,W*.5,H*.985); w,cx,up=Q[t]; w=p.get('q',w); P=pon(m,W*w,W*cx,H*.985-W*up); a=P[...,3]
    s=lambda dx,dy,g,k:1-k*cv2.GaussianBlur(cv2.warpAffine(a,np.float32([[1,0,dx*W],[0,1,dy*W]]),(W,H)),(0,0),g*W)
    sh=s(.003,.008,.004,.60)*s(.012,.016,.018,.42)
    yy=(np.linspace(0,H,H)[:,None]-(H*.985-W*up-W*.16))/(W*.10); sh=1-(1-sh)*np.clip(yy,0,1); B[...,:3]*=sh[...,None]
    return P+B*(1-P[...,3:])
if __name__=='__main__':
    W=int(sys.argv[1]); D=sys.argv[2]; os.makedirs(D,exist_ok=True)
    for i in (sys.argv[3].split(',') if len(sys.argv)>3 else PL):
        o=np.clip(arma(i,W*2 if W<700 else W),0,1); 
        if W<700: o=cv2.resize(o,(W,int(o.shape[0]*W/o.shape[1])),interpolation=cv2.INTER_AREA)
        a=o[...,3:]; c=np.where(a>1e-3,o[...,:3]/np.maximum(a,1e-3),0); x=(np.dstack([c,a]).clip(0,1)*255+.5).astype(np.uint8); Image.fromarray(cv2.cvtColor(x,cv2.COLOR_BGRA2RGBA)).save(f'{D}/{i}.png')
