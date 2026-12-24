// Capítulo 0: el camino completo de un pedido, en una sola mirada.
K={nombre:'Cómo funciona todo',tono:'naranja',sigue:'Sigue: Entrar y empezar turno'};
const FR=[['Un pedido llega','por tres lados.'],['Primero se paga.','Después se cocina.'],['Suena en la cocina','y se saca en orden.'],['Listo: se entrega','o sale a domicilio.'],['Todo queda sumado','en Negocio.'],['Sin internet,','sigue funcionando.']],
 SB=['En la caja, por WhatsApp o en prenzao.com.','Los de la página entran solos cuando el banco confirma.','La app dice por dónde empezar cuando se juntan varios.','El domiciliario ve la dirección, el mapa y cuánto cobrar.','Ventas, gastos, turnos e inventario, por sede.','Cuando vuelve la señal, todos los equipos se ponen al día.'],DF=5.3,IN=TI;
const X0=66,SW=432,SG=20,SY=520,SH=500,cen=i=>X0+i*(SW+SG)+SW/2;
function papel(px,py,s=1,rot=0,sello=0){con(()=>{x.translate(px,py);x.rotate(rot);x.scale(s,s);x.shadowColor='rgba(48,38,29,.3)';x.shadowBlur=22;x.shadowOffsetY=10;red(-105,-125,210,250,22,'#FFFBF1');x.shadowColor='transparent';x.textAlign='center';x.fillStyle=E;x.font='86px Prenzao';x.fillText('12',0,-34);x.font='700 27px PSans';x.fillText('2 Mexicano',0,18);x.fillText('1 Mixto',0,52);
  if(sello>0)con(()=>{const k=mx(2.2,1,reb(sello));x.globalAlpha=cl(sello*3);x.translate(0,90);x.scale(k,k);x.rotate(-.05);caja(-86,-25,172,50,V,{r:18,k:4});x.fillStyle=P;x.font='700 28px PSans';x.fillText('Pagado',0,10)})})}
function puesto(i,k,act,t){const[c,l,n]=[[N,C,'Caja'],[E,C,'Cocina'],[D,E,'Domicilios'],[C,E,'Negocio']][i],px=X0+i*(SW+SG),y=SY+(1-reb(k))*620,g=act*golpe(act?t:0,0,1,1);
  con(()=>{const s=1+act*.02;x.translate(px+SW/2,y+SH);x.scale(s,s);x.translate(-px-SW/2,-y-SH);caja(px,y,SW,SH,c,{r:54,k:14});x.fillStyle=l;x.textAlign='left';x.font='70px Prenzao';x.fillText(n,px+34,y+94)});return y}
K.dibujo=t=>{
  const n=FR.length,fin=IN+n*DF;if(t<TI-.42)return portada(t);if(t>fin)return final_(t-fin);
  const u=t-IN,i=cl(Math.floor(u/DF),0,n-1),v=u-i*DF;fondo(P);
  txt(FR[i],84,170,118,{t:v,a:.1,b:DF-.22,lh:1.05});txt(SB[i],88,400,46,{t:v,a:.55,b:DF-.2,f:'PSans'});
  // los tres lados
  if(u<DF+.4){const o=ent(q(u,DF-.1,DF+.3));[['En la caja',N,C],['WhatsApp',V,C],['prenzao.com',E,C]].forEach(([a,c,l],j)=>{const k=reb(q(u,.5+j*.28,.95+j*.28)),px=X0+j*598,y=520+(1-k)*600+o*700;caja(px,y,572,420,c,{r:58,k:14});x.fillStyle=l;x.textAlign='left';x.font='66px Prenzao';x.fillText(a,px+38,y+92);
    con(()=>{x.beginPath();x.rect(px,y-300,572,700);x.clip();const b=reb(q(u,1.7+j*.35,2.2+j*.35));if(b>0)papel(px+400,y+250+(1-b)*330,1,.05*(j-1))});
    if(j==0){pan(px+150,y+210,190,C,50);pan(px+150,y+280,190,C,50,1)}if(j==1)for(let z=0;z<3;z++)red(px+48,y+180+z*58,[200,230,140][z],36,18,z==2?D:C);if(j==2){red(px+82,y+160,130,220,24,C);red(px+94,y+178,106,150,10,N);pan(px+147,y+222,80,C,20);pan(px+147,y+250,80,C,20,1);red(px+94,y+338,106,26,10,D)}})}
  if(u>DF-.05){const w=u-DF,act=[1,2,3,4,5].indexOf(i);
    for(let j=0;j<4;j++)puesto(j,q(w,.15+j*.1,.6+j*.1),(i==1&&j==0)||(i==2&&j==1)||(i==3&&j==2)||(i==4&&j==3)?1:0,v);
    const Y=SY+300,st=(k,a,b)=>{const c=io(q(w,k,k+.6));return c};
    if(i>1){x.globalAlpha=q(v+(i-2)*9,.2,.6);red(cen(0)-92,SY+190,184,236,20,C);for(let z=0;z<3;z++)red(cen(0)-64,SY+226+z*40,[128,96,112][z],16,8,'#cdb994');x.textAlign='center';x.fillStyle=E;x.font='700 34px PSans';x.fillText('Pagado',cen(0),SY+388);x.globalAlpha=1}
    // cocina: la prensa trabaja
    const pr=i==2?Math.abs(Math.sin(q(v,1.1,3.6)*Math.PI*2)):0,kc=q(w,.7,.9);if(kc>0){x.globalAlpha=kc;const ab=i==2&&v<3.8?64-pr*44:20;pan(cen(1),SY+290-ab-70,270,C,70);pan(cen(1),SY+290+ab,270,C,70,1);if(i==2&&v>.9&&v<3.9){con(()=>{x.beginPath();x.rect(cen(1)-140,SY+150,280,280);x.clip();red(cen(1)-120,SY+290-ab+6,240,Math.max(4,2*ab-12),8,N)});vapor(cen(1),SY+170,t,C,4,.55)}x.globalAlpha=1}
    // domicilios: el camino
    if(kc>0){x.globalAlpha=kc;const a=[[cen(2)-140,SY+410],[cen(2)-60,SY+230],[cen(2)+30,SY+300],[cen(2)+120,SY+300]],bz=k=>[0,1].map(d=>(1-k)**3*a[0][d]+3*(1-k)**2*k*a[1][d]+3*(1-k)*k*k*a[2][d]+k**3*a[3][d]);const r=i==3?q(v,1.5,3.6):i>3?1:0;for(let z=0;z<=16;z++){const[p1,p2]=bz(z/16);x.fillStyle=E;x.globalAlpha=kc*(z/16<=r?1:.3);x.beginPath();x.arc(p1,p2,6,0,7);x.fill()}x.globalAlpha=kc;const[g1,g2]=bz(io(r));gota(cen(2)+120,SY+250-golpe(i==3?v:0,3.6,20,6)*14,110,E);if(i==3&&v>1.5&&v<3.7)pan(g1,g2-34,70,N,30);
      // negocio: suma
      for(let z=0;z<6;z++){const h=[60,84,74,110,130,190][z],kz=z<5?1:i==4?reb(q(v,1.2,1.9)):i>4?1:.12;red(cen(3)-165+z*57,SY+440-h*kz,44,h*kz,12,z==5?N:'#cdb994')}x.globalAlpha=1}
    // el papel viaja por los puestos
    if(i<5){const pos=[[cen(0),Y+20]];const sal0=reb(q(w,.55,.95));
      let px=cen(0)+80,py=Y+10+(1-sal0)*500,s=1,ro=.05,al=1;const salto=(a,b,k)=>{px=mx(a,b,io(k));py=Y+10-Math.sin(Math.PI*k)*250;ro=.05+Math.sin(Math.PI*k)*.12};
      if(i==2){salto(cen(0)+80,cen(1),q(v,.3,.95));al=1-q(v,.9,1.05)}
      if(i==3){const k=q(v,.3,.95);salto(cen(1),cen(2),k);s=mx(.4,1,sal(q(v,.2,.6)));al=q(v,.2,.35)*(1-q(v,.95,1.15))}
      if(i==4){salto(cen(2),cen(3),q(v,.3,.95));s=mx(1,.55,q(v,.7,1.1));al=q(v,.2,.35)*(1-q(v,1,1.2))}
      if(al>0&&sal0>0){x.globalAlpha=al;papel(px,py,s,ro,i==1?q(v,1.6,1.95):1);x.globalAlpha=1}
      if(i==1)con(()=>{pan(cen(0)-120,SY+230,120,C,34);pan(cen(0)-120,SY+272,120,C,34,1)})}
    if(i==5){ // sin señal y de vuelta: los cuatro puestos siguen unidos por su línea
      const k=q(v,.4,1),vuelve=q(v,2.7,3.3);for(let j=0;j<3;j++){const a=cen(j)+SW/2-46,b=a+SG+92;x.lineCap='round';x.lineWidth=16;x.strokeStyle=P;x.beginPath();x.moveTo(a,SY+172);x.lineTo(b,SY+172);x.stroke();x.lineWidth=9;x.strokeStyle=vuelve>0?V:N;x.globalAlpha=vuelve>0?1:.35+.65*(Math.sin(v*9)>0);x.beginPath();x.moveTo(a,SY+172);x.lineTo(mx(a+16,b,vuelve>0?sal(vuelve):.12),SY+172);x.stroke();x.globalAlpha=1}
      for(let j=0;j<4;j++){const kk=reb(q(v,3.1+j*.12,3.5+j*.12));if(kk>0)con(()=>{x.translate(cen(j)+SW/2-62,SY+SH-62);x.scale(kk,kk);x.fillStyle=V;x.beginPath();x.arc(0,0,36,0,7);x.fill();x.strokeStyle=P;x.lineWidth=9;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(-15,1);x.lineTo(-4,13);x.lineTo(16,-11);x.stroke()})}}
  }
  if(t<TI)portada_salida(t);
};
window.DUR=IN+FR.length*DF+TF;window.GUIA={ti:IN,t0:FR.map((_,i)=>IN+i*DF),pasos:FR.map(()=>[DF,false]),fin:IN+FR.length*DF,tono:'naranja',extra:[[IN+1.7,'pop'],[IN+2.05,'pop'],[IN+2.4,'pop'],[IN+DF+1.6,'plancha'],[IN+2*DF+.95,'pop'],[IN+2*DF+1.7,'plancha'],[IN+2*DF+2.95,'plancha'],[IN+3*DF+.95,'pop'],[IN+3*DF+3.6,'camp'],[IN+4*DF+1.2,'camp'],[IN+5*DF+3.1,'camp']]};
