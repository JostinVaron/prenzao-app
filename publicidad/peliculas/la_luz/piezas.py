import cv2,numpy as np,zipfile,glob
R='/home/claude/prenzao-marca/assets/motion-graphics/'; A=R+'de-la-casa-2k/01_Capas_Prealineadas_2K_2560x1440/'; B=R+'de-la-casa-atomico-2k/'
rd=lambda f:cv2.imread(f,cv2.IMREAD_UNCHANGED)
def rgba(m): return m if m.shape[2]==4 else cv2.cvtColor(m,cv2.COLOR_BGR2BGRA)
def pre(m): m=m.astype(np.float32); m[...,:3]*=m[...,3:]/255; return m
def des(m): a=np.maximum(m[...,3:],1e-3); m=m.copy(); m[...,:3]=np.clip(m[...,:3]*255/a,0,255); return m.clip(0,255).astype(np.uint8)
def lim(m,p=0):
    y,x=np.where(m[...,3]>4); return max(0,x.min()-p),max(0,y.min()-p),min(m.shape[1],x.max()+1+p),min(m.shape[0],y.max()+1+p)
def blur(m,s,p):
    m=cv2.copyMakeBorder(rgba(m),p,p,p,p,cv2.BORDER_CONSTANT); return des(cv2.GaussianBlur(pre(m),(0,0),s))
import json; J={}
# capas alineadas: se recortan y se recuerda dónde van
for f in sorted(glob.glob(A+'*.png')):
    k=f.split('/')[-1].split('_2560')[0][:3].strip('_'); m=rgba(rd(f)); x0,y0,x1,y1=lim(m); k=k.replace('_',''); cv2.imwrite(f'f/c{k}.png',m[y0:y1,x0:x1]); J['c'+k]=[int(x0),int(y0),int(x1-x0),int(y1-y0)]; print(k,f.split('/')[-1],J['c'+k])
# piezas sueltas, nítidas y fuera de foco
for f,k,w in [('02_Piezas_Individuales_Atomicas/Chorizo_Pieza_01_2K','cho1',520),('02_Piezas_Individuales_Atomicas/Chorizo_Pieza_02_2K','cho2',480),('02_Piezas_Individuales_Atomicas/Platano_Pieza_01_2K','pla1',560),('02_Piezas_Individuales_Atomicas/Platano_Pieza_02_2K','pla2',620),('02_Piezas_Individuales_Atomicas/Res_Porcion_Individual_01_2K','res1',900),('02_Piezas_Individuales_Atomicas/Tocineta_Tira_01_2K','toc1',900),('02_Piezas_Individuales_Atomicas/Tocineta_Tira_02_2K','toc2',900),('03_Queso_y_Salsa_Animables/Salsa_Ajo_Gota_Individual_01_2K','sal',260)]+[(f'04_Particulas_y_Atmosfera/Maiz_Grano_0{i}','m%d'%i,130) for i in range(1,6)]+[(f'04_Particulas_y_Atmosfera/Miga_Pan_Tostado_0{i}','g%d'%i,90) for i in range(1,6)]:
    m=rgba(rd(B+f+'.png')); x0,y0,x1,y1=lim(m); m=m[y0:y1,x0:x1]; s=w/m.shape[1]; m=des(cv2.resize(pre(m),None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC)); cv2.imwrite(f'f/{k}.png',m); b=blur(m,14,44); cv2.imwrite(f'f/{k}b.png',cv2.resize(b,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)); J[k]=[m.shape[1],m.shape[0]]
v=rd(B+'04_Particulas_y_Atmosfera/Vapor_Caliente_Screen_2K.jpg'); print('vapor',v.shape); cv2.imwrite('f/vapor.jpg',cv2.resize(v,(1080,int(1080*v.shape[0]/v.shape[1])),interpolation=cv2.INTER_AREA))
# fotos aprobadas
z=zipfile.ZipFile(glob.glob('/mnt/user-data/uploads/*.zip')[0]); L=[cv2.imdecode(np.frombuffer(z.read(n),np.uint8),1) for n in z.namelist() if n.endswith('.jpg')]
for i,m in enumerate(L): cv2.imwrite(f'f/ap{i+1}.jpg',m,[1,94]); print('ap',i+1,m.shape)
P=L[2].astype(np.float32); bg=P[:300].mean((0,1)); print('fondo',bg)
# placa de arriba y de abajo, sueltas
def suelta(y0,y1,x0,x1,n,relleno=None):
    m=P[y0:y1,x0:x1].copy(); d=np.abs(m-bg).max(2); k=(d>13).astype(np.uint8); k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((41,41),np.uint8)); c,l,s,_=cv2.connectedComponentsWithStats(k); k=(l==1+np.argmax(s[1:,4])).astype(np.uint8)*255; cs,_=cv2.findContours(k,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); k[:]=0; cv2.drawContours(k,cs,-1,255,-1); k=cv2.GaussianBlur(cv2.erode(k,np.ones((5,5),np.uint8)),(0,0),1.6); o=np.dstack([m,k]).astype(np.uint8); X=lim(o); o=o[X[1]:X[3],X[0]:X[2]]; cv2.imwrite(f'f/{n}.png',o); J[n]=[int(x0+X[0]),int(y0+X[1]),o.shape[1],o.shape[0]]; print(n,J[n])
suelta(330,640,300,2420,'placa')
cv2.imwrite('/tmp/mira/plan.jpg',L[2][880:1330,200:2560]); json.dump(J,open('piezas.json','w'))
