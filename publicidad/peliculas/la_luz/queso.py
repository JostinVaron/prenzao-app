import cv2,numpy as np
a=cv2.imread('f/ap1.jpg'); b=cv2.imread('f/ap2.jpg'); g=lambda m:cv2.cvtColor(cv2.resize(m,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f=D.calc(g(a),g(b),None); r=D.calc(g(b),g(a),None); print(np.abs(f).mean((0,1)),np.abs(f).max((0,1)))
up=lambda q:cv2.resize(q,(a.shape[1],a.shape[0]))*2
f,r=up(f),up(r); y,x=np.mgrid[:a.shape[0],:a.shape[1]].astype(np.float32)
W=lambda m,q,k:cv2.remap(m,x-q[...,0]*k,y-q[...,1]*k,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
L=[]
for t in (0,.33,.66,1): L.append(cv2.resize((W(a,f,t)*(1-t)+W(b,r,1-t)*t).astype(np.uint8),(900,600)))
cv2.imwrite('/tmp/mira/queso.jpg',np.vstack([np.hstack(L[:2]),np.hstack(L[2:])]))
import os
os.makedirs('f/q',exist_ok=True); N=96
for i in range(N):
    t=-.12+1.2*i/(N-1); k=min(1,max(0,t)); im=(W(a,f,t)*(1-k)+W(b,r,1-t)*k).clip(0,255).astype(np.uint8)
    cv2.imwrite(f'f/q/{i:02}.jpg',cv2.resize(im[:,560:2496],None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA),[1,93])
