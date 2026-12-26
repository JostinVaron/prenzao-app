# La bandeja negra de Prenzao, vacía y sobre transparente: papel con el logo de ahora.
import bpy,math,sys,os
from mathutils import Vector,noise
src=open('../tresd/m.py').read(); exec(src[:src.index('NAR=mat(')]); exec(src[src.index('def fin('):src.index('def torno(')])
tipo,TAM,MU=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); A=os.getcwd()+'/'
EL,GZ,LX,LY,FW=dict(sand=(25,19,3.05,1.95,3.5),burger=(17,30,2.5,2.1,3.3),perro=(33,21,2.9,1.7,3.4),combo=(15,24,2.7,2.0,3.3))[tipo]
def rr(w,h,r,n=14):
    P=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for k in range(n+1): a=math.radians(a0+90*k/n); P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
niv=[(0.30,.0,.10),(.20,.0,.12),(.05,.11,.16),(0,.155,.17),(.005,.172,.17),(.03,.18,.16),(.065,.172,.15),(.09,.15,.14),(.22,.045,.10),(.30,.035,.09)]
V=[];F=[];N=60
for d_,z,r in niv: V+=[(x,y,z) for x,y in rr(LX-2*d_,LY-2*d_,r)]
for l in range(len(niv)-1):
    for k in range(N): a=l*N+k;b=l*N+(k+1)%N; F.append((a,b,b+N,a+N))
F+=[tuple(range((len(niv)-1)*N,len(niv)*N)),tuple(reversed(range(N)))]
me=D.meshes.new('t'); me.from_pydata(V,[],F); [setattr(f,'use_smooth',True) for f in me.polygons]
o=D.objects.new('t',me); C.objects.link(o); m=mat('neg','#17130f',.38); me.materials.append(m); o.rotation_euler=(0,0,math.radians(GZ))
s=o.modifiers.new('b','EDGE_SPLIT'); s.split_angle=math.radians(50)
# papel
w,h=LX-.40,LY-.34; n1,n2=200,130; V=[];F=[];uv=[]
for i in range(n1+1):
    for j in range(n2+1):
        u,v=i/n1,j/n2; x,y=(u-.5)*w,(v-.5)*h; p=Vector((x*1.6+5,y*1.6,5)); q=max(0,1-2*abs(noise.noise(p)))**2.6*.020+noise.noise(p*.8)*.008
        e=min(min(u,1-u)*w,min(v,1-v)*h); lev=max(0,1-e/.22)**2*(.05+.05*noise.noise(Vector((x*1.4,y*1.4,9))))
        V.append((x+.02*noise.noise(Vector((u*8,v*8,1))),y+.02*noise.noise(Vector((u*8,v*8,3))),.052+q+lev)); uv.append((.5+x/3.0,.5+y/3.0))
for i in range(n1):
    for j in range(n2): a=i*(n2+1)+j; F.append((a,a+n2+1,a+n2+2,a+1))
me=D.meshes.new('p'); me.from_pydata(V,[],F); l=me.uv_layers.new()
for lo in me.loops: l.data[lo.index].uv=uv[lo.vertex_index]
for f in me.polygons: f.use_smooth=True
o=D.objects.new('p',me); C.objects.link(o); o.rotation_euler=(0,0,math.radians(GZ+3))
m=D.materials.new('pp'); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; im=t.nodes.new('ShaderNodeTexImage'); im.image=D.images.load(A+'papel.png'); t.links.new(im.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55; me.materials.append(m)
w_=D.worlds.new('w'); S.world=w_; w_.use_nodes=True; w_.node_tree.nodes['Background'].inputs[0].default_value=(.09,.065,.045,1); w_.node_tree.nodes['Background'].inputs[1].default_value=.9
def luz(c,t,en,s,col):
    l=D.lights.new('l','AREA'); l.energy=en; l.size=s; l.color=col; o=D.objects.new('l',l); C.objects.link(o); o.location=c; o.rotation_euler=(Vector(t)-Vector(c)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
luz((-3.0,2.8,3.8),(0,.1,.1),330,1.4,(1,.89,.74)); luz((2.8,-3,3.2),(0,0,.1),90,2.8,(1,.84,.66)); luz((3.4,3.4,1.6),(0,.2,.1),60,1.2,(1,.72,.42))
cam=D.cameras.new('c'); co=D.objects.new('c',cam); C.objects.link(co); S.camera=co; el=math.radians(EL); d=11
co.location=Vector((0,-d*math.cos(el),d*math.sin(el))); co.rotation_euler=(-co.location).to_track_quat('-Z','Y').to_euler(); cam.sensor_width=36; cam.lens=36*d/FW
S.render.engine='CYCLES'; c=S.cycles; c.samples=MU; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.02
S.render.film_transparent=True; S.render.resolution_x=TAM; S.render.resolution_y=int(TAM*.62); S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=A+f'ch_{tipo}.png'
import time; t0=time.time(); bpy.ops.render.render(write_still=True); print('SEG',tipo,round(time.time()-t0,1))
