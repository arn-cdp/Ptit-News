// Essai : HTML écrit par l'IA -> contrôles -> PDF. JavaScript coupé, réseau coupé.
import c from '@sparticuz/chromium';import pp from 'puppeteer-core';import fs from 'node:fs';
const photos={p1:'photos/chien.jpg',p2:'photos/tarte.jpg'},leg={p1:'Pepper & la <neige> !',p2:'La tarte n’a pas fait long feu.'};
const esc=t=>t.replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const page=(corps)=>`<!doctype html><meta charset=utf-8><style>@page{size:216mm 303mm;margin:0}*{box-sizing:border-box;margin:0}body{-webkit-print-color-adjust:exact}.page{width:216mm;height:303mm;position:relative;overflow:hidden;break-after:page;background:#acc4ce}</style>`+corps.replace(/\{\{legende:(p\d+)\}\}/g,(_,i)=>`<span data-legende="${i}">${esc(leg[i]??'')}</span>`);
const bon=`<section class=page><img src="https://gazette.local/photo/p1" style="width:216mm;height:180mm;object-fit:cover"><p style="position:absolute;left:18mm;top:200mm;font-size:18pt">{{legende:p1}}</p></section><section class=page><img src="https://gazette.local/photo/p2" style="width:216mm;height:200mm;object-fit:cover"><p style="position:absolute;left:18mm;top:220mm;font-size:18pt">{{legende:p2}}</p></section>`;
const mauvais=`<section class=page><script>document.title='pirate'</script><img src="https://exemple.com/x.png"><p style="position:absolute;left:18mm;top:20mm;font-size:7pt">{{legende:p1}}</p><img src="https://gazette.local/photo/p1" style="position:absolute;left:10mm;top:10mm;width:120mm"></section><section class=page><p style="position:absolute;left:170mm;top:290mm;font-size:20pt;width:80mm">{{legende:p2}}</p></section>`;
const b=await pp.launch({args:await pp.defaultArgs({args:c.args,headless:'shell'}),executablePath:await c.executablePath(),headless:'shell'});
for(const [nom,h] of [['bon',bon],['mauvais',mauvais]]){const p=await b.newPage();await p.setJavaScriptEnabled(false);await p.setRequestInterception(true);const bloq=[];
p.on('request',r=>{const u=r.url(),m=u.match(/^https:\/\/gazette\.local\/photo\/(p\d+)$/);if(m&&photos[m[1]])r.respond({contentType:'image/jpeg',body:fs.readFileSync(photos[m[1]])});else if(u.startsWith('about:')||u.startsWith('data:'))r.continue();else{bloq.push(u);r.abort()}});
await p.setViewport({width:816,height:1145});await p.setContent(page(h),{waitUntil:'load'});
const d=await p.evaluate(()=>{const mm=96/25.4,out=[];document.querySelectorAll('[data-legende]').forEach(e=>{const pg=e.closest('.page'),P=pg.getBoundingClientRect();pg.scrollIntoView();const Q=pg.getBoundingClientRect(),r=e.getBoundingClientRect(),id=e.dataset.legende;
if(r.left-Q.left<10*mm||r.top-Q.top<10*mm||Q.right-r.right<10*mm||Q.bottom-r.bottom<10*mm)out.push(id+': texte hors zone sûre');
if(parseFloat(getComputedStyle(e).fontSize)<12*96/72)out.push(id+': texte trop petit');
const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(t&&!e.contains(t)&&!t.contains(e))out.push(id+': légende cachée')});
const im=[...document.images].map(i=>i.src.split('/').pop());['p1','p2'].forEach(i=>{if(!im.includes(i))out.push(i+': photo absente')});return {titre:document.title,out}});
console.log(nom,JSON.stringify(d),'réseau bloqué:',bloq);
if(nom==='bon'){await p.pdf({path:'moteur.pdf',preferCSSPageSize:true,printBackground:true});const s=await p.$$('.page');await s[1].screenshot({path:'moteur.png'})}
await p.close()}
await b.close();
