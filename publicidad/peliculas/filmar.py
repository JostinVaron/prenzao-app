import sys,subprocess,os,base64; from playwright.sync_api import sync_playwright
# filmar.py pagina.html salida.mp4 desde hasta | filmar.py pagina.html --ver t1,t2,...
pag,sal=sys.argv[1],sys.argv[2]
with sync_playwright() as p:
    br=p.chromium.launch(args=['--allow-file-access-from-files']); g=br.new_page(viewport={'width':1200,'height':800}); g.on('console',lambda m:print('·',m.text)); g.on('pageerror',lambda e:print('ERROR',e))
    g.goto('http://localhost:8099/'+pag); g.wait_for_function('window.listo',timeout=60000); dur=g.evaluate('window.DUR')
    J=lambda t:base64.b64decode(g.evaluate("t=>{cuadro(t);return cv.toDataURL('image/jpeg',.93)}",t).split(',')[1])
    if sal=='--ver':
        from PIL import Image; import io
        ts=[float(z) for z in sys.argv[3].split(',')]; ims=[Image.open(io.BytesIO(J(t))) for t in ts]; w=int(sys.argv[4]) if len(sys.argv)>4 else 300; h=int(ims[0].height*w/ims[0].width); n=int(sys.argv[5]) if len(sys.argv)>5 else 6
        W=Image.new('RGB',(n*(w+8),-(-len(ims)//n)*(h+8)),'#777')
        for i,m in enumerate(ims): W.paste(m.resize((w,h),Image.LANCZOS),((i%n)*(w+8),(i//n)*(h+8)))
        W.save('/tmp/mira/ver.jpg',quality=88)
    else:
        a,b=float(sys.argv[3]),min(dur,float(sys.argv[4])); tmp=sal.replace('.mp4','.tmp.mp4')
        ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=in_range=pc:out_range=tv,format=yuv420p','-c:v','libx264','-crf','18','-preset','veryfast','-threads','1',tmp],stdin=subprocess.PIPE)
        i=round(a*30)
        while i/30<b-1e-6: ff.stdin.write(J(i/30)); i+=1
        ff.stdin.close(); ff.wait()==0 and os.rename(tmp,sal)
    br.close()
