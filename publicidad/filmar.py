import sys,subprocess,os; from playwright.sync_api import sync_playwright
f,a,b,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-vf','scale=in_range=pc:out_range=tv,format=yuv420p','-c:v','libx264','-crf','19','-preset','veryfast','-threads','1',f't_{o}'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    br=p.chromium.launch(); g=br.new_page(viewport={'width':1080,'height':1920}); g.goto('file:///home/claude/w/video/'+f); g.wait_for_load_state('networkidle'); g.evaluate("document.fonts.ready.then(()=>{window.A=document.getAnimations({subtree:true});A.forEach(a=>a.pause())})")
    for i in range(a,b): g.evaluate(f"new Promise(r=>{{A.forEach(a=>a.currentTime={i*1000/30});requestAnimationFrame(()=>r())}})"); ff.stdin.write(g.screenshot(type='jpeg',quality=92))
    br.close()
ff.stdin.close(); ff.wait()==0 and os.rename(f't_{o}',o)
