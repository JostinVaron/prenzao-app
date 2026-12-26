# Mesa Prenzao: madera oscura, papel antigrasa con el logo y luz cálida. El plato no se ve aquí: solo deja su sombra.
import bpy,math,random,sys,os
from mathutils import Vector,noise,Matrix
src=open('../tresd/m.py').read(); exec(src[:src.index('NAR=mat(')]); exec(src[src.index('def fin('):src.index('def torno(')])
tipo,TAM,MU=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); VER=os.environ.get('VER'); A=os.getcwd()+'/'
#        elevación, ancho del cuadro, giro del papel, tamaño del papel
P=dict(sand=(21,1.92,-7,(2.75,2.05)),burger=(11,1.95,9,(2.7,2.9)),perro=(33,1.95,24,(2.7,2.1)),bandeja=(36,2.75,19,(3.5,2.55)),combo=(13,2.0,-9,(2.7,2.7)))[tipo]
EL,FW,GP,(PW,PH)=P
# (ancho del plato, centro, línea de apoyo) en el cuadro: antes y ahora. La huella se midió con los de antes
V0=dict(sand=(1.02,.50,.80),burger=(.74,.50,.82),perro=(.98,.50,.84),bandeja=(1.0,.50,.90),combo=(.74,.50,.86))[tipo]
import json; V1=json.load(open('cuadro.json'))[tipo]; ES=V1[0]/V0[0]; FW/=ES; ORI=.84
def pasa(x,y): return V1[1]+(x-V0[1])*ES, V1[2]-(V0[2]-y)*ES
# madera
M=D.materials.new('madera'); M.use_nodes=True; t=M.node_tree; b=t.nodes['Principled BSDF']; L=t.links
tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.55,5.5,1); L.new(tc.outputs['Object'],mp.inputs['Vector'])
n1=t.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=2.4; n1.inputs['Detail'].default_value=9; n1.inputs['Distortion'].default_value=1.1; L.new(mp.outputs[0],n1.inputs['Vector'])
n2=t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=26; n2.inputs['Detail'].default_value=5; L.new(mp.outputs[0],n2.inputs['Vector'])
r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[0].color=lin('#1a0f09'); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=lin('#5a3118'); L.new(n1.outputs[0],r.inputs[0])
mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.55; L.new(r.outputs[0],mx.inputs[6]); L.new(n2.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color'])
b.inputs['Roughness'].default_value=.42; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.35; bu.inputs['Distance'].default_value=.012; L.new(n2.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
for i in range(-9,16):
    o=caja((0,i*.62,-.06),(14,.612,.12),M,.008)
# papel
def papel(w,h,rz,c,sem):
    N=220;K=170;V=[];F=[];uv=[]; cr=lambda p:1-2*abs(noise.noise(p))
    for i in range(N+1):
        for j in range(K+1):
            u,v=i/N,j/K; x,y=(u-.5)*w,(v-.5)*h; p=Vector((x*1.5+sem,y*1.5,sem)); q=max(0,cr(p))**2.6*.052+max(0,cr(p*2.3+Vector((3,1,2))))**2.4*.030+noise.noise(p*.8)*.018
            bo=min(u,1-u)*w,min(v,1-v)*h; e=min(bo); lev=max(0,1-e/.34)**2*(.018+.055*max(0,noise.noise(Vector((x*1.1,y*1.1,sem+4)))+.35)); cen=min(1,max(0,(math.hypot(x/w,y/h)*2-.25)/.5))
            bx=.012*noise.noise(Vector((u*9,v*9,sem)))
            V.append((x+bx,y+bx,.006+q*(.25+.75*cen)+lev+.008)); uv.append((.5+(u-.5)*w/3.7,.5+(v-.5)*h/3.7))
    for i in range(N):
        for j in range(K): a=i*(K+1)+j; F.append((a,a+K+1,a+K+2,a+1))
    me=D.meshes.new('papel'); me.from_pydata(V,[],F); l=me.uv_layers.new()
    for lo in me.loops: l.data[lo.index].uv=uv[lo.vertex_index]
    for f in me.polygons: f.use_smooth=True
    o=D.objects.new('papel',me); C.objects.link(o); o.rotation_euler=(0,0,math.radians(rz)); o.location=c
    m=D.materials.new('pp'); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; im=t.nodes.new('ShaderNodeTexImage'); im.image=D.images.load(A+'papel.png'); t.links.new(im.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.52; b.inputs['Sheen Weight'].default_value=.12
    ns=t.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=120; bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; bp.inputs['Distance'].default_value=.01; t.links.new(ns.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal']); me.materials.append(m)
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.003; return o
def suelo(px,py): px,py=pasa(px,py); return (px-.5)*FW,(ORI-py)*FW/math.sin(math.radians(EL))
papel(PW,PH,GP,(suelo(.5,V0[2]-.1)[0],suelo(.5,V0[2]-.1)[1]+(.12 if tipo in('sand','perro','bandeja') else -.30),0),3.0)
# el plato que no se ve, solo para la sombra y el rebote
PA=mat('pa','#B9722F',.7); NG=mat('ng','#1B1613',.3); KR=mat('kr','#B58A5A',.8); CO=mat('co','#3a1408',.1); pr=[]
def bloque(pts,h,m,z0=.012,mete=.93,bev=.07):  # la huella del plato, leída de la foto, levantada como bloque
    G=[suelo(*p) for p in pts]; cx=sum(p[0] for p in G)/len(G); cy=sum(p[1] for p in G)/len(G); G=[(cx+(x-cx)*mete,cy+(y-cy)*mete) for x,y in G]; n=len(G)
    V=[(x,y,z0) for x,y in G]+[(x,y,z0+h) for x,y in G]; F=[tuple(range(n)),tuple(range(n,2*n))]+[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]
    me=D.meshes.new('b'); me.from_pydata(V,[],F); o=D.objects.new('b',me); C.objects.link(o); import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); fin(o,m,bev,0,False); pr.append(o)
if tipo=='sand': bloque([(.17,.780),(.62,.785),(.62,.71),(.34,.62),(.05,.655),(.05,.715)],.36,PA,.03); bloque([(.45,.60),(.80,.675),(.95,.678),(.97,.62),(.62,.55)],.36,PA,.04)
if tipo=='burger':
    x,y=suelo(.52,.752); o=cil((x,y,.10),.43,.16,PA,bev=.06); pr.append(o); o=cil((x,y,.45),.60,.42,PA,bev=.1); pr.append(o); pr.append(esf((x,y,.72),(.56,.56,.40),PA))
if tipo=='perro': bloque([(.15,.735),(.35,.805),(.60,.715),(.93,.55),(.92,.47),(.70,.47),(.12,.66)],.34,PA,.05,.94)
if tipo=='bandeja': bloque([(.055,.655),(.215,.86),(.925,.655),(.72,.50)],.07,NG,.035,.95,.02)
if tipo=='combo':
    bloque([(.225,.835),(.27,.85),(.51,.825),(.495,.79),(.24,.785)],.85,KR,.01,.95,.01); x,y=suelo(.683,.785); pr.append(cil((x,y,.62),.20,1.2,CO,bev=.03))
for o in pr:
    if not VER: o.visible_camera=False
# cuarto oscuro
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,11,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(mat('fo','#241B13',.95))
w_=D.worlds.new('w'); S.world=w_; w_.use_nodes=True; w_.node_tree.nodes['Background'].inputs[0].default_value=(.055,.036,.022,1); w_.node_tree.nodes['Background'].inputs[1].default_value=.6
def luz(c,t,en,s,col):
    l=D.lights.new('l','AREA'); l.energy=en; l.size=s; l.color=col; o=D.objects.new('l',l); C.objects.link(o); o.location=c; o.rotation_euler=(Vector(t)-Vector(c)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
luz((-2.9,2.6,3.6),(0,.1,.2),265,1.1,(1,.86,.68)); luz((2.8,-2.6,3.0),(0,0,.2),58,2.6,(1,.80,.60)); luz((2.6,3.4,2.2),(0,.2,.3),42,.9,(1,.66,.36))
cam=D.cameras.new('c'); co=D.objects.new('c',cam); C.objects.link(co); S.camera=co; el=math.radians(EL); d=9.5
# el cuadro es cuadrado: la mesa queda en el 40 % de abajo y arriba respira
up=Vector((0,math.sin(el),math.cos(el))); mi=Vector((0,0,0))+up*FW*(ORI-.5); co.location=mi+Vector((0,-d*math.cos(el),d*math.sin(el))); co.rotation_euler=(mi-co.location).to_track_quat('-Z','Y').to_euler(); cam.sensor_width=36; cam.lens=36*d/FW
cam.dof.use_dof=True; cam.dof.focus_distance=d-.2; cam.dof.aperture_fstop=.45
S.render.engine='CYCLES'; c=S.cycles; c.samples=MU; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.sample_clamp_indirect=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.seed=2
S.render.resolution_x=S.render.resolution_y=TAM; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.25; S.render.image_settings.file_format='PNG'; S.render.filepath=A+f'm_{tipo}{"_v" if VER else ""}.png'
import time; t0=time.time(); bpy.ops.render.render(write_still=True); print('SEG',tipo,round(time.time()-t0,1))
