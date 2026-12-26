import sherpa_onnx as s,soundfile as sf,numpy as np,sys
from voces import sup; from guion import G; from prueba import f0,asr
t=sup(); sid=int(sys.argv[1]); out=sys.argv[2]
import os; os.makedirs(out,exist_ok=True)
V={'10':.8,'09':.86,'13':.84,'06':.88,'11':.86,'12':.88,'05':.86}
for k,x in [z for z in G if len(sys.argv)<4 or z[0] in sys.argv[3].split(',')]:
    best=None
    for st in (12,16,24):
        g=s.GenerationConfig(); g.sid=sid; g.speed=V.get(k,.9); g.num_steps=st; g.extra={'lang':'es'}; a=t.generate(x,g); y=np.array(a.samples,dtype='f'); e=np.abs(y); i=np.where(e>.012)[0]; y=y[max(0,i[0]-900):i[-1]+4000]; F=f0(y,a.sample_rate); v=float(np.std(12*np.log2(F/np.median(F)))) if len(F) else 0
        r=(v,st,y,asr(y,a.sample_rate)); best=r if best is None or r[0]>best[0] else best
    sf.write(f'{out}/{k}.wav',best[2],44100); print(k,round(len(best[2])/44100,2),best[1],round(best[0],1),best[3])
