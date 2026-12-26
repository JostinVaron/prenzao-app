# La moto de Prenzao, de lado. El cuerpo y la rueda salen por aparte: la rueda gira en la página.
import bpy,math,sys,os
from mathutils import Vector
src=open('../tresd/m.py').read(); exec(src[:src.index('NAR=mat(')]); exec(src[src.index('def fin('):src.index('def torno(')])
que,TAM,MU=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); A=os.getcwd()+'/'
NAR=mat('nar','#E65404',.28,coat=.6); ESP=mat('esp','#30261D',.45); NEG=mat('neg','#16110d',.5); GOM=mat('gom','#120e0b',.85); CRE=mat('cre','#F1E3C6',.45,coat=.3); DOR=mat('dor','#E1A526',.35); MET=mat('met','#b9b2a6',.25,m=1); OSC=mat('osc','#5b534a',.35,m=1); PIEL=mat('p','#A56A45',.5,sss=.2); VID=mat('vid','#17120e',.08,coat=1); LUZ=mat('luz','#fff1cf',.2); LUZ.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=lin('#ffe2a0'); LUZ.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=6
# x adelante, z arriba, y hacia la cámara negativo
def tubo(ps,r,m,y=None):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True; s=c.splines.new('NURBS' if len(ps)>2 else 'POLY'); s.points.add(len(ps)-1)
    for p,q in zip(s.points,ps): p.co=(*q,1)
    s.use_endpoint_u=True; s.order_u=min(3,len(ps)); o=D.objects.new('t',c); C.objects.link(o); c.materials.append(m); return o
def placa(ps,g,m,y=0,bev=.03,sub=0):  # perfil en x,z con grosor
    import bmesh; bm=bmesh.new(); v=[bm.verts.new((x,-g/2,z)) for x,z in ps]; f=bm.faces.new(v); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[e for e in r['geom'] if isinstance(e,bmesh.types.BMVert)],vec=(0,g,0)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=D.meshes.new('p'); bm.to_mesh(me); bm.free(); o=D.objects.new('p',me); C.objects.link(o); o.location=(0,y,0); return fin(o,m,bev,sub)
def curva(P,n=10):  # perfil suave cerrado (Catmull-Rom)
    out=[];N=len(P)
    for i in range(N):
        a,b,c,d=(P[(i+k)%N] for k in(-1,0,1,2))
        for j in range(n):
            t=j/n; out.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t**3) for k in(0,1)))
    return out
R=.62; RX,FX=-1.18,1.32
def rueda(x):
    bpy.ops.mesh.primitive_torus_add(location=(x,0,R),rotation=(math.pi/2,0,0),major_radius=R-.115,minor_radius=.115,major_segments=96,minor_segments=24); fin(bpy.context.object,GOM,0)
    bpy.ops.mesh.primitive_torus_add(location=(x,0,R),rotation=(math.pi/2,0,0),major_radius=R-.225,minor_radius=.035,major_segments=96,minor_segments=16); fin(bpy.context.object,DOR,0)
    for k in range(5):
        a=2*math.pi*k/5+.3; tubo([(x+.06*math.cos(a),0,R+.06*math.sin(a)),(x+.2*math.cos(a+.18),0,R+.2*math.sin(a+.18)),(x+(R-.24)*math.cos(a),0,R+(R-.24)*math.sin(a))],.032,DOR)
    cil((x,-.05,R),.19,.02,MET,(math.pi/2,0,0)); cil((x,0,R),.085,.2,OSC,(math.pi/2,0,0),.02)
if que=='rueda': rueda(0); RXc=0
else:
    # guardabarros
    for x,a0,a1,c in((RX,20,150,ESP),(FX,35,155,NAR)):
        tubo([(x+(R+.08)*math.cos(math.radians(a)),0,R+(R+.08)*math.sin(math.radians(a))) for a in range(a0,a1+1,10)],.075,c)
    # horquilla, tijera, chasis
    for y in(-.13,.13): tubo([(FX,y,R),(FX-.42,y,1.62)],.045,MET); tubo([(FX-.12,y,R+.30),(FX-.40,y,1.55)],.062,ESP); tubo([(RX,y,R),(-.25,y,.62)],.05,OSC); tubo([(RX+.12,y*1.3,R+.02),(-.70,y*1.3,1.22)],.06,NAR)
    tubo([(FX-.42,0,1.55),(.45,0,1.05),(.30,0,.45),(-.35,0,.42)],.05,ESP); tubo([(FX-.45,0,1.42),(-.1,0,1.28),(-1.35,0,1.32)],.055,ESP)
    # motor
    cil((-.02,0,.60),.27,.36,OSC,(math.pi/2,0,0),.05); cil((-.02,-.19,.60),.17,.05,MET,(math.pi/2,0,0),.02); caja((.26,0,.78),(.34,.30,.36),OSC,.05)
    for k in range(5): caja((.30,0,.68+k*.07),(.40,.34,.022),MET,.008)
    tubo([(.42,-.18,.72),(.52,-.22,.42),(.1,-.24,.30),(-.7,-.25,.42),(-1.30,-.25,.52)],.055,MET); tubo([(-.72,-.26,.42),(-1.42,-.26,.55)],.095,ESP)
    # tanque con la gota, asiento y cola
    placa(curva([(.92,1.38),(.72,1.70),(.30,1.74),(-.08,1.52),(-.12,1.30),(.30,1.16),(.72,1.20)]),.42,NAR,0,.12); 
    placa(curva([(.02,1.50),(-.35,1.46),(-.85,1.55),(-1.10,1.56),(-1.12,1.42),(-.6,1.32),(-.05,1.32)]),.40,ESP,0,.09)
    placa(curva([(-.75,1.40),(-1.35,1.50),(-1.62,1.42),(-1.45,1.24),(-.9,1.14),(-.62,1.22)]),.34,NAR,0,.08); caja((-1.62,0,1.36),(.07,.26,.12),mat('stop','#E65404',.2),.02)
    # farola y manubrio
    esf((FX-.24,0,1.52),(.20,.19,.20),ESP); esf((FX-.13,0,1.52),(.13,.155,.16),LUZ); tubo([(FX-.42,-.42,1.92),(FX-.36,-.2,1.86),(FX-.38,.2,1.86),(FX-.44,.42,1.92)],.035,MET); tubo([(FX-.50,-.46,1.93),(FX-.40,-.30,1.90)],.05,NEG)
    # caja de domicilio con el logo
    b=placa([(-1.95,1.52),(-.98,1.52),(-.98,2.46),(-1.95,2.46)],.98,NAR,0,.10); caja((-1.465,0,1.53),(1.02,1.02,.10),ESP,.04); caja((-1.465,0,2.42),(1.0,1.02,.10),ESP,.045)
    bpy.ops.import_curve.svg(filepath='/home/claude/prenzao-marca/logo/Prenzao_Logo_forma_sin_fondo.svg') if hasattr(bpy.ops.import_curve,'svg') else None
    cs=[o for o in bpy.context.selected_objects if o.type=='CURVE' and o.name not in('t',)] ; cs=[o for o in cs if o not in[] and o.data.dimensions=='2D' or o in cs and 'Curve' in o.name or 'path' in o.name.lower()]
    if cs:
        bpy.context.view_layer.update(); P=[o.matrix_world@Vector(c) for o in cs for c in o.bound_box]; x0,x1=min(p.x for p in P),max(p.x for p in P); y0,y1=min(p.y for p in P),max(p.y for p in P); k=.66/(x1-x0)
        for o in cs:
            o.data.materials.clear(); o.data.materials.append(CRE); o.data.extrude=.0006/k*.0 ; o.scale=[s*k for s in o.scale]; bx,by=o.location.x,o.location.y; o.rotation_euler=(math.pi/2,0,0); o.location=(-1.465+(bx-(x0+x1)/2)*k,-.502,2.05+(by-(y0+y1)/2)*k)
        print('LOGO',len(cs),k)
    tubo([(FX-.42,0,1.58),(FX-.40,0,1.87)],.05,ESP); tubo([(-.95,-.2,1.47),(-1.9,-.2,1.47)],.035,MET)
    # quien la maneja: el hermano, con casco de la marca
    H=(-.42,0,1.62); S_=(-.08,0,2.36)
    tubo([H,(-.40,0,1.95),(-.20,0,2.24),S_],.215,ESP); esf((-.06,0,2.34),(.23,.27,.21),ESP); esf(H,(.24,.25,.20),NEG)
    for y in(-.24,.24):
        tubo([(-.10,y,2.38),(.22,y*1.35,2.08),(.52,y*1.5,1.96)],.082,ESP); tubo([(.50,y*1.5,1.96),(.86,y*1.6,1.95)],.062,PIEL); esf((.90,y*1.65,1.95),(.075,.075,.07),NEG)
        tubo([(-.40,y*.6,1.60),(.05,y*1.1,1.62),(.34,y*1.15,1.50)],.125,NEG); tubo([(.34,y*1.15,1.50),(.22,y*1.15,1.05),(.08,y*1.15,.66)],.095,NEG); placa(curva([(-.10,.52),(.30,.52),(.32,.60),(.16,.74),(-.06,.74)],6),.15,CRE,y*1.15,.03)
    esf((.06,0,2.80),(.30,.29,.31),NAR); esf((.125,0,2.80),(.262,.268,.155),VID); tubo([(-.16,0,2.60),(.10,0,2.555),(.30,0,2.63)],.085,NAR); tubo([(-.21,-.06,2.92),(.02,-.05,3.10),(.24,-.04,3.02)],.018,CRE)
w_=D.worlds.new('w'); S.world=w_; w_.use_nodes=True; w_.node_tree.nodes['Background'].inputs[0].default_value=(.10,.075,.055,1); w_.node_tree.nodes['Background'].inputs[1].default_value=.9
def luz(c,t,en,s,col):
    l=D.lights.new('l','AREA'); l.energy=en; l.size=s; l.color=col; o=D.objects.new('l',l); C.objects.link(o); o.location=c; o.rotation_euler=(Vector(t)-Vector(c)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
luz((-2,-4,5),(0,0,1.4),620,2.2,(1,.90,.76)); luz((4,-3,2),(0,0,1.2),170,2.5,(1,.78,.52)); luz((-3,3,3.5),(0,0,1.6),380,1.2,(1,.72,.42)); luz((3,3,3),(0,0,1.6),260,1.2,(1,.86,.66))
cam=D.cameras.new('c'); co=D.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.type='ORTHO'
if que=='rueda': cam.ortho_scale=1.28; co.location=(0,-8,R); S.render.resolution_x=S.render.resolution_y=TAM
else: cam.ortho_scale=4.2; co.location=(-.02,-9,1.58); S.render.resolution_x=TAM; S.render.resolution_y=int(TAM*3.24/4.2)
co.rotation_euler=(math.pi/2,0,0)
S.render.engine='CYCLES'; c=S.cycles; c.samples=MU; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.use_adaptive_sampling=True
S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.view_settings.exposure=-.55; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=A+f'mo_{que}.png'; bpy.ops.render.render(write_still=True)
