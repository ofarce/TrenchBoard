// ================= Effets visuels des capacités (proposition A de la planche animée) =================
// Chaque capacité a une recette : une suite de calques « primitive@cible couleur nombres début-fin ».
// AbilityFx.play(nom, source, cible, options) la joue sur le plateau, en 3D comme en 2D ; les déclencheurs sont dans abilityfx-triggers.js.
// Les effets vivent dans ce module et jamais dans G : ni la sauvegarde, ni le replay, ni les règles n'en dépendent.
const AbilityFx = (() => {
'use strict';
const COL={or:'#ffcf5a',bl:'#f6f1e2',ro:'#f0413f',sa:'#b3121f',ve:'#86d13f',vp:'#cfe58c',vi:'#a866ff',bu:'#5cb8ff',nu:'#5570dd',tu:'#3fd6c4',cu:'#e08a4a',og:'#ff8a2b',rs:'#ff7ac0',gr:'#b9b4a8',br:'#94714c',no:'#0b090f',ac:'#cfd8e2',bi:'#b3a93a',sb:'#dcc28a'};
const DARK=new Set(['no','br','gr','sa','sb']),TAU=Math.PI*2;
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sm=k=>k*k*(3-2*k),out=k=>1-(1-k)*(1-k)*(1-k),bell=k=>Math.sin(Math.PI*cl(k));
const rn=(i,s=0)=>{const v=Math.sin(i*127.1+s*311.7+9.3)*43758.5453;return v-Math.floor(v)};
// --- pictogrammes, dans un carré de -1 à 1
const IC={
 eye:(c)=>{c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(0,-1,1,0);c.quadraticCurveTo(0,1,-1,0);c.stroke();c.beginPath();c.arc(0,0,.34,0,TAU);c.fill()},
 skull:(c)=>{c.beginPath();c.arc(0,-.2,.72,Math.PI*.85,Math.PI*.15);c.lineTo(.4,.8);c.lineTo(-.4,.8);c.closePath();c.fill();cut(c,()=>{c.arc(-.28,-.12,.19,0,TAU);c.moveTo(.47,-.12);c.arc(.28,-.12,.19,0,TAU);c.rect(-.2,.5,.08,.3);c.rect(.1,.5,.08,.3)})},
 cross:(c)=>{c.fillRect(-.13,-1,.26,2);c.fillRect(-.62,-.5,1.24,.26)},
 sword:(c)=>{c.beginPath();c.moveTo(0,-1);c.lineTo(.14,-.75);c.lineTo(.1,.45);c.lineTo(-.1,.45);c.lineTo(-.14,-.75);c.closePath();c.fill();c.fillRect(-.42,.45,.84,.14);c.fillRect(-.07,.55,.14,.45)},
 swords:(c)=>{for(const a of[-.75,.75]){c.save();c.rotate(a);IC.sword(c);c.restore()}},
 hour:(c)=>{c.beginPath();c.moveTo(-.6,-.9);c.lineTo(.6,-.9);c.lineTo(-.6,.9);c.lineTo(.6,.9);c.closePath();c.stroke();c.beginPath();c.moveTo(-.35,.82);c.lineTo(.35,.82);c.lineTo(0,.3);c.closePath();c.fill()},
 heart:(c)=>{c.beginPath();c.moveTo(0,.85);c.bezierCurveTo(-1.5,-.2,-.6,-1.2,0,-.4);c.bezierCurveTo(.6,-1.2,1.5,-.2,0,.85);c.fill()},
 crown:(c)=>{c.beginPath();c.moveTo(-.9,.55);c.lineTo(-.95,-.5);c.lineTo(-.45,0);c.lineTo(0,-.75);c.lineTo(.45,0);c.lineTo(.95,-.5);c.lineTo(.9,.55);c.closePath();c.fill()},
 bell:(c)=>{c.beginPath();c.moveTo(-.8,.6);c.quadraticCurveTo(-.5,.3,-.45,-.3);c.quadraticCurveTo(0,-1.2,.45,-.3);c.quadraticCurveTo(.5,.3,.8,.6);c.closePath();c.fill();c.beginPath();c.arc(0,.75,.17,0,TAU);c.fill()},
 coin:(c)=>{c.beginPath();c.arc(0,0,.8,0,TAU);c.fill();cut(c,()=>{c.rect(-.1,-.45,.2,.9)})},
 book:(c)=>{c.beginPath();c.moveTo(0,-.5);c.quadraticCurveTo(-.5,-.8,-1,-.55);c.lineTo(-1,.55);c.quadraticCurveTo(-.5,.3,0,.6);c.quadraticCurveTo(.5,.3,1,.55);c.lineTo(1,-.55);c.quadraticCurveTo(.5,-.8,0,-.5);c.lineTo(0,.6);c.stroke()},
 mask:(c)=>{c.beginPath();c.moveTo(-.75,-.7);c.quadraticCurveTo(0,-.95,.75,-.7);c.quadraticCurveTo(.8,.5,0,1);c.quadraticCurveTo(-.8,.5,-.75,-.7);c.fill();cut(c,()=>{c.ellipse(-.32,-.2,.2,.1,.2,0,TAU);c.moveTo(.52,-.2);c.ellipse(.32,-.2,.2,.1,-.2,0,TAU);c.moveTo(.3,.4);c.arc(0,.4,.3,0,Math.PI)})},
 wheel:(c)=>{c.beginPath();c.arc(0,0,.85,0,TAU);c.moveTo(.2,0);c.arc(0,0,.2,0,TAU);for(let i=0;i<8;i++){const a=i*TAU/8;c.moveTo(Math.cos(a)*.2,Math.sin(a)*.2);c.lineTo(Math.cos(a)*1.02,Math.sin(a)*1.02)}c.stroke()},
 gear:(c)=>{c.beginPath();for(let i=0;i<32;i++){const r=i%4<2?1:.72,a=i*TAU/32;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath();c.moveTo(.32,0);c.arc(0,0,.32,0,TAU);c.stroke()},
 drop:(c)=>{c.beginPath();c.moveTo(0,-.95);c.bezierCurveTo(.2,-.3,.65,0,.62,.35);c.arc(0,.35,.62,0,Math.PI);c.bezierCurveTo(-.65,0,-.2,-.3,0,-.95);c.fill()},
 flask:(c)=>{c.beginPath();c.moveTo(-.2,-.9);c.lineTo(-.2,-.25);c.lineTo(-.75,.8);c.lineTo(.75,.8);c.lineTo(.2,-.25);c.lineTo(.2,-.9);c.closePath();c.stroke();c.beginPath();c.moveTo(-.42,.2);c.lineTo(-.7,.76);c.lineTo(.7,.76);c.lineTo(.42,.2);c.closePath();c.fill()},
 hand:(c)=>{c.lineCap='round';c.save();c.lineWidth=.26;c.beginPath();[[-.5,-.45],[-.2,-.85],[.12,-.9],[.42,-.65]].forEach(([x,y],i)=>{c.moveTo(-.33+i*.22,.2);c.lineTo(x,y)});c.moveTo(.3,.45);c.lineTo(.8,.02);c.stroke();c.restore();c.beginPath();c.ellipse(0,.45,.46,.5,0,0,TAU);c.fill()},
 seal:(c)=>{for(const o of[0,Math.PI]){c.beginPath();for(let i=0;i<3;i++){const a=o-Math.PI/2+i*TAU/3;c.lineTo(Math.cos(a)*.85,Math.sin(a)*.85)}c.closePath();c.stroke()}c.beginPath();c.arc(0,0,.98,0,TAU);c.stroke()},
 scale:(c)=>{c.beginPath();c.moveTo(0,-.9);c.lineTo(0,.8);c.moveTo(-.4,.85);c.lineTo(.4,.85);c.moveTo(-.8,-.55);c.lineTo(.8,-.55);c.stroke();for(const x of[-.8,.8]){c.beginPath();c.moveTo(x,-.55);c.lineTo(x-.28,.1);c.lineTo(x+.28,.1);c.closePath();c.stroke()}},
 sun:(c)=>{c.beginPath();c.arc(0,0,.45,0,TAU);c.fill();c.beginPath();for(let i=0;i<12;i++){const a=i*TAU/12;c.moveTo(Math.cos(a)*.6,Math.sin(a)*.6);c.lineTo(Math.cos(a),Math.sin(a))}c.stroke()},
 moon:(c)=>{c.beginPath();c.arc(0,0,.85,.6,TAU-.6);c.quadraticCurveTo(-.25,0,.7,.48);c.fill()},
 candle:(c)=>{c.fillRect(-.22,-.1,.44,1);c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.35,-.4,0,-.18);c.quadraticCurveTo(-.35,-.4,0,-1);c.fill()},
 flag:(c)=>{c.fillRect(-.75,-1,.1,2);c.beginPath();c.moveTo(-.65,-.95);c.quadraticCurveTo(-.1,-1.15,.3,-.85);c.quadraticCurveTo(.6,-.65,.95,-.85);c.lineTo(.8,.05);c.quadraticCurveTo(.4,.2,.1,-.02);c.quadraticCurveTo(-.2,-.2,-.65,0);c.closePath();c.fill()},
 die:(c)=>{c.strokeRect(-.7,-.7,1.4,1.4);c.beginPath();for(const[x,y]of[[-.35,-.35],[.35,-.35],[0,0],[-.35,.35],[.35,.35]]){c.moveTo(x+.13,y);c.arc(x,y,.13,0,TAU)}c.fill()},
 scalpel:(c)=>{c.save();c.rotate(.8);c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.3,-.6,.12,-.1);c.lineTo(-.08,-.1);c.closePath();c.fill();c.fillRect(-.08,-.1,.18,1.1);c.restore()},
 note:(c)=>{c.beginPath();c.ellipse(-.35,.6,.34,.24,-.3,0,TAU);c.fill();c.fillRect(-.07,-.9,.1,1.5);c.beginPath();c.moveTo(0,-.9);c.quadraticCurveTo(.6,-.6,.5,0);c.quadraticCurveTo(.3,-.4,0,-.5);c.fill()},
 fang:(c)=>{c.beginPath();c.moveTo(-.5,-.8);c.quadraticCurveTo(0,-.5,.5,-.8);c.quadraticCurveTo(.3,.3,0,1);c.quadraticCurveTo(-.3,.3,-.5,-.8);c.fill()},
 feather:(c)=>{c.beginPath();c.moveTo(-.6,.9);c.quadraticCurveTo(-.7,-.4,.6,-.95);c.quadraticCurveTo(.7,.2,-.6,.9);c.fill()},
 petal:(c)=>{c.beginPath();c.ellipse(0,0,.4,.8,.5,0,TAU);c.fill()},
 shard:(c)=>{c.beginPath();c.moveTo(-.4,-.9);c.lineTo(.5,-.2);c.lineTo(.1,.9);c.closePath();c.fill()},
 lantern:(c)=>{c.beginPath();c.arc(0,-.75,.25,Math.PI,0);c.stroke();c.strokeRect(-.5,-.5,1,1.3);c.beginPath();c.arc(0,.2,.32,0,TAU);c.fill()},
 snake:(c)=>{c.beginPath();c.moveTo(-1,.2);c.bezierCurveTo(-.6,-.7,-.3,-.5,-.1,.1);c.bezierCurveTo(.1,.7,.45,.6,.6,-.1);c.stroke();c.beginPath();c.ellipse(.72,-.28,.28,.17,-.8,0,TAU);c.fill()},
 arrow:(c)=>{c.beginPath();c.moveTo(-1,0);c.lineTo(.5,0);c.stroke();c.beginPath();c.moveTo(1,0);c.lineTo(.35,-.35);c.lineTo(.35,.35);c.closePath();c.fill()},
 wings:(c)=>{for(const s of[-1,1]){c.save();c.scale(s,1);c.beginPath();c.moveTo(.1,.4);c.quadraticCurveTo(.4,-.9,1.3,-.9);c.quadraticCurveTo(1.2,-.3,.95,-.1);c.quadraticCurveTo(.9,.2,.65,.25);c.quadraticCurveTo(.5,.5,.1,.4);c.fill();c.restore()}},
 jar:(c)=>{c.strokeRect(-.55,-.55,1.1,1.45);c.fillRect(-.65,-.85,1.3,.25);c.fillRect(-.5,.1,1,.75)},
 snout:(c)=>{c.beginPath();c.moveTo(-.9,-.7);c.lineTo(-.3,-.3);c.lineTo(.3,-.3);c.lineTo(.9,-.7);c.lineTo(.7,.3);c.lineTo(0,.95);c.lineTo(-.7,.3);c.closePath();c.fill();cut(c,()=>{c.arc(-.3,.1,.13,0,TAU);c.moveTo(.43,.1);c.arc(.3,.1,.13,0,TAU)})},
 fly:(c)=>{c.beginPath();c.ellipse(0,0,.25,.6,0,0,TAU);c.fill();c.globalAlpha*=.55;c.beginPath();c.ellipse(-.5,-.1,.5,.22,.5,0,TAU);c.ellipse(.5,-.1,.5,.22,-.5,0,TAU);c.fill()},
 worm:(c)=>{c.lineCap='round';c.beginPath();c.moveTo(-.8,.4);c.quadraticCurveTo(-.4,-.7,0,0);c.quadraticCurveTo(.4,.7,.8,-.4);c.stroke()},
 fist:(c)=>{c.beginPath();c.roundRect(-.75,-.55,1.5,1.15,.3);c.fill();cut(c,()=>{for(const x of[-.35,0,.35])c.rect(x-.03,-.55,.06,.55)})},
 fin:(c)=>{c.beginPath();c.moveTo(-.8,.6);c.quadraticCurveTo(-.2,-.2,.5,-.9);c.quadraticCurveTo(.3,0,.8,.6);c.closePath();c.fill()},
 brand:(c)=>{c.beginPath();c.arc(0,.1,.55,0,TAU);c.moveTo(-.4,-.3);c.quadraticCurveTo(-.9,-.6,-.7,-1);c.moveTo(.4,-.3);c.quadraticCurveTo(.9,-.6,.7,-1);c.stroke()},
 cage:(c)=>{c.beginPath();c.arc(0,-.2,.7,Math.PI,0);c.lineTo(.7,.9);c.lineTo(-.7,.9);c.closePath();for(const x of[-.35,0,.35]){c.moveTo(x,-.8);c.lineTo(x,.9)}c.stroke()},
 compass:(c)=>{c.beginPath();c.arc(0,0,.9,0,TAU);c.stroke();c.beginPath();c.moveTo(0,-.8);c.lineTo(.2,0);c.lineTo(0,.8);c.lineTo(-.2,0);c.closePath();c.fill()},
 spiral:(c)=>{c.beginPath();for(let i=0;i<60;i++){const a=i*.32,r=i/60;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.stroke()},
 lid:(c)=>{c.beginPath();c.moveTo(-.45,-1);c.lineTo(.45,-1);c.lineTo(.6,-.4);c.lineTo(.35,1);c.lineTo(-.35,1);c.lineTo(-.6,-.4);c.closePath();c.fill()},
 tri:(c)=>{c.beginPath();c.moveTo(0,-.9);c.lineTo(.9,.7);c.lineTo(-.9,.7);c.closePath();c.stroke()},
 shield:(c)=>{c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.5,-.7,.85,-.75);c.quadraticCurveTo(.85,.4,0,1);c.quadraticCurveTo(-.85,.4,-.85,-.75);c.quadraticCurveTo(-.5,-.7,0,-1);c.stroke();c.globalAlpha*=.3;c.fill()},
 nose:(c)=>{c.beginPath();c.moveTo(-1,-.3);c.lineTo(1,0);c.lineTo(-1,.3);c.closePath();c.fill()}
};
function cut(c,f){c.save();c.globalCompositeOperation='source-over';c.fillStyle='rgba(14,10,12,.85)';c.beginPath();f();c.fill();c.restore()}
const win=(l,t,a,b)=>{const w=l.w||[a,b];return(t-w[0])/(w[1]-w[0])};
const MOVES = new Set(['dash','hop','lift','pull','push','fall','stand','fade','appear','blink','grow','shrink','trem','lunge','recoil','spinf','shake']);
const OVER = new Set(['dust','firetrail','glow','ghost','trail','giant','portal']);   // calques « derrière » qui ne sont pas à plat sur le sol
const HOLD = new Set(['fade','shrink','lift','pull','grow']);   // une victime déjà retirée garde une doublure pendant ces mouvements
const REAL = new Set(['dash','fall','stand']);   // déjà joués par la partie elle-même
function parse(s,i){const l={p:'',at:'',c:'bl',n:[],w:null,m:'',i,o:[]};s.split(/\s+/).forEach((q,j)=>{if(j===0){const[a,b]=q.split('@');l.p=a;l.at=b||''}else if(/^[\d.]+-[\d.]+$/.test(q))l.w=q.split('-').map(Number);else if(/^-?[\d.]+$/.test(q))l.n.push(+q);else if(COL[q])l.c=q;else if(IC[q]&&!(q==='drop'&&l.m))l.m=q;else l.o.push(q)});if(!PR[l.p]&&!MOVES.has(l.p))throw Error('primitive inconnue '+l.p);for(const o of l.o)if(!['fix','split','spin','beat','drop','rev','in'].includes(o))throw Error('mot inconnu '+o+' dans '+s);return l}
const el=(S,x,y,r,z=0)=>{const p=S.g(x,y,z);S.c.beginPath();S.c.ellipse(p[0],p[1],Math.max(0,r*S.U),Math.max(0,r*S.U*S.q),0,0,TAU)};
const dot=(c,x,y,r)=>{c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);c.fill()};
const env=(k,a=.15,b=.3)=>sm(cl(k/a))*sm(cl((1-k)/b));
const link=(S,l)=>{const r=l.at==='r',a=r?S.B:S.A,b=r?S.A:S.B,ha=S.FG[r?S.tk:S.sk]*(a.down?.3:.62)+a.z,hb=S.FG[r?S.sk:S.tk]*(b.down?.3:.55)+b.z;return S.duo?[S.g(a.x,a.y,ha),S.g(b.x,b.y,hb)]:[S.g(S.A.x-1.3,S.A.y,1),S.g(S.A.x+1.3,S.A.y,1)]};
const part=(S,l,k,n,f)=>{for(let i=0;i<n;i++){const q=(k*1.5+rn(i,l.i+3))%1;f(i,q)}};
const PR={
 ring:[0,.2,.75,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||1.8)*S.kr;S.c.globalAlpha=1-k;S.c.lineWidth*=1.6;el(S,f.x,f.y,(l.o.includes('in')?1-out(k):out(k))*r+.2);S.c.stroke()}],
 pulse:[0,.1,.95,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||2)*S.kr,n=l.n[1]||3;for(let i=0;i<n;i++){const q=(k*1.6+i/n)%1;S.c.globalAlpha=(1-q)*env(k);el(S,f.x,f.y,q*r+.3);S.c.stroke()}}],
 disc:[0,.1,.9,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||1.3)*S.U,p=S.g(f.x,f.y),c=S.c;c.globalAlpha=env(k)*.75;c.shadowBlur=0;c.translate(p[0],p[1]);c.scale(1,S.q);const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,COL[l.c]);g.addColorStop(1,COL[l.c]+'00');c.fillStyle=g;dot(c,0,0,r)}],
 zone:[0,.05,.97,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||2.2)*S.kr,c=S.c;c.globalAlpha=env(k,.2,.2);c.setLineDash([S.U*.22,S.U*.14]);c.lineDashOffset=-S.t*S.U*1.4;el(S,f.x,f.y,r);c.stroke();c.globalAlpha*=.14;c.fill()}],
 rune:[0,.08,.92,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||1.3)*S.U,n=l.n[1]||5,p=S.g(f.x,f.y),c=S.c,a=S.t*1.6*(l.o.includes('rev')?-1:1);c.globalAlpha=env(k);c.translate(p[0],p[1]);c.scale(1,S.q);c.rotate(a);const e=sm(cl(k*4));c.beginPath();c.arc(0,0,r,0,TAU*e);c.stroke();c.beginPath();c.arc(0,0,r*.8,0,TAU*e);c.stroke();c.beginPath();const st=n>4?2:1;for(let i=0;i<=n;i++){const b=i*st*TAU/n;c.lineTo(Math.cos(b)*r*.8,Math.sin(b)*r*.8)}if(n===6){c.moveTo(Math.cos(TAU/6)*r*.8,Math.sin(TAU/6)*r*.8);for(let i=0;i<=3;i++){const b=TAU/6+i*TAU/3;c.lineTo(Math.cos(b)*r*.8,Math.sin(b)*r*.8)}}c.stroke()}],
 seal:[0,.08,.95,(S,l,k)=>{const f=S.who(l),p=S.g(f.x,f.y),c=S.c,q=l.o.includes('split')?cl((k-.55)*3):0;c.globalAlpha=env(k);c.translate(p[0],p[1]);c.scale(1,S.q);S.ic(l.m||'seal',-q*S.U*.3,0,(l.n[0]||1.2)*S.U*(.6+.4*out(cl(k*4))),l.o.includes('spin')?S.t*2.5:0)}],
 crack:[0,.4,.98,(S,l,k)=>{const f=S.who(l),r=l.n[0]||1.6,n=l.n[1]||8,c=S.c,e=out(cl(k*4));c.globalAlpha=cl((1-k)*3);for(let i=0;i<n;i++){const a=i*TAU/n+rn(i,5)*.5;c.beginPath();let x=f.x,y=f.y;c.moveTo(...S.g(x,y));for(let j=1;j<=4;j++){const d=r*e*j/4*(.7+.5*rn(i,7));const b=a+(rn(i*5+j,8)-.5)*.5;c.lineTo(...S.g(f.x+Math.cos(b)*d,f.y+Math.sin(b)*d))}c.stroke()}}],
 rift:[0,.2,.98,(S,l,k)=>{const c=S.c,a=S.A.x+.4,b=S.duo?S.B.x+.9:S.A.x+4,e=out(cl(k*3)),w=(l.n[0]||.3)*sm(cl((1-k)*3));c.beginPath();const N=14;for(let i=0;i<=N;i++)c.lineTo(...S.g(mix(a,b,i/N*e),(rn(i,4)-.5)*.35-w*Math.sin(Math.PI*i/N)));for(let i=N;i>=0;i--)c.lineTo(...S.g(mix(a,b,i/N*e),(rn(i,4)-.5)*.35+w*Math.sin(Math.PI*i/N)));c.closePath();c.fill();c.strokeStyle=COL[l.c==='no'?'ro':l.c];c.stroke()}],
 dust:[0,.35,.85,(S,l,k)=>{const f=S.who(l),r=l.n[0]||1.5,c=S.c;c.shadowBlur=0;for(let i=0;i<16;i++){const a=i*TAU/16+rn(i)*.4,d=(.4+out(k)*r*(.7+.4*rn(i,2))),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,.12+k*.35*rn(i,3));c.globalAlpha=(1-k)*.38;dot(c,p[0],p[1],S.U*(.14+.28*k))}}],
 scorch:[0,.45,.99,(S,l,k)=>{const f=S.who(l),p=S.g(f.x,f.y),r=(l.n[0]||1)*S.U,c=S.c;c.globalAlpha=sm(cl(k*8))*cl((1-k)*5)*.8;c.translate(p[0],p[1]);c.scale(1,S.q);const g=c.createRadialGradient(0,0,r*.2,0,0,r);g.addColorStop(0,'#050304');g.addColorStop(1,'rgba(5,3,4,0)');c.fillStyle=g;dot(c,0,0,r)}],
 pool:[0,.35,.97,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||1.1)*out(cl(k*2)),c=S.c;c.globalAlpha=cl((1-k)*4)*.75;c.beginPath();for(let i=0;i<=24;i++){const a=i*TAU/24,d=r*(.82+.18*Math.sin(a*3+l.i)+.1*Math.sin(a*5));c.lineTo(...S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d))}c.fill()}],
 prints:[0,.15,.95,(S,l,k)=>{const c=S.c,n=Math.max(4,Math.round(S.len/.6));for(let i=0;i<n;i++){const d=S.len*i/n;if(d>S.head-.2)continue;c.globalAlpha=cl((1-k)*2)*.9;const p=S.g(...S.P(d,i%2?.28:-.28));c.beginPath();c.ellipse(p[0],p[1],S.U*.14,S.U*.14*S.q,0,0,TAU);c.fill();const a=S.P(d+.17,i%2?.28:-.28);for(const o of[-.1,0,.1]){const q=S.g(a[0],a[1]+o);dot(c,q[0],q[1],S.U*.045)}}}],
 skid:[0,.15,.9,(S,l,k)=>{const c=S.c,n=l.n[0]||5;c.globalAlpha=cl((1-k)*1.7);for(let i=0;i<n;i++){const y=(i-(n-1)/2)*.2,a=S.len*cl(k*1.2-.35+rn(i)*.2),b=S.head-.2;if(b<=a)continue;c.beginPath();for(let j=0;j<=12;j++)c.lineTo(...S.g(...S.P(mix(a,b,j/12),y)));c.stroke()}}],
 firetrail:[2,.15,.97,(S,l,k)=>{const c=S.c,n=Math.min(44,Math.max(10,Math.round(S.len*3.5)));for(let i=0;i<n;i++){const d=S.len*i/n;if(d>S.head)continue;const h=(.25+.35*rn(i,2))*(1+.4*Math.sin(S.t*60+i*2))*cl((1-k)*2.4),p=S.g(...S.P(d,(rn(i)-.5)*.3));c.globalAlpha=.75;c.beginPath();c.moveTo(p[0]-S.U*.1,p[1]);c.quadraticCurveTo(p[0],p[1]-h*S.U*1.2,p[0]+S.U*.04,p[1]-h*S.U*1.5);c.quadraticCurveTo(p[0]+S.U*.1,p[1]-h*S.U*.5,p[0]+S.U*.1,p[1]);c.fill()}}],
 verse:[0,.1,.92,(S,l,k)=>{const f=S.who(l),r=(l.n[0]||1.5)*S.U,p=S.g(f.x,f.y),c=S.c,n=26;c.globalAlpha=env(k);c.translate(p[0],p[1]);c.scale(1,S.q);c.rotate(S.t*1.4*(l.o.includes('rev')?-1:1));for(let i=0;i<n;i++){c.save();c.rotate(i*TAU/n);c.translate(0,-r);glyph(c,i,S.U*.13);c.restore()}}],
 map:[0,.1,.95,(S,l,k)=>{const c=S.c,e=out(cl(k*1.8));c.globalAlpha=env(k)*.85;c.lineWidth=S.U*.035;for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(...S.g(-2.8*e,i*.8));c.lineTo(...S.g(2.8*e,i*.8));c.moveTo(...S.g(i*.8,-2.8*e));c.lineTo(...S.g(i*.8,2.8*e));c.stroke()}}],
 mist:[2,.05,.97,(S,l,k)=>{const f=S.who(l),c=S.c,r=(l.n[0]||1.6)*S.kr,n=Math.min(60,Math.round(16*S.kr*S.kr));c.shadowBlur=0;for(let i=0;i<n;i++){const a=rn(i)*TAU+S.t*(i%2?1.2:-1),d=r*Math.sqrt(rn(i,2)),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,.2+.35*rn(i,4));c.globalAlpha=env(k)*.13;dot(c,p[0],p[1],S.U*(.4+.35*rn(i,5)))}}],
 vortex:[0,.15,.9,(S,l,k)=>{const f=S.who(l),c=S.c,r=l.n[0]||1.8;for(let j=0;j<5;j++){c.globalAlpha=env(k)*.85;c.beginPath();for(let i=0;i<=22;i++){const q=i/22,a=j*TAU/5+q*3.4+S.t*9*(l.o.includes('rev')?-1:1),d=r*(1-q)*(1-.25*k);c.lineTo(...S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d))}c.stroke()}}],
 spikes:[2,.35,.9,(S,l,k)=>{const f=S.who(l),c=S.c,r=l.n[0]||1,n=l.n[1]||9,h=out(cl(k*4))*sm(cl((1-k)*4));c.shadowBlur*=.5;for(let i=0;i<n;i++){const a=i*TAU/n+.2,p=S.g(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r),z=h*(.7+.5*rn(i,3))*S.U;c.globalAlpha=.9;c.beginPath();c.moveTo(p[0]-S.U*.1,p[1]);c.lineTo(p[0]+Math.cos(a)*-.22*z,p[1]-z);c.lineTo(p[0]+S.U*.1,p[1]);c.fill()}}],
 halo:[2,.15,.95,(S,l,k)=>{const f=S.who(l),p=S.g(f.x,f.y,f.z+S.hgt(l)+.28),c=S.c;c.globalAlpha=env(k);c.lineWidth*=1.5;c.beginPath();c.ellipse(p[0],p[1],S.U*(l.n[0]||.42),S.U*(l.n[0]||.42)*(.15+.6*S.q),0,0,TAU);c.stroke()}],
 glow:[0,.1,.92,(S,l,k)=>{const f=S.who(l),a=env(k)*(.8+.2*Math.sin(S.t*40)),c=S.c,h=S.hgt(l),p=S.g(f.x,f.y,f.z+h*.5),r=S.U*(h*.45+.55);S.sil(f,0,COL[l.c],a,0,0,1.06,{rim:1});c.shadowBlur=0;c.globalAlpha=a*.34;const g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,COL[l.c]);g.addColorStop(1,COL[l.c]+'00');c.fillStyle=g;dot(c,p[0],p[1],r)}],
 skin:[2,.1,.92,(S,l,k)=>{const f=S.who(l),q=l.at==='t'?S.tk:S.sk;S.sil(f,q,COL[l.c],env(k)*(l.n[0]||.5),.15)}],
 sheen:[2,.35,.6,(S,l,k)=>{S.sil(S.who(l),0,COL[l.c],.95,0,0,1.01,{band:mix(-.2,1.15,k)})}],
 ghost:[0,.1,.9,(S,l,k)=>{const f=S.who(l),q=l.at==='t'?S.tk:S.sk,n=l.n[0]||3,d=(l.n[1]||.5)*env(k,.3,.4);for(let i=n;i>0;i--)for(const s of l.o.includes('split')?[-1,1]:[-1])S.sil(f,q,COL[l.c],env(k)*.42*(1-(i-1)/(n+1)),.2,s*i*d)}],
 trail:[0,.15,.85,(S,l,k)=>{const n=l.n[0]||4;for(let i=0;i<n;i++){const d=S.len*i/n;if(d>S.head-.25)continue;const p=S.P(d);S.sil({...S.A,x:p[0],y:p[1],z:0},0,COL[l.c],cl((1-k)*1.6)*(.2+.35*i/n),0,0,1)}}],
 giant:[0,.15,.92,(S,l,k)=>{const f=S.who(l),q=l.at==='t'?S.tk:S.sk;S.sil({...f,rot:0},q,COL[l.c],env(k)*.42,.5,0,1+((l.n[0]||1.7)-1)*out(cl(k*2)))}],
 shell:[2,.2,.85,(S,l,k)=>{const f=S.who(l),h=S.hgt(l),p=S.g(f.x,f.y,f.z+h*.48),c=S.c,r=(l.n[0]||1)*S.U*(h*.36+.45),q=l.o.includes('split')?cl((k-.6)*3):0;c.globalAlpha=env(k)*(1-q);for(const s of q?[-1,1]:[0]){c.save();c.translate(p[0]+s*q*S.U*.6,p[1]);c.beginPath();c.ellipse(0,0,r,r*1.05,0,s<0?Math.PI/2:s>0?-Math.PI/2:0,s<0?Math.PI*1.5:s>0?Math.PI/2:TAU);c.stroke();const a=c.globalAlpha;c.globalAlpha=a*.16;c.fill();c.restore()}}],
 wall:[2,.2,.85,(S,l,k)=>{const f=S.who(l),c=S.c,x=l.at==='t'?f.x-.95:f.x+(l.at==='m'?0:.95),h=(l.n[0]||1.9)*out(cl(k*4)),a=S.g(x,-.9),b=S.g(x,.9);c.globalAlpha=env(k)*.85;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(b[0],b[1]-h*S.U);c.lineTo(a[0],a[1]-h*S.U);c.closePath();c.stroke();c.globalAlpha*=.25;c.fill()}],
 up:[2,.12,.92,(S,l,k)=>{const f=S.who(l),n=l.n[0]||14,h=l.n[1]||2.2,c=S.c;part(S,l,k,n,(i,q)=>{const a=rn(i,7)*TAU,r=.2+.55*rn(i,8),p=S.g(f.x+Math.cos(a)*r+Math.sin(q*6+i)*.08,f.y+Math.sin(a)*r,f.z+q*h);c.globalAlpha=bell(q)*env(k);l.m?S.ic(l.m,p[0],p[1],S.U*.15,rn(i)*.8-.4):dot(c,p[0],p[1],S.U*(.03+.05*rn(i,9)))})}],
 fallp:[2,.1,.92,(S,l,k)=>{const f=S.who(l),n=l.n[0]||14,r=l.n[1]||1,c=S.c;part(S,l,k,n,(i,q)=>{const a=rn(i,7)*TAU,d=r*Math.sqrt(rn(i,8)),e=cl(q*1.25),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,3.3*(1-e*e));c.globalAlpha=sm(cl(q*6))*sm(cl((1-q)*5))*env(k);l.m?S.ic(l.m,p[0],p[1],S.U*.17,q*7+i):dot(c,p[0],p[1],S.U*(.035+.05*rn(i,9)))})}],
 swarm:[2,.05,.97,(S,l,k)=>{const f=S.who(l),n=l.n[0]||26,r=l.n[1]||.95,h=S.hgt(l),c=S.c;c.shadowBlur*=.3;for(let i=0;i<n;i++){const a=rn(i)*TAU+S.t*TAU*(i%2?1:2)*(i%3?1:-1),z=h*(.25+.8*rn(i,3))+Math.sin(S.t*TAU*3+i)*.12,d=r*(.6+.5*rn(i,4)),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,z+f.z);c.globalAlpha=env(k);if(l.c==='no'){c.fillStyle='#d9dccf';c.globalAlpha*=.75;c.fillRect(p[0]-S.U*.1,p[1]-S.U*.065,S.U*.2,S.U*.035);c.fillStyle=COL.no;c.globalAlpha=env(k)}dot(c,p[0],p[1],S.U*.055);if(l.c!=='no'){c.globalAlpha*=.4;c.fillRect(p[0]-S.U*.08,p[1]-S.U*.05,S.U*.16,S.U*.02)}}}],
 orbit:[2,.08,.94,(S,l,k)=>{const f=S.who(l),n=l.n[0]||4,r=(l.n[1]||.95),h=S.hgt(l)*.55,c=S.c;for(let i=0;i<n;i++){const a=i*TAU/n+S.t*TAU,p=S.g(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,h+f.z+Math.sin(a*2)*.1);c.globalAlpha=env(k)*(Math.sin(a)>0?1:.45);l.m?S.ic(l.m,p[0],p[1],S.U*.24,0):dot(c,p[0],p[1],S.U*.11)}}],
 smoke:[2,.2,.95,(S,l,k)=>{const f=S.who(l),n=l.n[0]||12,c=S.c;c.shadowBlur=0;part(S,l,k,n,(i,q)=>{const p=S.g(f.x+(rn(i,2)-.5)*.8+Math.sin(q*4+i)*.2,(rn(i,5)-.5)*.6,f.z+q*(l.n[1]||2.4));c.globalAlpha=bell(q)*env(k)*.34;dot(c,p[0],p[1],S.U*(.15+.4*q))})}],
 flame:[2,.12,.93,(S,l,k)=>{const f=S.who(l),n=Math.round((l.n[0]||10)*1.6),h=l.n[1]||1,r=S.BASE[l.at==='t'?S.tk:S.sk]+.1,c=S.c,dk=l.c==='no';c.shadowBlur*=.6;for(let i=0;i<n;i++){const a=i*TAU/n+rn(i)*.5,p=S.g(f.x+Math.cos(a)*r*(.7+.3*rn(i,6)),f.y+Math.sin(a)*r*(.7+.3*rn(i,6)),f.z),z=h*S.U*(.45+.75*rn(i,2))*(1+.25*Math.sin(S.t*80+i*3)),w=S.U*(.12+.09*rn(i,4)),sw=Math.sin(S.t*50+i*1.7)*w*.9,g=c.createLinearGradient(0,p[1],0,p[1]-z);g.addColorStop(0,COL[l.c]+(dk?'ee':'aa'));g.addColorStop(.45,COL[l.c]+(dk?'bb':'66'));g.addColorStop(1,COL[l.c]+'00');c.fillStyle=g;c.globalAlpha=env(k)*(dk?.9:.75);c.beginPath();c.moveTo(p[0]-w*.6,p[1]);c.bezierCurveTo(p[0]-w*1.5,p[1]-z*.35,p[0]-w*.2+sw*.4,p[1]-z*.6,p[0]+sw,p[1]-z);c.bezierCurveTo(p[0]+w*.5+sw*.4,p[1]-z*.6,p[0]+w*1.5,p[1]-z*.3,p[0]+w*.6,p[1]);c.closePath();c.fill()}}],
 icon:[2,.15,.9,(S,l,k)=>{const f=S.who(l),s=(l.n[0]||.55)*S.U,h=l.n[1]!==undefined?l.n[1]:S.hgt(l)+.75,c=S.c;let z=h+f.z,q=0,e=.55+.45*out(cl(k*5)),r=0;if(l.o.includes('drop'))z+=2.4*(1-out(cl(k*3)));if(!l.o.includes('fix')&&!l.o.includes('drop'))z+=k*.18;if(l.o.includes('beat'))e*=1+.22*Math.max(0,Math.sin(k*TAU*3));if(l.o.includes('spin'))r=k*TAU*1.5;if(l.o.includes('split'))q=cl((k-.55)*2.6);const p=S.g(f.x,f.y,z);if(!l.o.includes('drop')||k>.33)p[1]=Math.max(p[1],s*1.2);c.globalAlpha=env(k,.12,.3);if(q){for(const d of[-1,1]){c.save();c.beginPath();c.rect(d<0?p[0]-s*2:p[0],p[1]-s*2,s*2,s*4);c.translate(d*q*S.U*.35,q*q*S.U*.5);c.clip();S.ic(l.m,p[0],p[1],s*e,r);c.restore()}}else S.ic(l.m||'eye',p[0],p[1],s*e,r)}],
 wings:[2,.15,.92,(S,l,k)=>{const f=S.who(l),h=S.hgt(l)*.72,p=S.g(f.x,f.y,h+f.z),c=S.c,b=.75+.25*Math.sin(S.t*TAU*(l.n[1]||3));c.globalAlpha=env(k)*.8;c.translate(p[0],p[1]);c.scale(S.U*(l.n[0]||1.15),S.U*(l.n[0]||1.15)*b);c.lineWidth=.1;IC.wings(c)}],
 claws:[2,.4,.72,(S,l,k)=>{const f=S.who(l),n=l.n[0]||3,c=S.c,h=S.hgt(l)*.55,s=l.n[1]||1,dir=l.o.includes('rev')?-1:1;for(let i=0;i<n;i++){const q=cl(k*1.9-i*.1);if(q<=0)continue;const o=(i-(n-1)/2)*.27*s,p=S.g(f.x,f.y,h+f.z);c.globalAlpha=cl((1-k)*2);c.lineWidth=S.U*.13*(1-k*.5);c.beginPath();for(let j=0;j<=10;j++){const u=j/10*q;c.lineTo(p[0]+dir*S.U*s*(-.6+1.2*u+o*.7),p[1]+S.U*s*(-.65+1.3*u-.35*Math.sin(Math.PI*u))+o*S.U*.3)}c.stroke()}}],
 slash:[2,.4,.75,(S,l,k)=>{const f=S.who(l),c=S.c,p=S.g(f.x,f.y,S.hgt(l)*.5+f.z),r=(l.n[0]||1.15)*S.U,d=l.o.includes('rev')?-1:1,q=out(cl(k*2));c.globalAlpha=cl((1-k)*1.8);c.translate(p[0],p[1]);c.scale(d,.62);c.rotate(-.5+(l.n[1]||0));c.beginPath();c.arc(0,0,r,-2.3,-2.3+3.6*q);c.arc(r*.1,r*.08,r*.82,-2.3+3.6*q,-2.3,true);c.closePath();c.fill()}],
 stab:[2,.4,.7,(S,l,k)=>{const c=S.c,f=S.who(l),n=l.n[0]||1,h=S.hgt(l)*.55;for(let i=0;i<n;i++){const q=cl(k*(1+n*.5)-i*.5);if(q<=0||q>=1)continue;const z=h+(i%2?.25:-.1),x=f.x-mix(2.2,.05,out(q)),a=S.g(x+.25,f.y,z),b=S.g(x-.9,f.y,z),v=Math.atan2(a[1]-b[1],a[0]-b[0])+Math.PI/2,w=S.U*.08;c.globalAlpha=cl((1-q)*2);c.beginPath();c.moveTo(...a);c.lineTo(b[0]+Math.cos(v)*w,b[1]+Math.sin(v)*w);c.lineTo(b[0]-Math.cos(v)*w,b[1]-Math.sin(v)*w);c.closePath();c.fill()}}],
 smash:[2,.35,.65,(S,l,k)=>{const f=S.who(l),c=S.c,s=(l.n[0]||.6)*S.U,e=cl(k*2.2),p=S.g(f.x,f.y,S.hgt(l)*.6+2.2*(1-e*e));c.globalAlpha=cl((1-k)*2.2);S.ic(l.m||'fist',p[0],p[1],s,0)}],
 jaw:[2,.3,.75,(S,l,k)=>{const f=S.who(l),c=S.c,r=(l.n[0]||1.1)*S.U,p=S.g(f.x,f.y,S.hgt(l)*.5),g=mix(1.15,.02,sm(cl(k*2.4))),n=6;c.globalAlpha=cl(k*6)*cl((1-k)*2.6);for(const d of[-1,1]){const Y=u=>p[1]+d*(g*r+r*(.62-.34*(2*u-1)*(2*u-1)));c.lineWidth=S.U*.09;c.beginPath();for(let i=0;i<=16;i++)c.lineTo(p[0]-r+2*r*i/16,Y(i/16));c.stroke();for(let i=0;i<n;i++){const u=(i+.5)/n,w=r/n*.78,h=r*(i===1||i===n-2?.72:.48),x=p[0]-r+2*r*u;c.beginPath();c.moveTo(x-w,Y(u));c.quadraticCurveTo(x-w*.3,Y(u)-d*h*.6,x,Y(u)-d*h);c.quadraticCurveTo(x+w*.3,Y(u)-d*h*.6,x+w,Y(u));c.fill()}}}],
 burst:[2,.45,.75,(S,l,k)=>{const f=S.who(l),c=S.c,p=S.g(f.x,f.y,(l.n[2]!==undefined?l.n[2]:S.hgt(l)*.5)+f.z),r=(l.n[0]||1.3)*S.U,n=l.n[1]||12;c.globalAlpha=1-k;for(let i=0;i<n;i++){const a=i*TAU/n+rn(i)*.3,q=out(k),x=Math.cos(a),y=Math.sin(a),e=r*(.6+.5*rn(i,2));if(l.m)S.ic(l.m,p[0]+x*e*q,p[1]+y*e*q+k*k*S.U*.5,S.U*.16,i+k*5);else{c.beginPath();c.moveTo(p[0]+x*e*q*.45,p[1]+y*e*q*.45);c.lineTo(p[0]+x*e*q,p[1]+y*e*q);c.stroke()}}}],
 flash:[2,.43,.58,(S,l,k)=>{const f=S.who(l),c=S.c,p=S.g(f.x,f.y,(l.n[1]!==undefined?l.n[1]:S.hgt(l)*.5)+f.z),r=(l.n[0]||1.1)*S.U*(.5+.5*out(k));const g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,'#fffdf0');g.addColorStop(.35,COL[l.c]);g.addColorStop(1,COL[l.c]+'00');c.globalAlpha=1-k;c.shadowBlur=0;c.fillStyle=g;dot(c,p[0],p[1],r)}],
 blast:[2,.45,.92,(S,l,k)=>{const f=S.who(l),c=S.c,r=l.n[0]||1.4;c.shadowBlur=0;for(let i=0;i<18;i++){const a=rn(i)*TAU,e=out(k),d=r*e*(.3+.7*rn(i,2)),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d*.6,.2+e*(.4+1.5*rn(i,3))*r*.8);c.globalAlpha=cl((1-k)*1.6)*.4;c.globalCompositeOperation=k<.35&&!DARK.has(l.c)?'lighter':'source-over';c.fillStyle=k<.3?COL[l.c]:i%3?mixc(COL[l.c],'#2a2422',cl((k-.2)*1.7)):'#3a322d';dot(c,p[0],p[1],S.U*(.2+.45*e)*r*.7)}}],
 geyser:[2,.42,.9,(S,l,k)=>{const f=S.who(l),c=S.c,h=l.n[0]||2.6;for(let i=0;i<30;i++){const q=cl(k*1.5-rn(i)*.3);if(q<=0||q>=1)continue;const a=rn(i,2)*TAU,d=q*(.2+.9*rn(i,3)),p=S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,h*(.5+.6*rn(i,4))*4*q*(1-q));c.globalAlpha=cl((1-q)*2);dot(c,p[0],p[1],S.U*(.05+.09*rn(i,5)))}}],
 spark:[2,.42,.8,(S,l,k)=>{const f=S.who(l),c=S.c,n=l.n[0]||14,h=l.n[1]!==undefined?l.n[1]:S.hgt(l)*.5,o=S.g(f.x,f.y,f.z);for(let i=0;i<n;i++){const a=-Math.PI*(rn(i)*1.2-.1),v=.7+1.3*rn(i,2),x=Math.cos(a)*v*k,z=h-Math.sin(a)*v*k-1.8*k*k,z2=h-Math.sin(a)*v*k*.88-1.5*k*k;c.globalAlpha=1-k;c.lineWidth=S.U*.04;c.beginPath();c.moveTo(o[0]+x*.88*S.U,o[1]-Math.max(0,z2)*S.U);c.lineTo(o[0]+x*S.U,o[1]-Math.max(0,z)*S.U);c.stroke()}}],
 blood:[2,.42,.85,(S,l,k)=>{const f=S.who(l),c=S.c,n=l.n[0]||16,h=S.hgt(l)*.55,o=S.g(f.x,f.y,0);c.shadowBlur=0;for(let i=0;i<n;i++){const a=(rn(i)-.5)*2.6,v=.6+1.2*rn(i,2);c.globalAlpha=cl((1-k)*2.5);dot(c,o[0]+a*v*k*S.U,o[1]+((rn(i,3)-.5)*k*S.q-Math.max(0,h+v*1.4*k-3.4*k*k))*S.U,S.U*(.04+.07*rn(i,4)))}}],
 beam:[2,.25,.8,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,e=out(cl(k*3)),w=(l.n[0]||.12)*S.U*(.8+.2*Math.sin(S.t*90));c.globalAlpha=cl((1-k)*3);const x=mix(a[0],b[0],e),y=mix(a[1],b[1],e);c.lineWidth=w*2;c.beginPath();c.moveTo(...a);c.lineTo(x,y);c.stroke();c.strokeStyle='#fffdf2';c.lineWidth=w*.7;if(l.c!=='no')c.stroke()}],
 bolt:[2,.35,.7,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,n=l.n[0]||2,s=Math.floor(k*7);for(let j=0;j<n;j++){c.globalAlpha=cl((1-k)*2)*(j?.5:1);c.lineWidth=S.U*(j?.03:.07);c.beginPath();for(let i=0;i<=9;i++){const u=i/9,o=i&&i<9?(rn(i*7+s*13,j+l.i)-.5)*S.U*.75:0;c.lineTo(mix(a[0],b[0],u),mix(a[1],b[1],u)+o)}c.stroke()}}],
 sky:[2,.4,.65,(S,l,k)=>{const f=S.who(l),c=S.c,p=S.g(f.x,f.y,S.hgt(l)*.6),s=Math.floor(k*6);c.globalAlpha=cl((1-k)*2);c.lineWidth=S.U*.08;c.beginPath();for(let i=0;i<=8;i++){const u=i/8;c.lineTo(p[0]+(i<8?(rn(i*3+s*17,l.i)-.5)*S.U*.8:0),mix(p[1]-S.U*6,p[1],u))}c.stroke()}],
 wave:[2,.2,.85,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,n=l.n[0]||1,e=out(cl(k*2.5));c.globalAlpha=cl((1-k)*3);for(let j=0;j<n;j++){c.lineWidth=S.U*(l.n[1]||.07);c.beginPath();for(let i=0;i<=24;i++){const u=i/24*e,o=Math.sin(u*9+S.t*22+j*2)*S.U*.22*Math.sin(Math.PI*u)+(j-(n-1)/2)*S.U*.22*Math.sin(Math.PI*u);c.lineTo(mix(a[0],b[0],u),mix(a[1],b[1],u)+o)}c.stroke()}}],
 chain:[2,.2,.88,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,n=13,e=out(cl(k*2.5)),q=l.o.includes('split')?cl((k-.5)*3):0;c.lineWidth=S.U*.05;for(let i=0;i<=n;i++){const u=i/n;if(u>e)break;const d=u<.5?-q:q,sag=Math.sin(Math.PI*u)*S.U*.3*(1-cl(k*2));c.globalAlpha=cl((1-k)*3);c.save();c.translate(mix(a[0],b[0],u)+d*S.U*.3,mix(a[1],b[1],u)+sag+q*q*S.U*(.4+rn(i)));c.rotate(q*3*rn(i));c.beginPath();c.ellipse(0,0,S.U*.15,S.U*(i%2?.03:.08),0,0,TAU);c.stroke();c.restore()}}],
 strings:[2,.15,.9,(S,l,k)=>{const f=S.who(l),c=S.c,n=l.n[0]||3,h=S.hgt(l);c.globalAlpha=env(k);c.lineWidth=S.U*.03;for(let i=0;i<n;i++){const p=S.g(f.x+(i-(n-1)/2)*.35,f.y,h*.8+f.z);c.beginPath();c.moveTo(p[0]+(i-(n-1)/2)*S.U*.25,p[1]-S.U*8);c.lineTo(...p);c.stroke()}}],
 proj:[2,.15,.5,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,h=(l.n[1]!==undefined?l.n[1]:.9)*S.U*Math.max(1,S.dist/6),s=(l.n[0]||.2)*S.U,P=u=>[mix(a[0],b[0],u),mix(a[1],b[1],u)-Math.sin(Math.PI*u)*h];for(let i=9;i>0;i--){const u=k-i*.028;if(u<0)continue;c.globalAlpha=.32*(1-i/10);dot(c,...P(u),s*(1-i/13)*.7)}const p=P(k),q=P(Math.min(1,k+.02));c.globalAlpha=1;l.m?S.ic(l.m,p[0],p[1],s*1.5,l.o.includes('spin')?k*14:Math.atan2(q[1]-p[1],q[0]-p[0])):dot(c,p[0],p[1],s)}],
 flow:[2,.15,.85,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,n=l.n[0]||16;for(let i=0;i<n;i++){const q=cl(k*1.7-rn(i,l.i)*.7);if(q<=0||q>=1)continue;const u=sm(q),x=mix(a[0],b[0],u),y=mix(a[1],b[1],u)-Math.sin(Math.PI*u)*S.U*(rn(i,2)-.35)*1.3;c.globalAlpha=bell(q);l.m?S.ic(l.m,x,y,S.U*(l.n[1]||.16),q*4+i):dot(c,x,y,S.U*(.04+.06*rn(i,3)))}}],
 ribbon:[2,.12,.88,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,n=22,e=out(cl(k*2.2));for(let i=0;i<n;i++){const u=i/(n-1);if(u>e)break;c.globalAlpha=cl((1-k)*3);c.save();c.translate(mix(a[0],b[0],u),mix(a[1],b[1],u)-Math.sin(Math.PI*u)*S.U*.7+Math.sin(u*10+S.t*16)*S.U*.1);glyph(c,i+3,S.U*.13);c.restore()}}],
 cone:[2,.3,.8,(S,l,k)=>{const c=S.c,s=S.A,len=Math.max(l.n[0]||4,Math.min(S.dist,9)),n=l.n[1]||4,h=S.FG.A*.6;for(let i=0;i<n;i++){const q=k*1.3+i/n*.5;if(q>1)continue;const p=S.g(s.x+.3+len*q,s.y,h*(1-.3*q)),r=S.U*(.15+.75*q);c.globalAlpha=(1-q)*cl(k*6);c.beginPath();c.ellipse(p[0],p[1],r*.4,r,S.ang,-1.4,1.4);c.stroke()}}],
 spray:[2,.25,.85,(S,l,k)=>{const c=S.c,s=S.A,d=1,len=l.n[0]||4.2,h=S.FG[S.sk]*.65;c.shadowBlur*=.5;const L=Math.max(len,Math.min(S.dist+.6,9));for(let i=0;i<90;i++){const q=(k*2.2+rn(i))%1,sp=(rn(i,2)-.5);const p=S.g(s.x+d*(.35+L*q),sp*q*1.5,Math.max(.05,h+sp*.4*q-q*q*h*.95));c.globalAlpha=env(k)*(1-q*.6)*.8;dot(c,p[0],p[1],S.U*(.05+.12*q*rn(i,3)))}}],
 column:[2,.22,.88,(S,l,k)=>{const f=S.who(l),c=S.c,p=S.g(f.x,f.y),H=7*S.U,g=c.createLinearGradient(0,p[1]-H,0,p[1]);g.addColorStop(0,COL[l.c]+'00');g.addColorStop(.45,COL[l.c]+'88');g.addColorStop(1,COL[l.c]+'cc');c.shadowBlur=0;c.fillStyle=g;for(const[m,a]of[[1,.24],[.7,.3],[.36,.42]]){const w=(l.n[0]||.75)*S.U*sm(cl(k*4))*m;c.globalAlpha=env(k)*a;c.beginPath();c.moveTo(p[0]-w,p[1]-H);c.lineTo(p[0]+w,p[1]-H);c.lineTo(p[0]+w,p[1]);c.ellipse(p[0],p[1],w,w*S.q,0,0,Math.PI);c.closePath();c.fill()}}],
 portal:[0,.12,.92,(S,l,k)=>{const f=l.at==='t'?S.B0:S.A0,c=S.c,p=S.g(f.x,f.y,1.05),e=env(k,.2,.25);c.translate(p[0],p[1]);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.save();c.fillStyle='#07030d';c.beginPath();c.ellipse(0,0,S.U*.85*e,S.U*1.25*e,0,0,TAU);c.fill();c.restore();c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){c.globalAlpha=e*(1-i*.25);c.lineWidth=S.U*(.11-.03*i);c.beginPath();for(let j=0;j<=40;j++){const a=j*TAU/40,r=1+.07*Math.sin(a*5+S.t*20+i*2);c.lineTo(Math.cos(a)*S.U*(.85-i*.15)*e*r,Math.sin(a)*S.U*(1.25-i*.22)*e*r)}c.closePath();c.stroke()}}],
 gate:[0,.12,.92,(S,l,k)=>{const f=l.at==='t'?S.B0:S.A0,c=S.c,e=env(k,.2,.25);c.globalCompositeOperation='source-over';c.save();c.fillStyle='#07030d';c.shadowBlur=0;el(S,f.x,f.y,1.05*e);c.fill();c.restore();c.globalCompositeOperation='lighter';for(let i=0;i<3;i++){c.globalAlpha=e*(1-i*.25);el(S,f.x,f.y,(1.1-i*.2)*e*(1+.04*Math.sin(S.t*40+i)));c.stroke()}}],
 sand:[2,.1,.92,(S,l,k)=>{const f=S.who(l),c=S.c,h=S.hgt(l)+.5,r=l.n[0]||.95;c.shadowBlur=0;for(let j=0;j<4;j++){c.globalAlpha=env(k)*.6;c.lineWidth=S.U*.07;c.beginPath();for(let i=0;i<=26;i++){const q=i/26,a=j*TAU/4+q*7+S.t*26,d=r*(.45+.65*q);c.lineTo(...S.g(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d,q*h+f.z))}c.stroke()}}],
 speed:[2,.18,.6,(S,l,k)=>{const f=S.who(l),c=S.c,h=S.hgt(l),n=l.n[0]||7;for(let i=0;i<n;i++){const z=h*(i+.5)/n+f.z,w=.6+1.1*rn(i,3),x=f.x-.45-rn(i)*.4;c.globalAlpha=bell(k)*.85;c.lineWidth=S.U*.045;c.beginPath();c.moveTo(...S.g(x,f.y,z));c.lineTo(...S.g(x-w,f.y,z));c.stroke()}}],
 tint:[2,.3,.8,(S,l,k)=>{S.c.globalAlpha=env(k)*(l.n[0]||.28);S.c.shadowBlur=0;S.c.fillRect(0,0,S.W,S.H)}],
 muzzle:[2,.3,.46,(S,l,k)=>{const c=S.c,f=S.A,p=S.g(f.x+S.BASE.A+.2,f.y+(l.n[1]||0),S.FG.A*.62),r=(l.n[0]||.6)*1.5*S.U;c.globalAlpha=cl((1-k)*1.8);c.translate(p[0],p[1]);c.rotate(S.ang);c.beginPath();for(let i=0;i<9;i++){const a=(i-4)*.32,e=i%2?.45:1;c.lineTo(Math.cos(a)*r*e,Math.sin(a)*r*e*.7)}c.closePath();c.fill()}],
 tracer:[2,.32,.46,(S,l,k)=>{const[a,b]=link(S,l),c=S.c,u=k,v=Math.max(0,k-.45),o=(l.n[0]||0)*S.U;c.globalAlpha=1;c.lineWidth=S.U*.09;c.beginPath();c.moveTo(mix(a[0],b[0],v),mix(a[1],b[1],v)+o);c.lineTo(mix(a[0],b[0],u),mix(a[1],b[1],u)+o);c.stroke()}],
 shot:[2,.4,.52,(S,l,k)=>{const f=S.who(l),c=S.c,b=S.g(f.x,f.y,S.hgt(l)*.6),a=S.g(4.2,0,1.3),v=Math.max(0,k-.35);c.lineWidth=S.U*.06;c.beginPath();c.moveTo(mix(a[0],b[0],v),mix(a[1],b[1],v));c.lineTo(mix(a[0],b[0],k),mix(a[1],b[1],k));c.stroke()}],
 sight:[2,.2,.8,(S,l,k)=>{const[a,b]=link(S,l),c=S.c;c.globalAlpha=env(k)*.9;c.lineWidth=S.U*.025;c.setLineDash([S.U*.16,S.U*.08]);c.lineDashOffset=-S.t*S.U*5;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();c.setLineDash([]);const r=S.U*mix(.8,.36,out(cl(k*2.5)));c.beginPath();c.arc(b[0],b[1],r,0,TAU);for(let i=0;i<4;i++){const q=i*TAU/4;c.moveTo(b[0]+Math.cos(q)*r*.6,b[1]+Math.sin(q)*r*.6);c.lineTo(b[0]+Math.cos(q)*r*1.4,b[1]+Math.sin(q)*r*1.4)}c.stroke()}],
 tentacles:[2,.25,.9,(S,l,k)=>{const f=S.who(l),c=S.c,n=l.n[0]||6,h=(l.n[1]||1.5)*sm(cl(k*3))*sm(cl((1-k)*4));for(let i=0;i<n;i++){const a=i*TAU/n,x=f.x+Math.cos(a)*.75,y=f.y+Math.sin(a)*.75;c.globalAlpha=.9;c.beginPath();for(let j=0;j<=12;j++){const q=j/12;c.lineTo(...S.g(x-Math.cos(a)*q*q*.65+Math.sin(q*5+S.t*18+i)*.12*q,y-Math.sin(a)*q*q*.5,q*h))}c.lineWidth=S.U*.09;c.stroke()}}],
 heartb:[0,.1,.95,(S,l,k)=>{const f=S.who(l),p=S.g(f.x,f.y),c=S.c;for(let i=0;i<3;i++){const q=(k*2+i/3)%1;c.save();c.globalAlpha=(1-q)*env(k);c.translate(p[0],p[1]);c.scale(1,S.q);c.scale(S.U*(.4+q*(l.n[0]||2)),S.U*(.4+q*(l.n[0]||2)));c.lineWidth=.06;c.beginPath();c.moveTo(0,.85);c.bezierCurveTo(-1.5,-.2,-.6,-1.2,0,-.4);c.bezierCurveTo(.6,-1.2,1.5,-.2,0,.85);c.stroke();c.restore()}}]
};
function glyph(c,i,s){c.save();c.lineWidth=s*.22;c.beginPath();const p=[[-.5,-1],[.5,-1],[-.5,0],[.5,0],[-.5,1],[.5,1]];for(let j=0;j<4;j++){const a=p[Math.floor(rn(i*9+j,21)*6)],b=p[Math.floor(rn(i*5+j,22)*6)];c.moveTo(a[0]*s*.75,a[1]*s);c.lineTo(b[0]*s*.75,b[1]*s)}c.stroke();c.restore()}
function mixc(a,b,k){const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)),A=h(a),B=h(b);return`rgb(${A.map((v,i)=>Math.round(mix(v,B[i],k)))})`}

// nom : [scène de la planche, calques]
const RECIPES = {
 "Mubarizun":["k>k","seal@m or swords 1.1, ring@m or 2.4, glow or"],   // Lames croisées
 "Mastery of the Elements":["r","rune tu 1.6 6, up tu 12, glow tu"],   // Cercle alchimique
 "Elemental Change":["r","rune og 1.6 6 .05-.5, rune ve 1.6 6 rev .45-.95, flash bl 1 .42-.56"],   // Cercle qui bascule
 "Time Slip":["k","ghost vi 2 .5 split, icon or hour .5 split"],   // Double décalé
 "Temporal Assassin":["k>h","trail vi 5, dash .15-.5, slash@t vi"],   // Silhouettes figées
 "Set Mine":["h>m","dust@t sb 1, flash@t ro .4 .55-.65, flash@t ro .4 .75-.85"],   // Enfouissement
 "Defuse Mine":["h>m","spark@t bu 10 .3 .25-.55, skin@t ro .9 .05-.4, skin@t ve .9 .45-.95, smoke@t gr 5 1 .5-.97"],   // Voyant au vert
 "Detonating Mines":["h>m","geyser@t br 3.2, blast@t og 1.5, ring@t sb 2.4 .45-.8, scorch@t no 1.3, shake 1.2"],   // Colonne de terre
 "Forward Positions":["h","geyser br 1.5 .15-.55, geyser br 1.4 .45-.9, dust sb 1.2"],   // Pelletées
 "Artificial Life":["g","spark cu 16, icon cu gear .4 1.3 fix spin, flash cu .7"],   // Glyphe au torse
 "Pin":["b>h_","spikes@t vi 1 8, pool@t no 1.2"],   // Griffes d’ombre
 "Agile":["h","hop 1.3 .2-.65, skid bl 4 .2-.8, dust@t sb .9 .6-.9"],   // Courbe du saut
 "Teeth and Claws":["d>h","lunge .3-.6, claws@t bl 3 .35-.6, jaw@t bl .9 .5-.85"],   // Griffes et morsure
 "Mehterân":["h+h","flow or note 9 .22, dash .2-.6, pulse@t or 1.4"],   // Notes dorées
 "Trample":["b>h_","dash .1-.4, ring@t sb 2.6 .42-.8, dust@t br 2, crack@t no 1.8, shake 1"],   // Onde de choc
 "Living Battering Ram":["b>h","dash .1-.45, smoke gr 12 1.6 .1-.6, push@t 1.1 .42-.7, fall@t .5-.75, dust@t sb 1.8"],   // Cône de poussière
 "Sworn Bretheren":["k+k","wave or 1 .05, glow or, glow@t or"],   // Fil doré
 "Martial Prowess":["k>h","sheen ac .15-.4, lunge .4-.6, slash@t ac"],   // Reflet d’acier
 "Automaton Destrier":["k","dash .2-.6, smoke gr 10 1.4, spark og 12 .1 .2-.5, skid og 3"],   // Étincelles et vapeur
 "Whirling Dervish":["k>h","dash .1-.3, sand sb 1.1, spinf .2-.8, slash@t ac 1.2 .4-.7"],   // Spirale de sable
 "Pummelling Blows":["g>h","lunge .35-.55, smash@t sb fist .7, ring@t sb 1.6, burst@t br 1.3 12 shard"],   // Coup d’argile
 "Skirmisher":["h>h","push 1 .4-.65, dust sb 1.3 .4-.8, skid sb 4 .4-.85, dash@t .3-.6"],   // Recul poussiéreux
 "Infiltrator":["h","appear .3-.7, smoke no 12 1.6, ring gr 1.5 .5-.85"],   // Sortie de l’ombre
 "Fierce and Brave":["b>h","cone or 4.2 4, grow 1.15, recoil@t .4-.7, trem@t .4-.8"],   // Rugissement
 "Ferocious Claws":["b>h","lunge .3-.65, claws@t bl 3 .32-.55, claws@t og 3 rev .52-.78"],   // Double griffure
 "Hallucinogen Disguise":["k>h","skin bu .55 .1-.6, mist vi 1.2, icon bu mask .5"],   // Faux uniforme
 "Thunderbolt of Alamut":["k","dash .25-.45, bolt or 3 .25-.6, flash@t or 1 .42-.58"],   // Éclair doré
 "Mirage of Time":["k>h","ghost tu 3 .45 split, tracer@r bl, fade .5 .3-.6"],   // Reflets décalés
 "Medicine":["r+h_","icon@t tu hand .6 1.3 fix, smoke@t tu 10, stand@t .4-.75, up@t ro 8"],   // Vapeur et main
 "Cartography and Geography":["r+h","map or, beam or .04, ring@t or 1.2"],   // Lignes dorées
 "Secrets of Takwin":["r+g","wave cu 1 .06, glow cu .1-.5, skin@t ro .6 .5-.9, recoil@t .5-.7"],   // Fil alchimique
 "Philosophy Poetry and Theology":["r+h","verse or 1.8, halo@t or, ribbon or"],   // Calligraphie
 "Wings":["g","wings bl 1.3 3, lift .9, dust sb 1.6 .15-.6, dust sb 1.4 .7-.98"],   // Battement d’ailes
 "Elemental Resistance":["g","shell bu 1, flame og 8 .9, ring bu 1.8"],   // Coque bleutée
 "Inhuman Strength":["g>h","grow 1.25, skin cu .55, lunge .4-.6, smash@t cu fist .6 .42-.7"],   // Muscles cuivrés
 "Terrifying Appearance":["g>h","icon vi mask 1.1, recoil@t .35-.65, trem@t .35-.8"],   // Visage spectral
 "Additional Arm":["g>h","claws@t cu 1 .2-.42, claws@t cu 1 rev .38-.6, slash@t og 1.3 .56-.85"],   // Troisième coup
 "Hypnotic Eyes":["g>h","icon vi spiral .6 spin, icon@t vi spiral .4 spin, recoil@t .4-.7"],   // Spirale violette
 "Hawk Eyes":["g>h","icon or eye .5, sight or"],   // Ligne de visée
 "Startling Speed":["g","dash .2-.45, trail cu 5"],   // Image rémanente
 "Seal of Solomon":["g","seal or 1.6 spin, glow or"],   // Sceau tournant
 "Regenerative Tissue":["g","skin ve .45, up ve 14, ring ve 1.4 in"],   // Chairs refermées
 "Slow":["g","dash .2-.7, dust br 1.3 .6-.97, ring sb 1.4 .62-.9, shake .6"],   // Pas lourds
 "Vengeful Scripture":["g>h","ribbon or, flame@t or 8 1.1 .5-.95, flash@t or .9 .5-.65"],   // Versets qui brûlent
 "Prize Specimens":["h>h_","icon@t ve jar .6, up@t ve 12 1.4, fade@t .4 .4-.8"],   // Bocal rempli
 "Battlefield Vivisection":["h>h_","claws@t ve 1 .25-.5, flow@r ve flask 3 .25 .45-.95, pool@t sa .8"],   // Scalpel et fiole
 "Iron Fists":["h>k","lunge .35-.55, smash@t ac fist .6, spark@t or 20, ring@t ac 1.5"],   // Choc métallique
 "Faithful Followers":["r+h","wave or 1 .05, glow or, glow@t or .4-.95"],   // Fil doré
 "Lightning Speed":["w>h","bolt bu 3, flash@t bu .9 .4-.6, spark@t bu 14"],   // Arc électrique
 "Temporal Fuge":["w>h","ghost vi 1 .6 split, trem .2-.8, tracer@r bl"],   // Dédoublement
 "Eye of God":["w","icon or eye .9, column or .5, ring or 1.9 .4-.85"],   // Œil ouvert
 "Absolute Faith":["h>h","sight or, flash or .4 .15-.35 1.5, tracer or .5-.65, flash@t or .7 .6-.75"],   // Regard illuminé
 "Trench Mole":["h","appear .3-.6, geyser br 1.3 .25-.65, pool no .9 .05-.6, icon or lantern .35 .3-.8"],   // Trappe de terre
 "Shock Charge":["h>h","dash .15-.45, speed og 8, skid br 5, flash@t og 1"],   // Lignes orange
 "Assault Drill":["k>h","sheen or .1-.35, lunge .35-.55, slash@t ac 1.2"],   // Reflet rapide
 "Reiver Legacy":["k>h","sheen bu .1-.35, lunge .35-.6, slash@t bu 1.5, up@t bu 10"],   // Claymore bleue
 "Battlefield Demolition":["h>h","proj og .18 1.3 .15-.45, spark og 8 1.2 .02-.3, blast@t og 1.5 .45-.95, shake 1"],   // Mèche allumée
 "Finish the Fallen":["h>h_","smash@t ac sword .7, flash@t bu .8, up@t bl 8 1.8 .5-.97"],   // Éclat froid
 "Arise and be Healed!":["r+h_","column@t or .8, stand@t .4-.75, up@t or feather 8"],   // Colonne de lumière
 "Away Serpents!":["r>h_","flow ve snake 7 .28, push@t .7 .5-.8, zone@t ve 1.2"],   // Serpents chassés
 "Blessed Psalm":["r+h","ribbon or, halo@t or .45-.95, up@t or 8 2 .5-.97"],   // Ruban de texte
 "Four Paws":["d","dash .15-.6, prints sb"],   // Empreintes
 "Guard Dog":["d>h","zone or 3, pulse or 3 2, recoil@t .4-.7"],   // Anneau d’alerte
 "Strength Through Pain":["b","crack ro 1.8 11 .1-.97, skin ro .35, grow 1.12"],   // Veines rouges
 "Flanking":["h","dash .2-.6, skid sb 5, dust@t sb 1.2 .5-.9"],   // Flèche de poussière
 "Berserker":["h","trem .1-.9, glow ro, up ro 14"],   // Aura tremblante
 "Fianna":["h","mist ve 1.7, fade .35 .3-.7"],   // Brume verte
 "Rapid Assault":["h","dash .15-.42, speed sb 8, dust br 1.4 .1-.5"],   // Boue et vitesse
 "Chewa":["h>h","sheen or .1-.35, slash@t or 1.3 .5 .35-.6, slash@t or 1.3 -.5 rev .42-.75"],   // Croix de lame
 "Gunslinger":["h>h","muzzle og .6 .15-.28, tracer or .18-.32 .1, muzzle og .6 .45-.58, tracer or -.1 .48-.62, flash@t og .5 .6-.72"],   // Flammes alternées
 "Memento Mori":["r","giant or 1.1, icon or skull .9, burst gr 1.6 18 shard .55-.85, fall .2-.3, stand .6-.8"],   // Crâne de cendres
 "Pilgrim Bodyguard":["h>b","shell@t or 1 split, tracer bl .3-.45, recoil@t .45-.6"],   // Bouclier fendu
 "Awaited":["h_","flame bl 7 1.5, up bl 12 2.8, disc bl 1.2"],   // Flamme blanche
 "Mad Dash":["z","dash .15-.55, spark og 14 .1 .15-.6, trem .1-.6, skid og 3"],   // Chaînes qui étincellent
 "Feeble Flailing":["z>h","lunge .3-.5, claws@t gr 2 .6 .35-.6"],   // Petits traits gris
 "Minenhelm Slam":["z>h","dash .2-.45, ring@t ac 1.6, spark@t or 18, push@t .5 .45-.65"],   // Choc d’acier
 "Wrath of God":["b","flame bl 12 1.3, up ro 8 1.4"],   // Flammes blanches
 "Blessed Stigmata":["r","up ro 10 1.2 .08-.6, up or 14 2.6 .35-.97, halo or"],   // Sang et lumière
 "Broken on the Wheel":["v>z","pull@t .8 .1-.35, fade@t .3-.42, icon ro wheel 1 1.6 fix spin, flow@r ro 18 .3-.8, flash ro 1 .78-.92"],   // La roue tourne
 "Symphony of Slaughter":["v>h","icon@t ac wheel .6 1 fix spin .15-.5, spark@t og 14 .2-.55, smash@t gr fist .9 .5-.8, shake .9"],   // Roue puis masse
 "Zealot Strength":["k>h","up or 12 1.6, skin ro .3, lunge .4-.6, slash@t or 1.3"],   // Bras ardents
 "Blood of the Lamb":["r>h","icon ro cross .4, lunge .4-.6, slash@t ro 1.2"],   // Marque au front
 "Favour of the Lord":["h","column or .7, fallp or petal 14, icon or bell .4 beat"],   // Rayon et pétales
 "Guidance":["b+k","icon or lantern .55 .05-.55, smoke gr 6 1 .5-.95, glow or .05-.5"],   // Lanterne qui s’éteint
 "Stealth Generator":["h>h","fade .3 .2-.6, shell bu .9, tracer@r bl .4-.55"],   // Miroitement
 "Loping Dash":["b","hop .7 .12-.5, dust br 1.3 .1-.4, dust@t br 1.5 .48-.9, smoke ro 8 1.4"],   // Grandes foulées
 "Assault Beast":["b>h","lunge .25-.65, spark@t og 24 .28-.75, slash@t og 1 .3-.6, claws@t bl 3 .55-.8"],   // Tronçonneuse
 "Levitate":["w","lift .8, disc vi 1.2, up br shard 12 1.6"],   // Halo et débris
 "Abiotic Life":["w","shell vp 1, mist ve 1.8"],   // Coque pâle
 "Law of Hell":["z","spark or 14 .3-.6, burst gr 1.5 12 shard, giant bl 1.3 .45-.95, fade .5-.9"],   // Chaînes brisées
 "Dark Blessing":["z_+n","wave or 2 .06, fade .4-.8, glow@t or .5-.95"],   // Filet noir et or
 "Goetic Portal":["w","portal vi, shrink .3-.55, up vi 14, flash vi .9 .52-.66"],   // Portail en volume
 "Barbed Embrace":["w>h","zone@t ac 1.1, spikes@t ac .9 12, wave gr 2 .05"],   // Barbelés serrés
 "Iron Clawed Hands":["w>h","lunge .35-.6, claws@t sa 5 1.1, blood@t sa 14"],   // Cinq griffures
 "Necrotic Gaze":["w>h","icon ro eye .5, beam ro .05, up@t ro 16 1.6 .35-.95, skin@t ro .4"],   // Sang bouillonnant
 "The Price of Greed":["r>h","fallp@t or coin 16 .9, crack@t or 1.2, shrink@t .45-.97"],   // Pluie d’or
 "Devour the Guilty":["t>h","jaw@t no 1.3 .2-.65, fade@t .5-.65, flow@r vi 16 .5-.95, glow vi .6-.97"],   // Mâchoire d’ombre
 "Hateful":["n>h","icon ro eye .5, beam ro .04 .1-.4, dash .35-.6, speed ro 7 .3-.65"],   // Lignes de rage
 "Torturer":["n>h","smash@t og brand .6, skin@t og .4 .45-.8, smoke@t no 8 1.5, flow@r vi 12 .5-.95"],   // Fer rouge
 "Poison Stingers":["d>h","stab@t ve 2, burst@t ve 1 10, up@t ve 8"],   // Dards acides
 "Demonic Aura":["p","zone og 2.6, mist og 1.8, glow og"],   // Aura du péché
 "Annihilator":["p>h","slash@t ro 1.3 .2-.42, slash@t or 1.4 rev .36-.58, slash@t vi 1.6 .4 .54-.82"],   // Traînées colorées
 "Superior":["p+z","beam@r or .04, halo or, icon or crown .6, up or 12"],   // Regard et couronne
 "Oppressive Brilliance":["p>h","flash bl 2, ring bl 4.2 .42-.8, up@t ro 8 1 .5-.95, recoil@t .45-.7"],   // Éclat de fin de tour
 "Aura of Lust":["p>h","mist rs 2.6, skin@t rs .4, up@t rs 8"],   // Brume rose
 "Aura of Pride":["p>h","mist nu 2.6, skin@t nu .5"],   // Voile bleu nuit
 "Corpse Candles":["k","orbit bu 5 1.1 candle, disc bu 1.5"],   // Flammes flottantes
 "Burning Inferno":["r>h","proj og skull .3 1.2 .15-.48, blast@t og 1.7, flame@t og 12 1.5 .5-.98, scorch@t no 1.5, shake 1"],   // Boule de damnés
 "Slavemaster":["n+n","chain og, flash@t og .6 .42-.55, lunge@t .5-.8"],   // Chaîne incandescente
 "Black Heart":["n","icon no heart .7 1.2 fix beat, pool no 1.4, pulse sa 2 2"],   // Cœur noir
 "Infernal Challenge":["k>k","icon@m og swords .9 1.9, wall@m og .8, flame@t og 8 .8"],   // Épées de feu
 "Too Proud to Fall":["n","fall .1-.35, wings or 1.5 2 .3-.95, stand .4-.65, up or 14"],   // Ailes de lumière
 "Proud Defiance":["n","icon or flag 1, column or .5, ring or 2.2"],   // Étendard spectral
 "Wounded Pride":["n>h","blood sa 12 .2-.6, flow ro 18 .3-.75, skin@t ro .5 .6-.95"],   // Arc de sang
 "Fool's Reward":["r>h","fallp@t or coin 14 1 .05-.55, skin@t og .5 .5-.95, flame@t ro 8 .9 .5-.97"],   // Pièces maudites
 "Body of Gold":["n>h","skin or .5, sheen bl, tracer@r bl .35-.48, spark or 20 .46-.85"],   // Reflet doré
 "Greedy Hearts":["n>h","flow@r or 20, icon or heart .5 beat, glow or .4-.95"],   // Filets d’or
 "Forbidden Pleasures":["n+z","wave rs 3 .05, blood@t sa 10, up@t rs 10"],   // Rubans roses
 "Call of the Flesh":["r>h","heartb rs 4, pull@t 1.6 .3-.8, icon rs heart .6 beat"],   // Cœur qui attire
 "Meat Shield":["n+z","icon@t gr hand .7 1 fix .05-.5, pull@t .95 .2-.42, shot@t bl .46-.56, blood@t sa 16 .52-.9"],   // Main spectrale
 "Belly of the Beast":["n>h","spray ve 4 .3-.85, skin@t ve .5 .5-.95, recoil@t .45-.7"],   // Jet d’acide
 "Uncaring Gluttony":["r>h","jaw@t no 1.5 .1-.9, fallp@t vp 10 .5, trem@t .2-.9"],   // Gueule d’ombre
 "Eater of the Flesh":["n>h_","flow@r ro shard 16 .16, skin ro .4 .5-.95, up ve 8 1.4 .55-.97"],   // Lambeaux aspirés
 "Charge of Hatred":["n>h","dash .15-.5, firetrail og, flash@t og 1 .48-.64"],   // Traînée de feu
 "Undo Creation":["r>g","crack@t ro 1.9, skin@t ro .5 .2-.6, burst@t gr 1.8 18 shard .5-.85, shrink@t .5-.85, up@t og 12 1.4 .5-.97"],   // Décor fissuré
 "Blind Rage":["n","dash .2-.5, speed ro 9, glow ro"],   // Halo et vitesse
 "Morphean Mind":["n>h","icon nu hour .8, rune nu 1.5 12, up@t ro 6 .5"],   // Sablier figé
 "Charm of Acedia":["n","shell nu 1, skin nu .4, mist nu 1.4"],   // Voile du soir
 "Daemonium Meridianum":["n>h","pool nu 3.2, trem@t .2-.9 .4, pulse nu 3.2 2"],   // Mélasse
 "Entropy's Arrow":["r>g","proj gr arrow .28 .2 .1-.6, skid gr 4, skin@t gr .6 .55-.95, up@t gr 10 1.2 .55-.97"],   // Flèche grise
 "Beacon of Corruption":["p","flame no 12 1.8, flame vi 8 1.1, column vi .5"],   // Flamme noire
 "Totemic":["p+n","wave vi 1 .09, up@t vi 12 .45-.97, glow@t vi .45-.95"],   // Volute sombre
 "Non Pavebo":["p","column bl 1, ring bl 2.6, up bl 14"],   // Pilier froid
 "Burning Shame":["n>h","push .9 .35-.7, flame og 8 .9, up og 12, halo@t or .45-.95"],   // Braises au visage
 "Mist-Shrouded":["h>h","mist ac 2, tracer@r bl .4-.55, skin ac .3"],   // Brume salée
 "Fade":["h","fade .25-.6, up tu 18 2, pool tu 1.1 .35-.97"],   // Dissolution
 "Wretched Chorus":["r+z","pulse vi 3.6 4, wave vi 3 .04, glow@t vi"],   // Ondes du chœur
 "Abyssal Armour":["h","pool bu 1.6, skin tu .3, up tu 14, sheen bl"],   // Reflets d’eau
 "Leviathan Bell":["r","icon tu bell .7 beat, pulse tu 3.2 3, up tu drop 8 1.8"],   // Onde de cloche
 "Infernal Mine":["w>m","skin@t og .8 .05-.5, pulse@t og 1.5 2 .05-.5, column@t og .8 .5-.85, blast@t og 1.6 .5-.95, shake 1.1"],   // Braise enfouie
 "Undead Fortitude":["h","flash vp .7 .15-.35, up ve 14, swarm no 18 .7, sheen ve .5-.8"],   // Chairs refermées
 "Beelzebub's Touch":["t>h","stab@t ve 1, crack@t ve 1.5, skin@t ve .5 .45-.95"],   // Veines d’infection
 "Crushing Blows":["t>h","smash@t bi fist 1, crack@t no 2, spark@t vp 16, shake 1.1"],   // Sol fissuré
 "Parasite Host":["h>h","flow ve worm 10 .2, skin@t ve .4 .55-.95"],   // Vers lumineux
 "Black Grail Bodyguard":["h>k","swarm@t no 40 1.2, tracer bl .35-.48, burst@t no 1.6 16 .46-.75"],   // Essaim interposé
 "Frightening Speed":["d","dash .18-.42, trail ve 5, skid ve 4"],   // Traînée verte
 "Disease Carrier":["d>h","flow ve 18, pulse ve 3 2, skin@t ve .4 .55-.95"],   // Spores
 "Overwhelming Horde":["z>h","claws@t vp 2 .8 .2-.42, claws@t vp 2 .8 rev .35-.57, claws@t vp 3 .9 .52-.8"],   // Griffures désordonnées
 "Infected Proboscis":["w>h","stab@t ve 1, fallp@t ve 8 .25 .45-.95, skin@t ve .35 .45-.9"],   // Dard rapide
 "Maddening Buzzing":["w>h","swarm no 40 1.3, pulse vp 3.4 4, trem@t .2-.9 .5"],   // Essaim en orbite
 "Absorb":["t>h_","wave@r sa 3 .06, pull@t 1 .3-.65, shrink@t .5-.75, grow 1.18 .55-.97"],   // Filaments
 "Corpulent":["t>h","tracer@r bl .25-.38, ring vp 1.8 .36-.7, trem .36-.65, spark vp 8"],   // Onde molle
 "Unstoppable":["t>h","dash .15-.6, dust br 1.6 .2-.7, push@t .8 .42-.65, skid br 5"],   // Sillage
 "Hegemon's Will":["k+h","swarm ve 26 .9 .05-.5, flow ve fly 14 .15 .35-.75, zone@t ve 1.1 .6-.98, glow@t ve .6-.97"],   // Trois temps
 "Plague-Ridden Flesh":["t>h","tracer@r bl .25-.4, pool ve 1.2, up ve 14 1.4, skin ve .3"],   // Impact englouti
 "Dormant Hunger":["t","shell no 1.1, skin no .7, pulse sa 2 2"],   // Cocon noirâtre
 "Gnashing and Tearing":["t>h","lunge .3-.6, jaw@t bl 1.5, blood@t sa 22, shake .9"],   // Grande gueule
 "Pestilent":["w>h","lunge .3-.55, claws@t ve 3, fallp@t ve 10 .4 .45-.95"],   // Griffures vertes
 "Frenzied Followers":["w+z","disc@t ro 1.2, glow@t ro, trem@t .2-.5, pulse ro 3 2"],   // Halo rouge
 "Cadre of Flesh":["w>h","tracer@r bl .3-.42, giant sa 1.3 .2-.7, flash ro .9 .38-.54, blood sa 18"],   // Flash de chair
 "Mother's Call":["w+h","flow@r ve 18 .05-.5, flash ve .9 .42-.56, flow ve 18 .5-.95, glow@t ro .65-.98"],   // Impulsion
 "More Worm than Man":["h","tentacles vp 8 .8, pool bi 1.1"],   // Vers au pied
 "Gluttonous Horde":["z>h","jaw@t ro .55 .18-.42, jaw@t ro .6 .36-.6, jaw@t ro .75 .52-.85"],   // Morsures multiples
 "Plague Almoner":["k>h","skin@t ve .4, burst@t ve 1.5 16, spark@t vp 18, pool@t ve 1.1"],   // Pustules
 "Infested Carcasses":["d>h","jaw@t ve .8, swarm@t no 22 .8 .42-.97, blood@t ve 14"],   // Mouches et gouttes
 "Bombardment Horde":["t>h","proj sa .22 1.4 .08-.36, proj sa .2 1.7 .2-.5, proj sa .22 1.2 .32-.6, burst@t ve 1.5 14 .48-.8, pool@t ve 1.3"],   // Salve de chair
 "Knight of Twin Cleavers":["k>h","slash@t ac 1.3 .5 .3-.55, slash@t ro 1.3 -.5 rev .42-.72, blood@t sa 16"],   // Double trait croisé
 "Unholy Gut":["t>h","spray bi 4.4, pool@t ve 1.3, smoke@t ve 10 1.5 .5-.97"],   // Jet de bile
 "Bolgias Gut":["h","grow 1.3 .1-.46, blast ve 1.7, spark bi 22, pool ve 1.5, fade .45-.5"],   // Éclatement
 "Leech Grip":["h>h","wave sa 3 .07, recoil .4-.7, blood@t sa 8, pull@t .4 .4-.7"],   // Sangsues
 "Tapeworm Throng":["h>h","tentacles vp 9 2, sight@r gr, tracer@r bl .4-.5"],   // Vers dressés
 "Hellfly Host":["h","lift .9, swarm no 36 .9, dust gr 1.2 .1-.5"],   // Bourdonnement
 "Lockjaw Bite":["h>h","push@t .6 .3-.6, jaw@t bl .8 .35-.75, skin@t ve .35 .5-.9"],   // Claquement
 "Papillal Hide":["h>h","tentacles vp 5 2.2 .05-.6, sight vp, dash .55-.8"],   // Antennes
 "Rotten Cutters":["h>h","lunge .35-.6, slash@t br 1.7, spark@t bi 12"],   // Arc effiloché
 "Gas Censer":["h>h","zone ve 3.4, mist ve 3.2, smoke@t ve 8 1.4"],   // Nuage à 6 pouces
 "Martyrdom Device":["z","icon og cross 1.2 drop, blast og 1.8, burst gr 2 12 shard, fade .45-.5, shake 1.2"],   // Croix de feu
 "Writ of Absolution":["r+z","icon or book .6 .05-.5, ribbon or .1-.55, blast@t og 1.6 .52-.97, fade@t .52-.56"],   // Fil jusqu’au prisonnier
 "Sarcophagus Mine":["h>m","geyser@t gr 3, icon@t gr lid .7 1 spin .45-.9, up@t bl 12 2.8 .48-.98, shake 1"],   // Couvercle projeté
 "Piston Legs":["k>h_","lift .4 .12-.38, smash@t ac fist .7 .28-.48, lift .4 .42-.66, smash@t ac fist .7 .55-.78, smoke gr 10 1.4"],   // Deux coups
 "Grand Cannon":["q>h","muzzle og 1.5, recoil .3-.6, proj no .16 .15 .32-.46, smoke gr 16 2, blast@t og 1.3 .46-.95, shake 1.2"],   // Bouche à feu
 "Fiendbound Gattling Gun":["k>h","muzzle ro 1 .2-.34, icon ro skull .6 1.1 .2-.75, muzzle ro 1 .4-.54, tracer ro .22-.34, tracer ro .15 .35-.47, tracer ro -.15 .48-.6, burst@t ro 1.1 10"],   // Visage hurlant
 "Usurper's Saw Wire":["h>h","ring@t bl 1.6 in .15-.5, flash@t bl .7 .48-.6, icon@t or crown .5 split .4-.95"],   // Fil qui se resserre
 "Lance of Asmoday":["k>h","chain rs, pull@t 1.4 .4-.75, skin@t rs .35"],   // Chaîne rose
 "Wind Amulet":["h","sand sb 1, dash .3-.7, skid sb 4"],   // Rafale de sable
 "Shark Tooth Talisman":["h>h","icon nu fin .6 .5, mist ro 1.5, glow ro"],   // Aileron
 "Iscariot’s Rope":["h>z","strings@t sb 1, lift@t 1.6 .35-.99, fade@t .55-.85"],   // Corde du ciel
 "Brand of Moloch":["n+z","smash@t og brand .7, flame@t og 10 1.4 .45-.95, fade@t .55-.8, flow@r og 16 .55-.97"],   // Marque au fer
 "Astrágaloi":["h>h","icon@m bl die .7 spin .05-.6, icon@m or die .7 .55-.97, flash@m or .6 .53-.65"],   // Osselets
 "Al-inbiq Kit":["r+g","icon tu flask .5, flow tu 18, smoke@t tu 10 1.8, sheen@t tu .5-.75"],   // Vapeur d’alambic
 "Cthonic Vessel":["n","icon br jar .6 .05-.45, burst br 1.5 16 shard 2.4 .42-.75, smoke no 14 2.4, up vi 12 .5-.97"],   // Vase éclaté
 "Blessed Icon, Unholy Trinket":["h","icon or cross .7 split, flash or .8 .5-.65, shell or .9 .1-.55"],   // Icône fissurée
 "40-Bore Ring Gun":["h>h","icon or coin .5 spin, pulse or 1.6 2, up or 10"],   // Pièce qui tinte
 "Iron Maiden Flail":["k>h","icon@t ac cage 1.1 .9 fix .15-.9, flash@t ro .8 .5-.64, blood@t sa 22, trem@t .2-.5"],   // Cage refermée
 "Spear of Apollyon":["n>h","rift no .4, up@t ro 12, shake 1.2, blood@t sa 14"],   // Faille noire
 "Parasite Grenade":["h>h","proj vi .18 1.3 .08-.38, orbit@t vi 4 1.2 mask .36-.95, push@t .7 .5-.85"],   // Spectres violets
 "Rocket-Propelled Grenade":["h>h","proj og nose .22 .15 .12-.42, smoke gr 14 1.2 .1-.6, blast@t og 1.4 .42-.92, push@t 1.1 .42-.65, shake 1"],   // Traînée et projection
};
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const BOOK = new Map();
for(const n in RECIPES){
  const [sc, txt] = RECIPES[n], L = txt.split(',').map(s => s.trim()).filter(Boolean).map((s, i) => parse(s, i));
  let lo = 1, hi = 0;
  L.forEach(l => { if(l.p === 'shake' || REAL.has(l.p)) return; const q = PR[l.p], a = l.w ? l.w[0] : q ? q[1] : .18, b = l.w ? l.w[1] : q ? q[2] : .5; lo = Math.min(lo, a); hi = Math.max(hi, b); });
  BOOK.set(norm(n), {name:n, L, lo, hi, duo:/[>+]/.test(sc), ground:L.filter(l => isGround(l)), hold:{a:L.some(l => !l.at && HOLD.has(l.p)), b:L.some(l => l.at === 't' && HOLD.has(l.p))}});
}
function isGround(l){ return PR[l.p] && PR[l.p][0] === 0 && !OVER.has(l.p); }

const live = [];
const MAX = 14, BASE_MS = 2600;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const elevAtPoint = o => { try { return o.def && typeof elevOf === 'function' ? elevOf(o) : typeof trenchElevation === 'function' ? trenchElevation(o.x, o.y) : 0; } catch(e){ return 0; } };
const unitOn = u => !!(u && u.def && u.placed !== false && !u.dead && !u.reserve && !u.escaped);

// src, tgt : figurines ou simples points {x, y, r}. options : path (trajet réel), radius (portée de la règle), delay, dur
function play(name, src, tgt, o = {}){
  const R = BOOK.get(norm(name)); if(!R || !src || !Number.isFinite(src.x) || typeof G === 'undefined' || !G) return null;
  if(tgt === src) tgt = null;
  const now = performance.now();
  for(let i = live.length - 1; i >= 0; i--) if(now > live[i].t0 + live[i].dur || live[i].g !== G) drop(i);   // l'onglet caché ne dessine plus : on purge ici aussi
  if(live.some(e => e.R === R && e.src === src && e.tgt === tgt && now - e.born < 700)) return null;
  if(live.length >= MAX){ if(o.low) return null; drop(0); }
  const near = live.filter(e => e.src === src && now - e.born < 500).length;   // plusieurs effets sur la même figurine : ils se suivent au lieu de se superposer
  const e = {R, src, tgt:tgt || null, g:G, born:now, t0:now + (o.delay || 0) + near*320, path:null, head:0, kr:1, req:[], clones:[], decals:new Map(), fig:{}};
  e.a0 = {x:src.x, y:src.y, r:src.r || .5}; e.b0 = tgt ? {x:tgt.x, y:tgt.y, r:tgt.r || .5} : null;
  e.dur = o.dur || Math.max(520, (R.hi - R.lo)*BASE_MS)*(G.fast ? .5 : 1);
  if(o.path && o.path.length > 1){
    e.path = o.path.map(p => [p[0], p[1]]); e.cum = [0];
    for(let i = 1; i < e.path.length; i++) e.cum.push(e.cum[i-1] + Math.hypot(e.path[i][0] - e.path[i-1][0], e.path[i][1] - e.path[i-1][1]));
    e.len = e.cum[e.cum.length-1]; if(e.len < .4) e.path = null; else e.dur = Math.max(e.dur, e.path.length*(G.fast ? 8 : 34) + 600);
  }
  if(o.radius){ const m = Math.max(0, ...R.L.filter(l => ['zone','pulse','ring','mist'].includes(l.p) && l.at !== 't').map(l => l.n[0] || 2)); if(m) e.kr = o.radius/m; }
  live.push(e); return e;
}
function drop(i){ const e = live[i]; live.splice(i, 1); release(e); }
function release(e){
  for(const k in e.fig) restore(e.fig[k]);
  if(typeof R3 !== 'undefined' && R3 && R3.afx){ e.clones.forEach(c => { if(c){ R3.afx.group.remove(c.g); c.mats.forEach(m => m.dispose()); } }); for(const d of e.decals.values()){ d.mesh.visible = false; R3.afx.pool.push(d); } }
  e.clones = []; e.decals.clear();
}
function clear(){ while(live.length) drop(0); wipe(); }

// ---------- Scène : repère local (x de la source vers la cible, en pouces) projeté sur l'écran, sur un décalque ou sur la carte 2D ----------
class Scene {
  constructor(e){ this.e = e; }
  step(now){
    const e = this.e, R = e.R, p = (now - e.t0)/e.dur; this.p = p; this.t = R.lo + (R.hi - R.lo)*cl(p);
    const A = unitOn(e.src) || !e.src.def ? e.src : e.a0, B = e.tgt ? (unitOn(e.tgt) || !e.tgt.def ? e.tgt : e.b0) : null;
    this.uA = e.src; this.uB = e.tgt;
    const at = e.path ? {x:e.path[0][0], y:e.path[0][1]} : {x:A.x, y:A.y};
    let tx = null;
    if(e.path) tx = {x:e.path[e.path.length-1][0], y:e.path[e.path.length-1][1]};
    else if(B) tx = B;
    if(tx && Math.hypot(tx.x - at.x, tx.y - at.y) > .05) e.dir = Math.atan2(tx.y - at.y, tx.x - at.x);
    if(e.dir === undefined) e.dir = e.src.def && Number.isFinite(e.src.facing) ? Math.PI/2 - e.src.facing : 0;
    this.ox = at.x; this.oy = at.y; this.cs = Math.cos(e.dir); this.sn = Math.sin(e.dir);
    const loc = o => { const dx = o.x - this.ox, dy = o.y - this.oy; return [dx*this.cs + dy*this.sn, -dx*this.sn + dy*this.cs]; };
    const a = loc(A), b = B ? loc(B) : [a[0] + 2.2, a[1]];
    this.duo = !!B; this.dist = B ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 4; this.kr = e.kr;
    const body = u => { if(!u || !u.def) return {h:.5, r:(u && u.r) || .5}; let h = u.r*4.1; if(typeof VIEW3D !== 'undefined' && VIEW3D && R3){ const f = R3.figs.get(u.id); if(f) h = f.userData.H; } return {h:Math.max(1, h), r:Math.max(.4, u.r)}; };
    const ba = body(e.src), bb = body(e.tgt || e.src); this.FG = {A:ba.h, B:bb.h}; this.BASE = {A:ba.r, B:bb.r}; this.sk = 'A'; this.tk = 'B';
    this.eA = elevAtPoint(A) + (e.src.fly ? 0 : 0); this.eB = B ? elevAtPoint(B) : this.eA;
    const F = (q, u) => ({x:q[0], y:q[1], z:0, a:1, s:1, rot:0, down:u && u.down ? 1 : 0});
    this.A = F(a, e.src); this.B = F(b, e.tgt); this.A0 = {...this.A}; this.B0 = {...this.B};
    // longueur du trajet et avancée réelle de la figurine sur ce trajet
    if(e.path){ let best = e.headI || 0, bd = Infinity; for(let i = best; i < e.path.length; i++){ const d = Math.hypot(e.path[i][0] - A.x, e.path[i][1] - A.y); if(d < bd - 1e-6){ bd = d; best = i; } } e.headI = best; this.len = e.len; this.head = e.cum[best]; }
    else { this.len = B ? Math.max(.8, this.dist - .6) : 2; this.head = this.len*cl((this.t - R.lo)/(R.hi - R.lo)*3); }
    const still = calm();
    for(const l of R.L){
      const f = l.at === 't' ? this.B : this.A, o = l.at === 't' ? this.A : this.B, k = win(l, this.t, .18, .5), m = MV[l.p];
      if(m && !(still && ['trem','hop','lunge','recoil','blink'].includes(l.p))) m(this, l, f, o, k, l.at === 't' ? e.tgt : e.src);
    }
    const back = sm(cl((1 - p)*9));   // retour à la pose normale avant la fin
    for(const [f, o, u] of [[this.A, this.A0, e.src], [this.B, this.B0, e.tgt]]) if(unitOn(u)){ f.x = mix(o.x, f.x, back); f.z *= back; f.s = mix(1, f.s, back); f.a = mix(1, f.a, back); f.rot *= back; }
  }
  world(x, y){ return [this.ox + x*this.cs - y*this.sn, this.oy + x*this.sn + y*this.cs]; }
  P(d, off = 0){   // point du trajet à la distance d, décalé de off sur le côté (repère local)
    const e = this.e; if(!e.path) return [this.A0.x*(this.duo ? 1 : 1) + d, this.A0.y + off];
    let i = 1; while(i < e.cum.length - 1 && e.cum[i] < d) i++;
    const s = e.cum[i] - e.cum[i-1] || 1, u = (d - e.cum[i-1])/s, [x0, y0] = e.path[i-1], [x1, y1] = e.path[i], nx = -(y1 - y0)/s, ny = (x1 - x0)/s;
    const wx = x0 + (x1 - x0)*u + nx*off - this.ox, wy = y0 + (y1 - y0)*u + ny*off - this.oy;
    return [wx*this.cs + wy*this.sn, -wx*this.sn + wy*this.cs];
  }
  who(l){ return l.at === 't' ? this.B : l.at === 'm' ? {x:(this.A.x + this.B.x)/2, y:(this.A.y + this.B.y)/2, z:0, s:1, a:1, rot:0} : this.A; }
  hgt(l){ const f = l.at === 't' ? this.B : this.A; return (l.at === 'm' ? 1.5 : this.FG[l.at === 't' ? 'B' : 'A'])*(f.down ? .4 : 1)*(this.flat ? .55 : 1); }
  ink(l){ const c = this.c, h = COL[l.c]; c.strokeStyle = c.fillStyle = h; c.globalCompositeOperation = DARK.has(l.c) ? 'source-over' : 'lighter'; c.shadowColor = h; c.shadowBlur = l.c === 'no' ? 0 : Math.min(14, this.U*.28); c.lineWidth = this.U*.055; c.lineCap = 'round'; c.lineJoin = 'round'; }
  ic(n, x, y, s, r = 0){ const c = this.c; c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.lineWidth = .14; IC[n](c); c.restore(); }
  sil(f, k, col, a, blur, dx = 0, sc = 1, o = {}){
    if(a <= .01) return;
    if(this.flat){ const c = this.c, p = this.g(f.x + dx, f.y), r = (f === this.B ? this.BASE.B : this.BASE.A)*1.25*this.U*f.s*sc; c.save(); c.globalAlpha = a*.7; c.strokeStyle = c.fillStyle = col; c.lineWidth = this.U*.1; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); if(o.rim) c.stroke(); else c.fill(); c.restore(); return; }
    this.e.req.push({who:f === this.B ? 'B' : 'A', x:f.x + dx, y:f.y, z:f.z, s:f.s*sc, rot:f.rot, col, a, ...o});
  }
  draw(list){
    for(const pass of [0, 2]) for(const l of list){
      const q = PR[l.p]; if(!q || q[0] !== pass) continue;
      const k = win(l, this.t, q[1], q[2]); if(k <= 0 || k >= 1) continue;
      this.c.save(); this.ink(l); q[3](this, l, k); this.c.restore();
    }
  }
}
// Transformations passagères de la figurine. Les déplacements réels viennent de la partie ; ceux d'une victime déjà retirée sont joués par sa doublure
const MV = {
  hop(S, l, f, o, k){ f.z += bell(k)*(l.n[0] || 1.4); },
  lift(S, l, f, o, k){ f.z += (l.n[0] || .6)*sm(cl(k*3))*sm(cl((1 - k)*3)) + (k > 0 && k < 1 ? Math.sin(S.t*18)*.05 : 0); },
  pull(S, l, f, o, k, u){ if(!unitOn(u) && u && u.def) f.x = mix(f.x, o.x + Math.sign(f.x - o.x)*(l.n[0] || 1.3), sm(cl(k))); },
  push(){},
  fade(S, l, f, o, k){ f.a = Math.min(f.a, 1 - sm(cl(k))*(1 - (l.n[0] || 0))); },
  appear(S, l, f, o, k){ f.a = sm(cl(k)); },
  blink(S, l, f, o, k){ f.a = k > 0 && k < 1 ? .25 + .5*Math.abs(Math.sin(k*30)) : 1; },
  grow(S, l, f, o, k){ f.s = 1 + ((l.n[0] || 1.25) - 1)*sm(cl(k*3))*sm(cl((1 - k)*3)); },
  shrink(S, l, f, o, k){ f.s = 1 - sm(cl(k))*.9; f.a = 1 - sm(cl(k*1.1 - .1)); },
  trem(S, l, f, o, k){ if(k > 0 && k < 1) f.x += Math.sin(S.t*210)*.05*(l.n[0] || 1); },
  lunge(S, l, f, o, k){ f.x += Math.sign((S.duo ? o.x : 1) - f.x || 1)*.45*bell(k); },
  recoil(S, l, f, o, k){ f.x -= Math.sign((S.duo ? o.x : 1) - f.x || 1)*.35*bell(cl(k)); },
  spinf(S, l, f, o, k){ if(k > 0 && k < 1) f.rot = Math.sin(k*TAU*3)*.18; },
};

// ---------- Vue 2D : tout est dessiné sur la carte, vu de dessus ----------
function draw2d(){
  if(!live.length || (typeof VIEW3D !== 'undefined' && VIEW3D)) return;
  const now = performance.now();
  for(let i = live.length - 1; i >= 0; i--) if(now > live[i].t0 + live[i].dur || live[i].g !== G) drop(i);
  for(const e of live){
    if(now < e.t0) continue;
    const S = e.S = e.S || new Scene(e); S.c = ctx; S.flat = true; S.q = 1; S.U = SC; S.step(now); S.ang = e.dir;
    S.g = (x, y, z = 0) => { const w = S.world(x, y); return [w[0]*SC, w[1]*SC - z*SC*.6]; };
    ctx.save(); S.draw(e.R.L); ctx.restore();
  }
}

// ---------- Vue 3D ----------
const FRAG = 'uniform vec3 col;uniform float a,rim,band;uniform vec2 yr;varying vec3 vN,vV;varying float vY;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.6);float k=rim>.5?.12+.95*f:.62+.38*f;if(band>-5.)k*=1.-smoothstep(.0,.16,abs((vY-yr.x)/yr.y-band));gl_FragColor=vec4(col,a*k);\n#include <encodings_fragment>\n}';
const VERT = 'varying vec3 vN,vV;varying float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vec4 m=viewMatrix*w;vY=w.y;vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}';
function setup3d(){
  if(R3.afx) return R3.afx;
  const cvs = document.createElement('canvas'); cvs.id = 'afx'; cvs.style.cssText = 'position:absolute;pointer-events:none;z-index:0'; R3.badges.before(cvs);
  const group = new THREE.Group(); R3.scene.add(group);
  return R3.afx = {cvs, c:cvs.getContext('2d'), group, pool:[], dirty:false};
}
function wipe(){ if(typeof R3 !== 'undefined' && R3 && R3.afx && R3.afx.dirty){ const {cvs, c} = R3.afx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cvs.width, cvs.height); R3.afx.dirty = false; } }
// Transparence d'une figurine : un seul clone translucide par maillage, partagé par tous les effets en cours (FADED, hors de userData que clone() recopie en JSON).
// Avant, chaque effet gardait « son » matériau d'origine : deux effets qui se chevauchaient se le volaient, et le premier fini
// rendait au maillage le clone de l'autre, déjà jeté, figé à une opacité presque nulle : la figurine restait invisible.
let fadeFrame = 0; const FADED = new WeakMap();
function fadeOn(fig){ const list = []; fig.traverse(o => { if(!o.isMesh || o === fig.userData.proxy) return; let s = FADED.get(o);
  if(!s){ s = {base:o.material, clone:fade(o.material), n:0, a:1, at:-1}; FADED.set(o, s); o.material = s.clone; } s.n++; list.push(o); }); return list; }
function fadeSet(list, a){ for(const o of list){ const s = FADED.get(o); if(!s) continue; s.a = s.at === fadeFrame ? Math.min(s.a, a) : a; s.at = fadeFrame; (Array.isArray(s.clone) ? s.clone : [s.clone]).forEach(y => { y.opacity = s.a; }); } }
function fadeOff(list){ for(const o of list){ const s = FADED.get(o); if(!s || --s.n > 0) continue; o.material = s.base; (Array.isArray(s.clone) ? s.clone : [s.clone]).forEach(x => x.dispose()); FADED.delete(o); } }
function restore(m){ if(!m) return; if(m.mats) fadeOff(m.mats); m.mats = null; if(m.fig){ m.fig.scale.setScalar(1); m.fig.rotation.z = 0; } }
// Doublure d'une figurine retirée de la table, le temps de son effet
function standIn(e, k, u, S, f){
  let m = e.fig[k];
  if(!m || !m.double){ const fig = R3.figs.get(u.id); if(!fig) return; const g = new THREE.Group(), inner = fig.userData.inner.clone(true); inner.rotation.z = 0; inner.position.y = 0; g.add(inner); g.rotation.y = fig.rotation.y;
    const mats = []; inner.traverse(o => { if(o.isMesh){ const c = fade(o.material); o.material = c; o.castShadow = false; mats.push(...(Array.isArray(c) ? c : [c])); } });
    R3.afx.group.add(g); e.clones.push({g, mats}); m = e.fig[k] = {double:true, g, mats2:mats, base:elevAtPoint(k === 'A' ? e.a0 : e.b0)}; }
  const w = S.world(f.x, f.y); m.g.position.set(w[0], m.base + f.z, w[1]); m.g.scale.setScalar(Math.max(.01, f.s)); m.g.rotation.z = f.rot; m.mats2.forEach(x => { x.opacity = f.a*cl((1 - S.p)*6); });
}
const fade = m => Array.isArray(m) ? m.map(fade) : Object.assign(m.clone(), {transparent:true});
function pose(e, k, u, f, f0, S){
  if(!u || !u.def) return;
  const fig = R3.figs.get(u.id);
  if(!unitOn(u)){ if(e.R.hold[k === 'A' ? 'a' : 'b'] && !(R3.modelBursts && R3.modelBursts.has(u.id)) && !u.hitByBurst) standIn(e, k, u, S, f); return; }
  if(!fig || !fig.visible) return;
  const m = e.fig[k] = e.fig[k] || {fig};
  if(m.fig !== fig){ restore(m); m.fig = fig; }
  const dx = f.x - f0.x, dy = f.y - f0.y;
  if(dx || dy || f.z){ fig.position.x += dx*S.cs - dy*S.sn; fig.position.z += dx*S.sn + dy*S.cs; fig.position.y += f.z; }
  if(!G.lhpFx){ fig.scale.setScalar(Math.max(.02, f.s)); fig.rotation.z = f.rot; }
  if(f.a < .995){ if(!m.mats) m.mats = fadeOn(fig); fadeSet(m.mats, f.a); }
  else if(m.mats){ fadeOff(m.mats); m.mats = null; }
}
function tints(e, S){   // halos, peaux, images rémanentes : copies de la figurine avec un matériau uni
  e.req.forEach((q, i) => {
    const u = q.who === 'B' ? e.tgt : e.src, fig = u && u.def ? R3.figs.get(u.id) : null; let c = e.clones['t' + i];
    if(!fig){ if(c) c.g.visible = false; return; }
    if(!c || c.fig !== fig){
      if(c) R3.afx.group.remove(c.g);
      const g = new THREE.Group(), inner = fig.userData.inner.clone(true), mat = new THREE.ShaderMaterial({uniforms:{col:{value:new THREE.Color()}, a:{value:0}, rim:{value:0}, band:{value:-9}, yr:{value:new THREE.Vector2()}}, vertexShader:VERT, fragmentShader:FRAG, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4});
      inner.traverse(o => { if(o.isMesh){ o.material = mat; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } }); g.add(inner); R3.afx.group.add(g);
      c = {g, inner, mat, mats:[mat], fig}; e.clones['t' + i] = c; e.clones.push(c);
    }
    const w = S.world(q.x, q.y), src = fig.userData.inner, el0 = q.who === 'B' ? S.eB : S.eA, un = c.mat.uniforms;
    c.g.visible = true; c.g.position.set(w[0], el0 + q.z, w[1]); c.g.rotation.set(0, fig.rotation.y, q.rot || 0); c.g.scale.setScalar(Math.max(.01, q.s));
    if(unitOn(u)){ c.inner.position.copy(src.position); c.inner.rotation.copy(src.rotation); }
    un.col.value.set(q.col).convertSRGBToLinear(); un.a.value = q.a; un.rim.value = q.rim ? 1 : 0; un.band.value = q.band === undefined ? -9 : q.band; un.yr.value.set(el0, fig.userData.H);
    c.mat.blending = /^#(0b090f|b9b4a8|94714c|b3121f|dcc28a)$/i.test(q.col) ? THREE.NormalBlending : THREE.AdditiveBlending;
  });
  for(let i = e.req.length; e.clones['t' + i]; i++) e.clones['t' + i].g.visible = false;
  e.req = [];
}
const REACH = {ring:l => l.n[0] || 1.8, pulse:l => l.n[0] || 2, zone:l => l.n[0] || 2.2};
function decals(e, S){   // cercles, runes, fissures… posés à plat sur le sol, avec la vraie profondeur
  const groups = {};
  for(const l of e.R.ground){ const far = ['rift','map','skid','prints'].includes(l.p), k = far ? 'p' : l.at || 'a'; (groups[k] = groups[k] || []).push(l); }
  for(const k in groups){
    const L = groups[k], on = L.some(l => { const q = win(l, S.t, PR[l.p][1], PR[l.p][2]); return q > 0 && q < 1; });
    let d = e.decals.get(k); if(!on){ if(d) d.mesh.visible = false; continue; }
    let cx, cy, R;
    if(k === 'p'){ const pts = e.path ? e.path.map(p => { const dx = p[0] - S.ox, dy = p[1] - S.oy; return [dx*S.cs + dy*S.sn, -dx*S.sn + dy*S.cs]; }) : [[S.A0.x, S.A0.y], [S.duo ? S.B0.x : S.A0.x + 4, S.B0.y]]; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); cx = (x0 + x1)/2; cy = (y0 + y1)/2; R = Math.max(3.2, (x1 - x0)/2 + 1.4, (y1 - y0)/2 + 1.4); }
    else { const f = S.who(L[0]); cx = f.x; cy = f.y; R = Math.max(...L.map(l => (REACH[l.p] ? REACH[l.p](l)*S.kr : (l.n[0] || 1.6)*1.15) + .5)); }
    if(!d){ d = R3.afx.pool.pop(); if(!d){ const c = document.createElement('canvas'); c.width = c.height = 320; const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6})); mesh.renderOrder = 4; R3.afx.group.add(mesh); d = {c, x:c.getContext('2d'), tex, mesh}; } e.decals.set(k, d); }
    const w = S.world(cx, cy), px2 = d.c.width, U = px2/(2*R);
    d.mesh.visible = true; d.mesh.scale.set(2*R, 1, 2*R); d.mesh.rotation.y = -e.dir; d.mesh.position.set(w[0], (k === 't' ? S.eB : S.eA) + .09, w[1]);
    d.x.setTransform(1, 0, 0, 1, 0, 0); d.x.clearRect(0, 0, px2, px2);
    const g0 = S.g, u0 = S.U, q0 = S.q, c0 = S.c; S.c = d.x; S.U = U; S.q = 1; S.g = (x, y) => [px2/2 + (x - cx)*U, px2/2 + (y - cy)*U];
    S.draw(L); S.g = g0; S.U = u0; S.q = q0; S.c = c0; d.tex.needsUpdate = true;
  }
}
// Avant le rendu : pose des figurines, décalques, copies teintées. Après : calque d'écran
function before3d(){
  if(!R3 || !live.length) return;
  const X = setup3d(), now = performance.now(), cam = R3.camera, W = R3.W, H = R3.H; fadeFrame++;
  for(let i = live.length - 1; i >= 0; i--) if(now > live[i].t0 + live[i].dur || live[i].g !== G) drop(i);
  if(!live.length) return;
  let sx = 0, sy = 0;
  for(const e of live){ if(now < e.t0) continue;
    const S = e.S = e.S || new Scene(e); S.flat = false; S.step(now); S.ready = true;
    if(!calm()) for(const l of e.R.L) if(l.p === 'shake'){ const k = win(l, S.t, .5, .75); if(k > 0 && k < 1){ const a = (1 - k)*(l.n[0] || 1)*.0016*R3.cam.dist; sx += Math.sin(S.t*260)*a; sy += Math.cos(S.t*310)*a; } }
  }
  if(sx || sy){ cam.position.x += sx; cam.position.y += sy; }
  cam.updateMatrixWorld();
  if(X.cvs.width !== W || X.cvs.height !== H){ X.cvs.width = W; X.cvs.height = H; }
  Object.assign(X.cvs.style, {left:R3.el.offsetLeft + 'px', top:R3.el.offsetTop + 'px', width:W + 'px', height:H + 'px', display:'block'});
  X.c.setTransform(1, 0, 0, 1, 0, 0); X.c.clearRect(0, 0, W, H); X.dirty = true;
  const v = new THREE.Vector3(), f = H/2/Math.tan(cam.fov*Math.PI/360), q = Math.max(.12, Math.sin(R3.cam.el));
  for(const e of live){
    const S = e.S; if(!S || !S.ready || now < e.t0) continue;
    const el = x => S.duo && S.dist > .1 ? mix(S.eA, S.eB, cl((x - S.A0.x)/(S.B0.x - S.A0.x || 1))) : S.eA;
    S.g = (x, y, z = 0) => { const w = S.world(x, y); v.set(w[0], el(x) + z, w[1]).project(cam); return [(v.x*.5 + .5)*W, (-v.y*.5 + .5)*H, v.z]; };
    const a = S.g(S.A.x, S.A.y, 1), b = S.duo ? S.g(S.B.x, S.B.y, 1) : a; S.hide = a[2] > 1 || b[2] > 1;
    const w = S.world(S.duo && e.R.L.some(l => l.at === 't') ? (S.A.x + S.B.x)/2 : S.A.x, S.A.y); v.set(w[0], S.eA + 1, w[1]); S.U = Math.max(21, Math.min(110, f/Math.max(2, v.distanceTo(cam.position)))); S.q = q; S.c = X.c;
    const n = S.g(S.A.x + 1, S.A.y, 1); S.ang = Math.atan2(n[1] - a[1], n[0] - a[0]);
    pose(e, 'A', e.src, S.A, S.A0, S); pose(e, 'B', e.tgt, S.B, S.B0, S);
    if(S.hide){ e.req = []; tints(e, S); continue; }
    X.c.save(); S.draw(e.R.L.filter(l => !isGround(l))); X.c.restore();
    decals(e, S); tints(e, S);
  }
}
// À chaque image 3D : nettoie le calque quand il n'y a plus rien à montrer
function frame3d(){ if(typeof R3 === 'undefined' || !R3) return; if(live.length) before3d(); if(!live.length) wipe(); }
function hide3d(){ wipe(); if(typeof R3 !== 'undefined' && R3 && R3.afx) R3.afx.cvs.style.display = 'none'; }

return {play, clear, draw2d, frame3d, hide3d, live, norm, has:n => BOOK.has(norm(n)), names:() => Object.keys(RECIPES), duo:n => !!(BOOK.get(norm(n)) || {}).duo};
})();
