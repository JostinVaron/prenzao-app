cd /home/claude/w/mesa; python3 arma.py 1000 b_g; python3 arma.py 520 b_c
python3 - <<'P'
from PIL import Image
import glob,os
O='/home/claude/prenzao-app/servidor/web/estatico/bandeja'; os.makedirs(O,exist_ok=True)
for d,s in(('b_g',1000),('b_c',520)):
    for f in glob.glob(d+'/*.png'):
        i=Image.open(f); n=os.path.basename(f)[:-4]; i.save(f'{O}/{n}-{s}.webp',quality=80 if s>600 else 78,method=6)
        try: i.save(f'{O}/{n}-{s}.avif',quality=56,speed=4)
        except Exception as e: print('avif',e)
print('LISTO')
P
du -sh /home/claude/prenzao-app/servidor/web/estatico/bandeja
