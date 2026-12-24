import cv2,numpy as np,json
P=cv2.imread('f/ap3.jpg'); m=P[940:1300,220:2540].copy(); H,W=m.shape[:2] # orig = +220,+940
# migas fuera
k=np.zeros((H,W),np.uint8)
for x,y,w,h in ((250,100,60,40),(560,110,60,38),(1740,115,60,34),(1690,135,24,20),(1840,130,24,22),(660,130,60,20)): cv2.rectangle(k,(x,y),(x+w,y+h),255,-1)
m=cv2.inpaint(m,k,5,cv2.INPAINT_TELEA)
f=m.astype(np.float32); top=30; lim=162 # filas de la cara de arriba
base=f.copy()
cara=f[186:306]; tex=cara-cv2.GaussianBlur(cara,(0,0),18); tex=np.vstack([tex,tex[::-1]]); tex=cv2.resize(tex,(W,150),interpolation=cv2.INTER_AREA).mean(2,keepdims=True)
izq=cv2.GaussianBlur(f[:,235:300],(0,0),3).mean(1); der=cv2.GaussianBlur(f[:,2020:2080],(0,0),3).mean(1); xs=np.linspace(0,1,W)[:,None]
w=np.zeros(W,np.float32); w[285:2000]=1; w=cv2.GaussianBlur(w[None],(0,0),24)[0][:,None]
for y in range(top-2,162):
    yy=min(max(y,46),150); ref=izq[yy]*(1-xs)+der[yy]*xs; g=ref.mean(1,keepdims=True); ref=g*np.array([.86,.95,1.06])
    lum=.92+.5*np.exp(-((np.arange(W)-1160)/620.)**2)[:,None]*np.clip((y-40)/110,0,1)
    n=ref*lum+tex[min(y,149)]*.75; b=np.clip((162-y)/12,0,1); f[y]=base[y]*(1-w*b)+n*(w*b)
bg=P[:300].mean((0,1)); 
for y in range(0,top+4): # encima de la placa: fondo
    s=np.clip((top+2-y)/5,0,1); w=np.zeros(W); w[150:2110]=1; w=cv2.GaussianBlur(w[None].astype(np.float32),(0,0),8)[0][:,None]; f[y]=f[y]*(1-w*s)+bg*(w*s)
f+=np.random.default_rng(1).normal(0,1.6,(H,W,1))
o=f.clip(0,255).astype(np.uint8); cv2.imwrite('/tmp/mira/losa.jpg',o)
# recorte con transparencia
d=np.abs(o.astype(int)-bg).max(2); k=(d>12).astype(np.uint8); k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((45,45),np.uint8)); c,l,s,_=cv2.connectedComponentsWithStats(k); k=(l==1+np.argmax(s[1:,4])).astype(np.uint8)*255; k=cv2.GaussianBlur(cv2.erode(k,np.ones((5,5),np.uint8)),(0,0),1.8)
r=np.dstack([o,k]); y,x=np.where(k>4); x0,x1,y0,y1=x.min(),x.max()+1,y.min(),y.max()+1; cv2.imwrite('f/losa.png',r[y0:y1,x0:x1]); J=json.load(open('piezas.json')); J['losa']=[int(220+x0),int(940+y0),int(x1-x0),int(y1-y0)]; json.dump(J,open('piezas.json','w')); print(J['losa'])
v=np.full((H,W,3),(40,30,60),np.uint8); a=k[...,None]/255; cv2.imwrite('/tmp/mira/losa.jpg',np.vstack([o,(o*a+v*(1-a)).astype(np.uint8)]))
