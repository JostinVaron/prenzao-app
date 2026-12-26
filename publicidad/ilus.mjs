import { dibujo, MEDIDA } from '/home/claude/prenzao-app/servidor/web/capas.ts'; import fs from 'fs';
const pila=(l,sep=0)=>{let y=0,o='';const it=[];for(const [i,c] of l.entries()){const [h,t]=MEDIDA[c];it.push([c,y]);y+=h-(i<l.length-1?t:0)+(i<l.length-1?sep:0)}for(const [c,q] of it.reverse())o+=`<g transform="translate(0 ${q})">${dibujo(c)}</g>`;return [o,y]};
const guarda=(n,l,sep)=>{const [o,h]=pila(l,sep);fs.writeFileSync(n,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -6 368 ${h+12}" width="736" height="${(h+12)*2}">${o}</svg>`);console.log(n,h)};
guarda('sandwich.svg',['arriba','ajo','bbq','queso','pollo','desmechada','tomate','lechuga','abajo'],0);
guarda('despiece.svg',['arriba','ajo','bbq','queso','pollo','desmechada','tomate','lechuga','abajo'],46);
