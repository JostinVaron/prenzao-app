// Piezas de dibujo de Prenzao: todo sale de la letra, el logo y la paleta oficial. Cada cuadro depende solo del tiempo.
const N='#E65404',D='#E1A526',E='#30261D',C='#EFDBB4',V='#006939',P='#FBEED1';
const cv=document.querySelector('canvas'),x=cv.getContext('2d');
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),q=(t,a,b)=>cl((t-a)/(b-a)),mx=(a,b,k)=>a+(b-a)*k;
const sal=k=>1-(1-k)**3,ent=k=>k**3,io=k=>k<.5?4*k**3:1-(-2*k+2)**3/2,reb=k=>k<=0?0:k>=1?1:1+2.4*(k-1)**3+1.4*(k-1)**2;
const golpe=(t,a,f=16,d=7)=>t<a?0:Math.sin((t-a)*f)*Math.exp(-(t-a)*d);
let L; const cam={};
const pth=d=>cam[d]??=new Path2D(d);
const con=f=>{x.save();f();x.restore()};
/** Texto por renglones. Entra prensado desde su línea y se va igual. */
function txt(l,px,py,s,{c=E,a=0,b=1e9,t,f='Prenzao',al='left',lh=1.02,paso=.09,peso='',alpha=1}={}){
  if(t<a-.01||t>b+.25) return; const m=Math.max(...(Array.isArray(l)?l:[l]).map(r=>ancho(r,s,f,peso))),tope=cv.width-(al=='center'?120:px+62); if(m>tope)s*=tope/m; x.font=`${peso} ${s}px ${f}`; x.textAlign=al; x.textBaseline='alphabetic'; x.fillStyle=c;
  (Array.isArray(l)?l:[l]).forEach((r,i)=>{ const k=reb(q(t,a+i*paso,a+i*paso+.34)),o=1-ent(q(t,b+i*.03,b+i*.03+.2)); if(k<=0||o<=0) return;
    con(()=>{x.globalAlpha=alpha*cl(k*2)*o; x.translate(px,py+i*s*lh); x.transform(1+(1-Math.min(1,k*o))*Math.max(0,Math.min(.12,al=='center'?.12:(cv.width-24-px)/Math.max(1,x.measureText(r).width)-1)),0,0,Math.max(.02,k*o),0,0); x.fillText(r,0,0)})})}
const ancho=(r,s,f='Prenzao',p='')=>{x.font=`${p} ${s}px ${f}`;return x.measureText(r).width};
/** Un pedazo del logo, en sus unidades. */
const pieza=(i,c)=>{x.fillStyle=c;x.fill(pth([].concat(i).map(j=>L.logo[j]).join(' ')),'evenodd')};
const logo=(px,py,w,c)=>con(()=>{x.translate(px,py);x.scale(w/2523.69,w/2523.69);pieza([...Array(13).keys()],c)});
/** El pan del logo. abajo=true lo voltea. */
const pan=(cx,y,w,c,h=w*352/2523.69,abajo)=>con(()=>{x.translate(cx-w/2,abajo?y+h:y);x.scale(w/2523.69,(abajo?-1:1)*h/352);pieza(0,c)});
/** La gota oficial: el hueco de la O. (px,py) es el centro; h, el alto. */
/** Los huecos de una letra, solos. */
const hueco=(ch,px,py,s,c)=>con(()=>{x.translate(px,py);x.scale(s/1000,-s/1000);x.fillStyle=c;x.strokeStyle=c;x.lineWidth=5;const d=L.bold[ch].d.split('M').filter(Boolean).map(z=>'M'+z);const n=z=>{const v=z.match(/-?\d+(\.\d+)?/g).map(Number);return Math.max(...v.filter((_,i)=>i%2==0))-Math.min(...v.filter((_,i)=>i%2==0))};const g=Math.max(...d.map(n));for(const z of d)if(n(z)<g*.5){const p=pth(z);x.fill(p);x.stroke(p)}});
const gota=(px,py,h,c,rot=0,sx=1)=>con(()=>{x.translate(px,py);x.rotate(rot);x.scale(h/234.67*sx,h/234.67);x.translate(-1895,-1605.4);pieza(11,c)});
const letra=(ch,px,py,s,c,sy=1)=>con(()=>{x.translate(px,py);x.scale(s/1000,-s/1000*sy);x.fillStyle=c;x.fill(pth(L.bold[ch].d),'evenodd')});
/** Caja con cintura, como las de la letra. */
function caja(px,py,w,h,c,{r=60,k=12,trazo}={}){x.beginPath();x.moveTo(px+r,py);x.bezierCurveTo(px+w*.3,py,px+w*.4,py+k,px+w/2,py+k);x.bezierCurveTo(px+w*.6,py+k,px+w*.7,py,px+w-r,py);x.quadraticCurveTo(px+w,py,px+w,py+r);x.lineTo(px+w,py+h-r);x.quadraticCurveTo(px+w,py+h,px+w-r,py+h);x.bezierCurveTo(px+w*.7,py+h,px+w*.6,py+h-k,px+w/2,py+h-k);x.bezierCurveTo(px+w*.4,py+h-k,px+w*.3,py+h,px+r,py+h);x.quadraticCurveTo(px,py+h,px,py+h-r);x.lineTo(px,py+r);x.quadraticCurveTo(px,py,px+r,py);x.closePath();
  if(trazo){x.lineWidth=trazo;x.strokeStyle=c;x.stroke()}else{x.fillStyle=c;x.fill()}}
const red=(px,py,w,h,r,c)=>{x.beginPath();x.roundRect(px,py,w,h,r);x.fillStyle=c;x.fill()};
const fondo=(c,W=cv.width,H=cv.height)=>{x.fillStyle=c;x.fillRect(0,0,W,H)};
/** Dos panes se cierran y dejan el color de la escena que sigue. k: 0 abiertos, 1 cerrados. */
function cierre(k,c){if(k<=0)return;const W=cv.width,H=cv.height,h=H/2*ent(k)+2,b=90*(1-k);
  x.fillStyle=c;for(const s of[1,-1])con(()=>{if(s<0){x.translate(0,H);x.scale(1,-1)}x.beginPath();x.moveTo(-5,-5);x.lineTo(W+5,-5);x.lineTo(W+5,h-b);x.bezierCurveTo(W*.72,h-b,W*.66,h+b*.4,W/2,h+b*.4);x.bezierCurveTo(W*.34,h+b*.4,W*.28,h-b,-5,h-b);x.fill()})}
const foto={}; const im=(f,px,py,w,h)=>foto[f]&&x.drawImage(foto[f],px,py,w,h);
/** Vapor hecho de gotas. */
const vapor=(px,py,t,c,n=5,s=1)=>{for(let i=0;i<n;i++){const k=((t*.45+i/n)%1+1)%1;x.globalAlpha=Math.sin(k*Math.PI)*.8;gota(px+Math.sin(i*2.4+t*1.3)*34*s*(.4+k),py-k*230*s,(34+18*Math.sin(i*5))*s*(1-k*.45),c,Math.sin(t*1.5+i)*.25)}x.globalAlpha=1};
async function lista(fs){L=await(await fetch('letra.json')).json();for(const[n,u,w]of[['Prenzao','f/Prenzao-Bold.woff2'],['PSans','f/PrenzaoSans-Regular.woff2'],['PSans','f/PrenzaoSans-Bold.woff2','700'],['PCond','f/PrenzaoCondensed-Bold.woff2']]){const g=new FontFace(n,`url(${u})`,w?{weight:w}:{});document.fonts.add(await g.load())}
  await Promise.all(fs.map(f=>new Promise((r,m)=>{const i=new Image;i.onload=()=>{foto[f]=i;r()};i.onerror=()=>m(f);i.src='f/'+f})));window.listo=1}
const cuadro=t=>{x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;dibuja(t)};
