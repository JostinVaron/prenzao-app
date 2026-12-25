// El regalo que se destapa al escanear el cupón: noche en las lomas, moño, papel y el nombre armado con las luces de las casas.
// Va dentro de la tarjeta como texto: no pide nada más a la red. Si algo falla, la tarjeta se ve completa y ya.
export const GUION = String.raw`
(function(){
var R=document.documentElement,C=window.PZ,$=function(s){return document.querySelector(s)},todo=[].slice.call(document.querySelectorAll('main>*,.re>*,.logo,.guia'));
function listo(){R.style.background=document.body.style.background='';R.classList.remove('j');todo.forEach(function(e){e.style.visibility=''})}
try{
var N='#E65404',E='#241B13',P='#FBEED1',A='#EFDBB4',D='#E1A526',V='#006939';
var papel={n:[N,.14,D,P,P],e:[V,.24,D,P,P],d:[D,.16,N,P,P],c:[A,.13,N,D,V]}[C.col];
var pan=new Path2D(C.pan),gota=new Path2D(C.gota),logo=new Path2D(C.logo),av=C.lucesNoche||[D,P,N];
var h1=$('h1'),nombre=C.n;h1.setAttribute('aria-label',nombre);h1.textContent='';
var letras=nombre.split('').map(function(c){var s=document.createElement('span');s.textContent=c;s.setAttribute('aria-hidden','true');s.style.display='inline-block';h1.appendChild(s);return s});
var li=function(v){return v<0?0:v>1?1:v},q=function(t,a,b){return li((t-a)/(b-a))},mx=function(a,b,k){return a+(b-a)*k},sal=function(k){return 1-Math.pow(1-k,3)},ent=function(k){return k*k*k},io=function(k){return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2},
 az=function(i){var v=Math.sin(i*127.1+3.7)*43758.5453;return v-Math.floor(v)};
papel[1]=mezcla(papel[0],E,papel[1]);var cv,x,W,H,G,cx,cy,casas,luces,t0,ta,raf,puntos,conf,hechos,LR,sonido;
function con(f){x.save();f();x.restore()}
function hexa(c){return [1,3,5].map(function(i){return parseInt(c.substr(i,2),16)})}
function mezcla(a,b,k){a=hexa(a);b=hexa(b);return 'rgb('+a.map(function(v,i){return Math.round(mx(v,b[i],k))}).join(',')+')'}
function mide(){var dp=Math.min(2,window.devicePixelRatio||1);W=R.clientWidth;H=window.innerHeight;cv.width=W*dp;cv.height=H*dp;cv.style.width=W+'px';cv.style.height=H+'px';x.setTransform(dp,0,0,dp,0,0);
  G=Math.min(W*.6,H*.33,290);cx=W/2;cy=Math.max(H*.5,LR.l.bottom+66+G*.72);casas=[];luces=[];
  // tres lomas hechas de casitas; cada una con sus ventanas
  [[.70,.075,mezcla(E,A,.07),.9],[.78,.06,mezcla(E,N,.1),1.15],[.87,.05,mezcla(E,A,.035),1.5]].forEach(function(c,l){var px=-10,i=0;while(px<W+20){var w=(13+az(i+l*97)*13)*c[3],r=H*(c[0]-c[1]*Math.sin(px/W*(2.6+l)+l*2.1)-.018*Math.sin(px/31+l)),h=az(i*3+l*11)*13*c[3];casas.push([l,px,r-h,w+1,c[2]]);
     for(var f=0;f<9;f++)for(var g=0;g<2;g++)if(az(i*17+f*5+g*31+l*7)<.36-l*.03){var yy=r-h+7+f*15*c[3];if(yy<H-6)luces.push({l:l,x:px+w*(.2+g*.42),y:yy,s:(l+2.2)*.95,c:[D,P,N,D][Math.floor(az(i+f*9+g)*4)],d:.25+1.7*az(i*7+f+g*3),f:az(i+f)*6})}
     px+=w;i++}});
}
function loma(l,t,apaga){casas.forEach(function(c){if(c[0]==l){x.fillStyle=c[4];x.fillRect(c[1],c[2],c[3],H)}});luces.forEach(function(c){if(c.l!=l||t<c.d)return;var k=(.78+.22*Math.sin(t*1.7+c.f))*(1-apaga);if(k<=0)return;x.globalAlpha=k;x.fillStyle=c.c;x.fillRect(c.x,c.y,c.s,c.s*1.25)});x.globalAlpha=1}
function noche(t,apaga){x.fillStyle=E;x.fillRect(0,0,W,H);
  for(var i=0;i<46;i++){x.globalAlpha=.16+.4*Math.abs(Math.sin(t*.7+i*2.3))*q(t,0,.8);x.fillStyle=P;x.beginPath();x.arc(az(i)*W,(.09+az(i+90)*.5)*H,.7+az(i+40)*.9,0,7);x.fill()}x.globalAlpha=1;
  loma(0,t,apaga);
  // el cable que sube a la loma, con sus cabinas
  var y0=H*.735,y1=H*.60;x.strokeStyle=A;x.globalAlpha=.5;x.lineWidth=1.2;x.beginPath();x.moveTo(-10,y0);x.quadraticCurveTo(W*.5,(y0+y1)/2+20,W+10,y1);x.stroke();x.globalAlpha=1;
  for(i=0;i<4;i++){var u=((t*.035+i/4)%1),a=mx(-10,W+10,u),b=(1-u)*(1-u)*y0+2*u*(1-u)*((y0+y1)/2+20)+u*u*y1;x.strokeStyle=A;x.beginPath();x.moveTo(a,b);x.lineTo(a,b+7);x.stroke();con(function(){x.translate(a,b+7);x.fillStyle=[N,A,D,A][i];x.beginPath();x.roundRect(-8,0,16,14,4.5);x.fill();x.fillStyle=E;x.fillRect(-5.5,3.5,4.6,5);x.fillRect(.9,3.5,4.6,5)})}
  loma(1,t,apaga);loma(2,t,apaga);
  var r=LR.g,s=r.width/400;con(function(){x.translate(r.left,r.top);x.scale(s,s);x.strokeStyle=A;x.lineWidth=2;x.beginPath();x.moveTo(0,4);x.quadraticCurveTo(66.7,38,133.4,4);x.quadraticCurveTo(200,38,266.8,4);x.quadraticCurveTo(333.5,38,400,4);x.stroke();for(var i=0;i<9;i++){var a=(i%3)*.3+.2,k=q(t,.1+i*.09,.25+i*.09);con(function(){x.translate(Math.floor(i/3)*133.4+a*133.4,4+2*a*(1-a)*34);x.rotate(.12*Math.sin(t*1.6+i));x.scale(.115,.115);x.translate(-64,0);x.fillStyle=k>0?[D,P,N][i%3]:mezcla(E,A,.18);x.globalAlpha=k>0?.72+.28*Math.sin(t*2.4+i*1.9):1;x.fill(gota)})}});
  r=LR.l;con(function(){x.translate(r.left,r.top);x.scale(r.width/C.vb[0],r.height/C.vb[1]);x.fillStyle=A;x.fill(logo,'evenodd')});
}
function dibujaPan(px,py,w,h,c,abajo){con(function(){x.translate(px-w/2,abajo?py+h:py);x.scale(w/2523.7,(abajo?-1:1)*h/352);x.fillStyle=c;x.fill(pan)})}
// cuerpo del paquete: papel con gotas, doblez a un lado y sombra debajo del pan
function cuerpo(w,h){x.beginPath();x.moveTo(-w/2,-h/2);x.quadraticCurveTo(-w/2+w*.025,0,-w/2,h/2);x.lineTo(w/2,h/2);x.quadraticCurveTo(w/2-w*.025,0,w/2,-h/2);x.closePath();x.fillStyle=papel[0];x.fill();x.save();x.clip();
  for(var j=-3;j<4;j++)for(var i=-4;i<5;i++)con(function(){x.translate((i+(j%2?.5:0))*w*.165,j*h*.2);x.rotate((i+j)%2?.5:-.5);var s=w*.00034;x.scale(s,s);x.translate(-64,-117);x.fillStyle=(i+j)%3?papel[1]:papel[3];x.globalAlpha=(i+j)%3?1:.92;x.fill(gota)});
  x.globalAlpha=1;x.fillStyle=papel[1];x.beginPath();x.moveTo(w/2,-h/2);x.lineTo(w*.37,-h/2);x.lineTo(w*.40,h/2);x.lineTo(w/2,h/2);x.fill();x.fillStyle='rgba(36,27,19,.2)';x.fillRect(-w/2,-h/2,w,h*.055);x.restore()}
function banda(w,h,ph,k){if(k>=1)return;var b=w*.12,y=-h/2-ph*.98,l=(h+ph*1.96)*(1-k);x.fillStyle=papel[2];x.fillRect(-b/2,y,b,l);x.fillStyle='rgba(36,27,19,.16)';x.fillRect(b*.26,y,b*.24,l);
  var m=w/2*(1-k);x.fillStyle=papel[2];x.fillRect(-m,-b/2+h*.03,m*2,b);x.fillStyle='rgba(36,27,19,.16)';x.fillRect(-m,b*.24+h*.03,m*2,b*.26)}
function lazo(w,t,k){if(k>=1)return;var s=w*(1-k*.86);[-1,1].forEach(function(d){con(function(){x.scale(d,1);x.rotate(-.06+.035*Math.sin(t*2.1+d));
    // punta que cuelga
    x.fillStyle=papel[2];var o=Math.sin(t*2.4+d)*w*.012,l=1+k*1.5;x.beginPath();x.moveTo(0,-w*.02);x.bezierCurveTo(w*.09,w*.02,w*.10,w*.07,w*.21*l,w*.075+o);x.lineTo(w*.185*l,w*.105+o);x.lineTo(w*.2*l,w*.145+o);x.bezierCurveTo(w*.08,w*.14,w*.05,w*.07,-w*.01,w*.03);x.fill();
    x.fillStyle=papel[2];x.beginPath();x.moveTo(0,0);x.bezierCurveTo(s*.10,-s*.25,s*.40,-s*.27,s*.36,-s*.09);x.bezierCurveTo(s*.34,s*.02,s*.12,s*.03,0,0);x.fill();
    x.fillStyle=mezcla(papel[2],E,.42);x.beginPath();x.moveTo(s*.06,-s*.028);x.bezierCurveTo(s*.14,-s*.16,s*.32,-s*.18,s*.295,-s*.085);x.bezierCurveTo(s*.27,-s*.02,s*.14,-s*.012,s*.06,-s*.028);x.fill()})});
  x.fillStyle=mezcla(papel[2],P,.2);x.beginPath();x.roundRect(-w*.05,-w*.055,w*.10,w*.09,w*.03);x.fill()}
function tarjetica(w,t,k){var a=w*.47,b=w*.25;con(function(){x.translate(w*.03,ent(k)*H*.8);x.rotate(.10+.06*Math.sin(t*1.9)+k*1.4);x.strokeStyle=P;x.lineWidth=1.6;x.beginPath();x.moveTo(0,0);x.lineTo(w*.05,w*.17);x.stroke();x.translate(w*.05,w*.15);
  x.fillStyle='rgba(36,27,19,.28)';x.beginPath();x.roundRect(-a*.28+3,5,a,b,b*.2);x.fill();x.fillStyle=P;x.beginPath();x.roundRect(-a*.28,0,a,b,b*.2);x.fill();x.fillStyle=E;x.beginPath();x.arc(0,b*.13,w*.012,0,7);x.fill();
  x.textAlign='center';x.font='700 '+b*.22+'px PS';x.fillText('Para',a*.22,b*.36);var z=b*.42;x.font=z+'px Prenzao';var an=x.measureText(nombre).width;if(an>a*.86)z*=a*.86/an;x.font=z+'px Prenzao';x.fillText(nombre,a*.22,b*.78)})}
// cinta suelta: se tuerce, y por detrás se ve de otro tono
function cinta(i,u){if(u<=0||u>=1)return;var an=[-2.5,-.62,2.75,.35][i],L=G*1.5,d1=sal(u)*Math.max(W,H)*1.05,dx=Math.cos(an),dy=Math.sin(an),b=G*.12,ant;for(var j=0;j<=30;j++){var d=d1-L+L*j/30;if(d<0){ant=null;continue}var ap=Math.min(1,d/90),o=Math.sin(d*.021-u*11+i*2)*G*.17*ap,px=dx*d-dy*o,py=dy*d+dx*o+u*u*H*.45,tw=Math.cos(d*.019+u*9+i),a=[px-dy*b/2*tw+dx*1,py+dx*b/2*tw],c=[px+dy*b/2*tw,py-dx*b/2*tw];
   if(ant){x.fillStyle=tw>0?papel[2]:mezcla(papel[2],E,.42);x.beginPath();x.moveTo(ant[0][0],ant[0][1]);x.lineTo(a[0],a[1]);x.lineTo(c[0],c[1]);x.lineTo(ant[1][0],ant[1][1]);x.closePath();x.fill();x.strokeStyle=x.fillStyle;x.lineWidth=.8;x.stroke()}ant=[a,c]}}
function estrella(r,g){x.beginPath();for(var i=0;i<24;i++){var a=i/24*6.2832+g,k=i%2?r*.72:r*(i%4?1.08:1.32);x[i?'lineTo':'moveTo'](cx+Math.cos(a)*k,cy+Math.sin(a)*k)}x.closePath()}
function rasgado(d){x.beginPath();x.moveTo(d*G,-G);for(var i=0;i<=14;i++)x.lineTo((i%2?.035:-.035)*G+(az(i)-.5)*G*.05,-G*.42+G*.84*i/14);x.lineTo(d*G,G);x.closePath()}
function regalo(t,u){var h=G*.6,ph=G*.155,w=G,T1=1.02;
  var cae=u<0?q(t,.35,.8):1,y=cy-(1-cae*cae)*(H*.7),g=0,ax=1,ay=1,r=0,sh=0;
  if(u<0){var b=q(t,.8,1.5);if(b>0&&b<1){ay=1-.2*Math.exp(-b*5)*Math.cos(b*17);ax=2-ay}
    var c=(t-2.4)%2.6;if(t>2.4&&c<.75){sh=Math.sin(c/.75*Math.PI);r=.055*Math.sin(c*34)*sh;y-=sh*G*.075;ay=1+.03*sh}}
  else{var p=q(u,.62,T1);r=.03*Math.sin(u*70)*q(u,.35,.95);ay=1-.24*io(p);ax=1+.10*io(p);y+=0}
  if(u<T1){con(function(){x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.ellipse(cx,cy+h/2+ph*1.12,G*.5*mx(.5,1,cae)*(1-sh*.15),G*.03,0,0,7);x.fill();
     x.translate(cx,y+h/2+ph);x.rotate(r);x.scale(ax,ay);x.translate(0,-h/2-ph);cuerpo(w*.93,h);dibujaPan(0,-h/2-ph,w*1.08,ph,A);dibujaPan(0,h/2,w*1.08,ph,A,true);
     var k=u<0?0:io(q(u,.12,.5));banda(w*.93,h,ph,k);con(function(){x.translate(0,-h/2-ph*.95);lazo(w*.95,t,u<0?0:io(q(u,.0,.34)))});con(function(){x.translate(0,-h/2-ph*.9);tarjetica(w,t,u<0?0:q(u,.16,.75))})});
  }else{var f=u-T1;[-1,1].forEach(function(d){var fx=d*(f*W*1.15+f*30),fy=-f*H*.55+f*f*H*1.55;if(fy>H)return;con(function(){x.translate(cx+fx,cy+fy);x.rotate(d*f*3.1);x.scale(Math.cos(f*4.2),1);rasgado(d);x.clip();cuerpo(w*.93,h)})});
    var k=io(q(u,T1,T1+.62)),su=Math.sin(k*Math.PI)*H*.09;if(!hechos.pan)[[LR.a,-h/2-ph,0],[LR.b,h/2,1]].forEach(function(o){var z=o[0],hh=mx(ph,z.height,k);dibujaPan(mx(cx,z.left+z.width/2,k),mx(cy+o[1],z.top,k)+(o[2]?su:-su),mx(w*1.08,z.width,k),hh,mezcla(A,C.p,q(k,.35,.8)),o[2])})}
  if(u>=0)for(var i=0;i<4;i++)con(function(){x.translate(cx,cy-h/2-ph);cinta(i,q(u,.26+i*.05,1.75+i*.05))});
}
function armaPuntos(){var r=h1.getBoundingClientRect(),z=parseFloat(getComputedStyle(h1).fontSize),o=document.createElement('canvas');o.width=Math.ceil(r.width);o.height=Math.ceil(r.height*1.3);var c=o.getContext('2d',{willReadFrequently:true});c.font=z+'px Prenzao';c.textAlign='center';c.textBaseline='alphabetic';var m=c.measureText('H'),base=r.height/2+m.actualBoundingBoxAscent/2;c.fillText(nombre,o.width/2,base);
  var d=c.getImageData(0,0,o.width,o.height).data,l=[],p=Math.max(5,z/14);for(var a=p/2;a<o.height;a+=p)for(var b=p/2;b<o.width;b+=p)if(d[(Math.floor(a)*o.width+Math.floor(b))*4+3]>120)l.push([r.left+b,r.top+a]);
  puntos=l.map(function(e,i){var s=luces[Math.floor(az(i*3+1)*luces.length)];return{x0:s.x,y0:s.y,x:e[0],y:e[1],s:p*.62,c:s.c,a:.5+az(i)*.5,g:(az(i+7)-.5)*W*1.1,h:-H*(.1+az(i+9)*.25)}})}
function vuelan(u){puntos.forEach(function(p){var k=q(u,p.a,p.a+1.05);if(k<=0)return;var f=1-q(u,2.12,2.3);if(f<=0)return;var e=io(k),m=(1-e)*e*4,a=mx(p.x0,p.x,e)+p.g*m*.5,b=mx(p.y0,p.y,e)+p.h*m*.6,s=mx(2.6,p.s,e);x.globalAlpha=f;x.fillStyle=k<.8?p.c:mezcla(p.c,C.t,q(k,.8,1));x.beginPath();x.arc(a,b,s*(1+.7*m),0,7);x.fill()});x.globalAlpha=1}
// confeti: gotas del logo, panes y tiras. Gira en el aire y cae como papel
function armaConf(){conf=[];var cs=[N,D,P,A,V,E].filter(function(c){return c!=C.b});for(var i=0;i<96;i++){var a=-1.5708+(az(i)-.5)*2.7,v=(.55+az(i+50)*.95)*H*1.15;conf.push({vx:Math.cos(a)*v*.62,vy:Math.sin(a)*v,c:cs[i%cs.length],f:i%3,s:G*(.034+.03*az(i+9)),g:az(i+3)*7,w:4+az(i+5)*8,o:az(i+8)*7})}}
function confeti(u){var f=u-1.02;if(f<0)return;conf.forEach(function(c){var d=(1-Math.exp(-f*2.6))/2.6+.05,px=cx+c.vx*d+Math.sin(f*2.2+c.o)*14*li(f),py=cy+c.vy*d+H*.3*Math.max(0,f-.3)*(1+c.s/G*4);if(py>H+30||f>3)return;con(function(){x.globalAlpha=1-q(f,1.9,3);x.translate(px,py);x.rotate(c.g+f*c.w*.3);x.scale(1,Math.cos(f*c.w+c.o));x.fillStyle=c.c;if(c.f==0){var s=c.s/150;x.scale(s,s);x.translate(-64,-117);x.fill(gota)}else if(c.f==1){x.scale(c.s*2.1/2523.7,c.s*.62/352);x.translate(-1262,-176);x.fill(pan)}else{x.beginPath();x.moveTo(-c.s,-c.s*.25);x.bezierCurveTo(-c.s*.3,-c.s*.8,c.s*.3,c.s*.4,c.s,-c.s*.2);x.lineTo(c.s,c.s*.25);x.bezierCurveTo(c.s*.3,c.s*.8,-c.s*.3,-c.s*.3,-c.s,c.s*.25);x.fill()}})})}
function ver(e){e.style.visibility='visible'}
function anima(e,k,d,b){ver(e);if(e.animate)e.animate(k,{duration:d,delay:b||0,easing:'cubic-bezier(.2,1.25,.35,1)',fill:'backwards'})}
var P1=[[1,function(){R.style.background=document.body.style.background=C.b}],[1.12,function(){var i=$('.re img'),r=i.getBoundingClientRect(),dy=cy-(r.top+r.height/2);anima(i,[{transform:'translateY('+dy+'px) scale(.12) rotate(-14deg)'},{transform:'translateY(-14px) scale(1.1) rotate(3deg)',offset:.62},{transform:'none'}],820)}],
 [1.66,function(){hechos.pan=1;ver($('.ar'));ver($('.ab'));ver($('.logo'));ver($('.guia'))}],
 [1.95,function(){anima($('.re p'),[{transform:'scale(1,0)'},{transform:'none'}],360)}],
 [2.1,function(){ver(h1);letras.forEach(function(s,i){s.style.visibility='visible';if(s.animate)s.animate([{transform:'scale(1)'},{transform:'scale(1.16,.8)',offset:.3},{transform:'scale(.94,1.1) translateY(-7%)',offset:.6},{transform:'none'}],{duration:520,delay:90+i*65,easing:'ease-out'})})}],
 [2.5,function(){anima($('.re h2'),[{transform:'scale(1.7) rotate(-5deg)',opacity:0},{transform:'scale(.95)',opacity:1,offset:.7},{transform:'none'}],420)}],
 [2.85,function(){[].slice.call(document.querySelectorAll('main>*:not(.pan):not(.re)')).forEach(function(e,i){e.style.transformOrigin='50% 0';anima(e,[{transform:'scale(1,.0)'},{transform:'none'}],380,i*70)});R.classList.remove('j');R.style.overflow='';cv.style.pointerEvents='none'}]];
function cuadro(ms){raf=0;if(!cv)return;var t=(ms-t0)/1000,u=ta?(ms-ta)/1000:-1;x.clearRect(0,0,W,H);
  var M=Math.hypot(W,H)*.98;
  if(u<1.75){noche(t,u<0?0:q(u,.5,1.2));if(u>1.0){x.fillStyle=C.acc;estrella(M*ent(q(u,.98,1.5))*1.15+M*.25*sal(q(u,1,1.2)),u*.9);x.fill();x.globalCompositeOperation='destination-out';estrella(M*1.45*ent(q(u,1.1,1.72)),-u*.9);x.fill();x.globalCompositeOperation='source-over'}}
  if(u<3)regalo(t,u);if(u<0&&t>1.5){var k=sal(q(t,1.5,1.9));x.globalAlpha=k;x.textAlign='center';x.font=Math.round(Math.min(30,W*.07))+'px Prenzao';x.fillStyle=P;x.fillText('Toca para destapar',cx,LR.l.bottom+(cy-G*.72-LR.l.bottom)*.5+3*Math.sin(t*3));x.globalAlpha=1}
  if(u>=0){confeti(u);vuelan(u);P1.forEach(function(p,i){if(u>=p[0]&&!hechos[i]){hechos[i]=1;p[1]()}});if(u>4.2){quita();return}}
  raf=requestAnimationFrame(cuadro)}
function quita(){if(cv){cv.remove();cv=null}}
// sonido hecho aquí mismo, y solo después de tocar: papel, golpe y campanitas
function suena(){try{var K=window.AudioContext||window.webkitAudioContext;if(!K)return;var a=sonido||(sonido=new K()),n=a.currentTime+.03,sale=a.createGain();sale.gain.value=.5;sale.connect(a.destination);
  function ruido(b,d,f,v){var s=a.createBufferSource(),z=a.createBuffer(1,a.sampleRate*d,a.sampleRate),c=z.getChannelData(0);for(var i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*Math.pow(1-i/c.length,2)*(.55+.45*Math.sin(i*.012));s.buffer=z;var p=a.createBiquadFilter();p.type='bandpass';p.frequency.value=f;p.Q.value=.7;var g=a.createGain();g.gain.value=v;s.connect(p);p.connect(g);g.connect(sale);s.start(n+b)}
  function campana(b,m,v){[1,2.76,5.4].forEach(function(r,i){var o=a.createOscillator(),g=a.createGain();o.frequency.value=440*Math.pow(2,(m-69)/12)*r;g.gain.setValueAtTime(0,n+b);g.gain.linearRampToValueAtTime(v/[1,3.2,8][i],n+b+.004);g.gain.exponentialRampToValueAtTime(.0001,n+b+[1.8,.9,.35][i]);o.connect(g);g.connect(sale);o.start(n+b);o.stop(n+b+1.9)})}
  ruido(.05,.45,3200,.22);ruido(1.0,.5,2300,.5);var o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(150,n+1);o.frequency.exponentialRampToValueAtTime(48,n+1.25);g.gain.setValueAtTime(.6,n+1);g.gain.exponentialRampToValueAtTime(.001,n+1.4);o.connect(g);g.connect(sale);o.start(n+1);o.stop(n+1.5);
  [77,81,84,89].forEach(function(m,i){campana(1.05+i*.09,m,.13)});nombre.split('').forEach(function(c,i){campana(2.15+i*.09,[72,77,81,84,86,89,93][i%7],.13)});[77,84,89].forEach(function(m){campana(2.85,m,.1)})}catch(e){/* da igual: sin sonido el regalo se destapa lo mismo */}}
function abre(ms){if(ta||!cv)return;ta=performance.now();armaPuntos();armaConf();suena();if(navigator.vibrate)try{navigator.vibrate([18,980,45])}catch(e){/* da igual: vibrar es un adorno */}}
function empieza(ya){quita();R.style.background=document.body.style.background='';window.scrollTo(0,0);R.classList.add('j');R.style.overflow='hidden';todo.forEach(function(e){e.style.visibility='hidden'});letras.forEach(function(s){s.style.visibility='hidden'});hechos={};ta=0;
  cv=document.createElement('canvas');cv.className='rg';cv.tabIndex=0;cv.setAttribute('role','button');cv.setAttribute('aria-label','Regalo para '+nombre+'. Toca para destapar');document.body.appendChild(cv);x=cv.getContext('2d');
  var c=function(s){return $(s).getBoundingClientRect()};LR={a:c('.ar'),b:c('.ab'),l:c('.logo'),g:c('.guia')};mide();cv.addEventListener('click',abre);cv.addEventListener('keydown',function(e){if(e.key=='Enter'||e.key==' '){e.preventDefault();abre()}});
  t0=performance.now();if(raf)cancelAnimationFrame(raf);raf=requestAnimationFrame(cuadro);if(ya){t0-=1500}}
window.addEventListener('resize',function(){if(!cv)return;if(ta){if(R.clientWidth!=W){quita();listo();letras.forEach(function(s){s.style.visibility=''});R.style.overflow=''}return}var c=function(s){return $(s).getBoundingClientRect()};LR={a:c('.ar'),b:c('.ab'),l:c('.logo'),g:c('.guia')};mide()});
var ot=$('.otra');if(ot)ot.addEventListener('click',function(){empieza(true)});
if(matchMedia('(prefers-reduced-motion:reduce)').matches)listo();
else Promise.race([Promise.all([document.fonts.load('40px Prenzao'),document.fonts.load('700 20px PS')]),new Promise(function(r){setTimeout(r,1800)})]).then(function(){try{empieza()}catch(e){quita();R.style.overflow='';listo();letras.forEach(function(s){s.style.visibility=''})}});
}catch(e){listo()}
})();`;
