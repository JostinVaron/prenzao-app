import pikepdf, sys, io, numpy as np
from pikepdf import Name, Operator, Array, Dictionary, Stream
from PIL import Image, ImageCms
FOG='/usr/share/texlive/texmf-dist/tex/generic/colorprofiles/FOGRA39L_coated.icc'
T=ImageCms.buildTransform(ImageCms.createProfile('sRGB'),FOG,'RGB','CMYK',renderingIntent=1,flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
REC={(230,84,4):(0,.75,1,.05),(225,165,38):(.05,.35,.95,.1),(48,38,29):(.3,.6,.75,.95),(239,219,180):(.05,.13,.35,0),(0,105,57):(.9,.1,.95,.45)}
def conv(c):
    q=tuple(round(float(v)*255) for v in c)
    for k,v in REC.items():
        if max(abs(a-b) for a,b in zip(k,q))<=1: return v
    im=ImageCms.applyTransform(Image.new('RGB',(1,1),q),T).getpixel((0,0)); return tuple(round(v/255,3) for v in im)
ESP=REC[(48,38,29)]; K=(0,0,0,1)
TAM=set()
def flujo(pdf,o):
    out=[]; fill=[(0,0,0,1)]
    for ops,op in pikepdf.parse_content_stream(o):
        n=str(op)
        if n=='q': fill.append(fill[-1])
        if n=='Q': fill.pop()
        if n in('rg','RG','g','G'):
            c=[float(x) for x in ops]; c=c*3 if len(c)==1 else c; v=conv(c)
            if n in('RG','G'): v=K if v==ESP else v     # QR: una sola tinta
            else: fill[-1]=v
            out.append(([*v],Operator('k' if n in('rg','g') else 'K'))); continue
        out.append((ops,op))
        if n=='Tf': TAM.add(round(float(ops[1]),1))
        if n=='Tf' and fill[-1]==ESP: out.append(([*(K if float(ops[1])<25 else ESP)],Operator('k')))   # letra pequeña en una tinta
        if n=='ET' and fill[-1]==ESP: out.append(([*ESP],Operator('k')))
    return pikepdf.unparse_content_stream(out)
def res(pdf,r,vis):
    for k,x in (r.get('/XObject') or {}).items():
        if x.objgen in vis: continue
        vis.add(x.objgen)
        if x.Subtype=='/Form':
            res(pdf,x.get('/Resources',Dictionary()),vis); x.write(flujo(pdf,x))
            if '/Group' in x and '/CS' in x.Group: x.Group.CS=Name.DeviceCMYK
        elif str(x.get('/ColorSpace'))=='/DeviceRGB' or (isinstance(x.get('/ColorSpace'),Array) and x.ColorSpace[0]==Name.ICCBased and x.ColorSpace[1].N==3):
            im=pikepdf.PdfImage(x).as_pil_image().convert('RGB'); c=ImageCms.applyTransform(im,T); sm=x.get('/SMask'); b=io.BytesIO(); 
            a=np.asarray(c); tac=a.reshape(-1,4).sum(1).max()/2.55; print('imagen',im.size,'TAC máx %.0f%%'%tac)
            x.write(c.tobytes()); x.ColorSpace=Name.DeviceCMYK; x.BitsPerComponent=8
            for d in('/Decode','/DecodeParms'):
                if d in x: del x[d]
def corre(i,o,t):
    pdf=pikepdf.open(i); vis=set(); mm=72/25.4
    for p in pdf.pages:
        res(pdf,p.Resources,vis); p.Contents=pdf.make_stream(flujo(pdf,p))
        if '/Group' in p.obj and '/CS' in p.Group: p.Group.CS=Name.DeviceCMYK
        H=float(p.MediaBox[3]); W=111*mm; a=H-154*mm
        p.MediaBox=Array([0,a,W,H]); p.CropBox=p.MediaBox; p.BleedBox=p.MediaBox; p.TrimBox=Array([3*mm,a+3*mm,W-3*mm,H-3*mm])
    pr=pdf.make_stream(open(FOG,'rb').read()); pr.N=4
    pdf.Root.OutputIntents=Array([Dictionary(Type=Name.OutputIntent,S=Name.GTS_PDFX,OutputConditionIdentifier='FOGRA39',RegistryName='http://www.color.org',Info='FOGRA39L Coated',DestOutputProfile=pr)])
    for k in('/StructTreeRoot','/MarkInfo'): 
        if k in pdf.Root: del pdf.Root[k]
    with pdf.open_metadata() as m: m['dc:title']=t
    pdf.save(o)
corre('panfleto_rgb.pdf','Panfleto_Prenzao_A6_imprenta.pdf','Panfleto Prenzao A6'); corre('tarjetas_rgb.pdf','Tarjetas_QR_Prenzao_A6_imprenta.pdf','Tarjetas QR Prenzao A6')

print(sorted(TAM))
