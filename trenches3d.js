'use strict';
// Géométrie commune : union des emprises, ouvertures aux carrefours et vrai sol creusé.
const TRENCH_DEPTH=.95;
let trenchTopologyCache=null;
function trenchTopology(){
  if(trenchTopologyCache?.source===G.terrain)return trenchTopologyCache;
  const rects=G.terrain.filter(t=>t.k==='trench');
  const xs=[...new Set([0,BW,...rects.flatMap(t=>[Math.max(0,t.x),Math.min(BW,t.x+t.w)])])].sort((a,b)=>a-b);
  const ys=[...new Set([0,BH,...rects.flatMap(t=>[Math.max(0,t.y),Math.min(BH,t.y+t.h)])])].sort((a,b)=>a-b);
  const nx=xs.length-1,ny=ys.length-1,cells=new Uint8Array(nx*ny),edges=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)cells[j*nx+i]=rects.some(t=>inRect((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,t))?1:0;
  const occupied=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&cells[j*nx+i];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(occupied(i,j)){
    if(!occupied(i,j-1))edges.push({axis:'x',fixed:ys[j],a:xs[i],b:xs[i+1],normal:-1});
    if(!occupied(i,j+1))edges.push({axis:'x',fixed:ys[j+1],a:xs[i],b:xs[i+1],normal:1});
    if(!occupied(i-1,j))edges.push({axis:'y',fixed:xs[i],a:ys[j],b:ys[j+1],normal:-1});
    if(!occupied(i+1,j))edges.push({axis:'y',fixed:xs[i+1],a:ys[j],b:ys[j+1],normal:1});
  }
  const groups=new Map();for(const e of edges){const key=e.axis+':'+e.fixed+':'+e.normal;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  const boundary=[];for(const group of groups.values()){
    group.sort((a,b)=>a.a-b.a);let current=null;
    for(const e of group){if(current && Math.abs(e.a-current.b)<1e-6)current.b=e.b;else {current={...e};boundary.push(current);}}
  }
  return trenchTopologyCache={source:G.terrain,rects,xs,ys,nx,ny,cells,boundary};
}
function trenchSurfaceGeometry(inside=false,height=0){
  const t=trenchTopology(),positions=[],uv=[];
  for(let j=0;j<t.ny;j++)for(let i=0;i<t.nx;i++)if(!!t.cells[j*t.nx+i]===inside){
    const x=t.xs[i],xx=t.xs[i+1],z=t.ys[j],zz=t.ys[j+1];
    for(const [px,pz] of [[x,z],[x,zz],[xx,z],[xx,z],[x,zz],[xx,zz]]){positions.push(px,height,pz);uv.push(px/BW,1-pz/BH);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function trenchElevation(x,y){return G.terrain.some(t=>t.k==='trench' && inRect(x,y,t))?-TRENCH_DEPTH+.12:0;}
// ---- Hasard reproductible, boue et flaques ----
function trenchRng(seed){let a=seed|0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function trenchLattice(i,j){let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296;}
function trenchNoise(x,y){
  const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  return (trenchLattice(i,j)*(1-u)+trenchLattice(i+1,j)*u)*(1-v)+(trenchLattice(i,j+1)*(1-u)+trenchLattice(i+1,j+1)*u)*v;
}
// 0 au creux d'une flaque, 1 sur la boue ferme : partagé par le fond 3D et le dessin 2D.
function trenchFirmness(x,y){const n=.65*trenchNoise(x*.9,y*.9)+.35*trenchNoise(x*2.3+9.2,y*2.3+4.7),s=Math.min(1,Math.max(0,(n-.24)/.36));return s*s*(3-2*s);}
const trenchMudHeight=(x,y)=>-TRENCH_DEPTH-.025+.1*trenchFirmness(x,y);
const TRENCH_WATER=.25;   // en dessous de cette fermeté, la boue passe sous le niveau de l'eau
function trenchMudGeometry(){
  const t=trenchTopology(),P=[],N=[],U=[],C=[],step=.2,e=.06;
  const vert=(x,z)=>{
    const f=trenchFirmness(x,z),dx=(trenchMudHeight(x+e,z)-trenchMudHeight(x-e,z))/(2*e),dz=(trenchMudHeight(x,z+e)-trenchMudHeight(x,z-e))/(2*e),l=Math.hypot(dx,1,dz),c=.45+.55*f;
    P.push(x,-TRENCH_DEPTH-.025+.1*f,z);N.push(-dx/l,1/l,-dz/l);U.push(x/2.5,z/2.5);C.push(c,c,c);
  };
  for(let j=0;j<t.ny;j++)for(let i=0;i<t.nx;i++)if(t.cells[j*t.nx+i]){
    const x0=t.xs[i],z0=t.ys[j],w=t.xs[i+1]-x0,h=t.ys[j+1]-z0,nx=Math.max(1,Math.ceil(w/step)),nz=Math.max(1,Math.ceil(h/step));
    for(let b=0;b<nz;b++)for(let a=0;a<nx;a++){
      const x=x0+w*a/nx,xx=x0+w*(a+1)/nx,z=z0+h*b/nz,zz=z0+h*(b+1)/nz;
      vert(x,z);vert(x,zz);vert(xx,z);vert(xx,z);vert(x,zz);vert(xx,zz);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g;
}
// ---- Textures peintes une fois (les toiles sont conservées, les textures recréées à chaque reconstruction) ----
const trenchCanvases={};
const TRENCH_SIGNS=['RUE DE L’ENFER','BOYAU DES DAMNÉS','VIA DOLOROSA','PORTE DU PURGATOIRE','ABRI N° 7','HELLFIRE CORNER','POSTE DE SECOURS →','SILENCE ! L’ENNEMI ÉCOUTE','ACHTUNG MINEN','DANGER · MINES'];
function trenchCanvas(name){
  if(trenchCanvases[name])return trenchCanvases[name];
  const c=document.createElement('canvas'),R=trenchRng(name.length*7919+name.charCodeAt(0)),r=(a,b)=>a+R()*(b-a);let g;
  const size=(w,h)=>{c.width=w;c.height=h;g=c.getContext('2d');};
  if(name==='wood'){
    size(256,64);g.fillStyle='#cdc4b2';g.fillRect(0,0,256,64);
    for(let i=0;i<260;i++){g.fillStyle=R()<.62?`rgba(48,36,24,${r(.05,.24)})`:`rgba(245,238,222,${r(.05,.2)})`;g.fillRect(r(-40,256),r(0,64),r(18,150),R()<.2?2:1);}
    for(let i=0;i<3;i++){const x=r(20,236),y=r(12,52);g.fillStyle='rgba(42,30,20,.5)';g.beginPath();g.ellipse(x,y,r(3,7),r(2,4),0,0,7);g.fill();g.strokeStyle='rgba(42,30,20,.25)';g.beginPath();g.ellipse(x,y,r(9,14),r(5,7),0,0,7);g.stroke();}
    for(let i=0;i<5;i++){g.fillStyle='rgba(30,22,14,.45)';g.fillRect(r(0,256),r(0,64),r(10,60),.8);}   // fentes
    for(const x of [0,236]){const grad=g.createLinearGradient(x,0,x+20,0);grad.addColorStop(x?1:0,'rgba(34,26,18,.5)');grad.addColorStop(x?0:1,'rgba(34,26,18,0)');g.fillStyle=grad;g.fillRect(x,0,20,64);}
    g.fillStyle='rgba(22,16,10,.5)';g.fillRect(0,60,256,4);g.fillStyle='rgba(255,250,236,.22)';g.fillRect(0,0,256,2);
    for(let i=0;i<26;i++){g.fillStyle=`rgba(70,52,32,${r(.08,.22)})`;g.beginPath();g.ellipse(r(0,256),r(34,64),r(4,16),r(2,7),0,0,7);g.fill();}   // éclaboussures de boue
  }else if(name==='mud'){
    size(256,256);g.fillStyle='#b8ad9b';g.fillRect(0,0,256,256);
    const blob=(x,y,rx,ry,style)=>{g.fillStyle=style;for(const ox of [0,-256])for(const oy of [0,-256]){g.beginPath();g.ellipse(x+ox,y+oy,rx,ry,0,0,7);g.fill();}};
    for(let i=0;i<1500;i++)blob(r(0,256),r(0,256),r(2,15),r(2,11),R()<.55?`rgba(46,34,22,${r(.04,.13)})`:`rgba(232,220,196,${r(.03,.1)})`);
    for(let i=0;i<900;i++)blob(r(0,256),r(0,256),r(.5,1.6),r(.5,1.6),R()<.5?`rgba(30,24,18,${r(.2,.5)})`:`rgba(240,232,214,${r(.15,.4)})`);   // gravillons
    for(let i=0;i<40;i++){g.strokeStyle=`rgba(36,26,16,${r(.12,.3)})`;g.lineWidth=r(.6,1.6);g.beginPath();let x=r(0,256),y=r(0,256);g.moveTo(x,y);for(let k=0;k<5;k++){x+=r(-12,12);y+=r(-12,12);g.lineTo(x,y);}g.stroke();}
  }else if(name==='burlap'){
    size(64,64);g.fillStyle='#d6ccb3';g.fillRect(0,0,64,64);
    for(let y=0;y<64;y+=2){g.fillStyle=`rgba(70,58,38,${r(.03,.08)})`;g.fillRect(0,y,64,1);}
    for(let x=0;x<64;x+=2){g.fillStyle=`rgba(70,58,38,${r(.04,.1)})`;g.fillRect(x,0,1,64);}
    for(let i=0;i<260;i++){g.fillStyle=R()<.5?`rgba(255,248,226,${r(.08,.2)})`:`rgba(52,42,28,${r(.08,.22)})`;g.fillRect(r(0,64),r(0,64),1,1);}
    for(const x of [15,47]){g.fillStyle='rgba(52,42,28,.35)';g.fillRect(x,0,1.5,64);g.fillStyle='rgba(255,248,226,.16)';g.fillRect(x-1.5,0,1,64);}   // coutures le long du sac
    for(let i=0;i<14;i++){g.fillStyle=`rgba(60,44,26,${r(.08,.22)})`;g.beginPath();g.ellipse(r(0,64),r(0,64),r(3,10),r(2,6),0,0,7);g.fill();}
  }else if(name==='iron'||name==='ironBump'){
    size(128,128);
    for(let x=0;x<128;x++){const s=Math.sin(x/128*Math.PI*2*8),l=Math.round(name==='iron'?150+70*s:128+120*s);g.fillStyle=`rgb(${l},${l},${name==='iron'?l+4:l})`;g.fillRect(x,0,1,128);}
    if(name==='iron'){
      for(let i=0;i<420;i++){const y=128-Math.pow(R(),1.7)*128;g.fillStyle=`rgba(${Math.round(r(120,170))},${Math.round(r(58,84))},${Math.round(r(24,40))},${r(.06,.24)})`;g.beginPath();g.ellipse(r(0,128),y,r(2,10),r(2,13),0,0,7);g.fill();}
      for(let i=0;i<30;i++){g.fillStyle=`rgba(104,54,26,${r(.12,.3)})`;g.fillRect(r(0,128),r(0,90),r(1,2.5),r(14,60));}   // coulures de rouille
      const grad=g.createLinearGradient(0,96,0,128);grad.addColorStop(0,'rgba(50,38,24,0)');grad.addColorStop(1,'rgba(50,38,24,.6)');g.fillStyle=grad;g.fillRect(0,96,128,32);
    }
  }else if(name==='cloth'){
    size(64,64);g.fillStyle='#cfcabd';g.fillRect(0,0,64,64);
    for(let x=0;x<64;x+=7){const grad=g.createLinearGradient(x,0,x+7,0);grad.addColorStop(0,'rgba(30,28,22,.3)');grad.addColorStop(.5,'rgba(255,252,240,.14)');grad.addColorStop(1,'rgba(30,28,22,.3)');g.fillStyle=grad;g.fillRect(x,0,7,64);}   // plis
    for(let i=0;i<14;i++){g.fillStyle=`rgba(54,42,26,${r(.08,.22)})`;g.beginPath();g.ellipse(r(0,64),r(30,64),r(3,10),r(3,8),0,0,7);g.fill();}
  }else if(name==='signs'){
    const n=TRENCH_SIGNS.length;size(256,64*n);
    TRENCH_SIGNS.forEach((text,i)=>{
      g.fillStyle=i%3===1?'#d9d2b8':'#c9b98f';g.fillRect(0,i*64,256,64);
      for(let k=0;k<50;k++){g.fillStyle=`rgba(60,44,26,${r(.05,.2)})`;g.fillRect(r(0,256),i*64+r(0,64),r(10,90),1);}
      g.strokeStyle='rgba(28,20,12,.75)';g.lineWidth=3;g.strokeRect(4,i*64+4,248,56);
      g.fillStyle=i%4===3?'#6b1410':'#1d1711';g.textAlign='center';g.textBaseline='middle';let px=30;do{g.font=`bold ${px}px Georgia,serif`;px--;}while(g.measureText(text).width>232);
      g.fillText(text,128,i*64+33);
      for(let k=0;k<8;k++){g.fillStyle=`rgba(70,50,28,${r(.1,.3)})`;g.beginPath();g.ellipse(r(0,256),i*64+r(0,64),r(4,14),r(3,8),0,0,7);g.fill();}
    });
  }
  return trenchCanvases[name]=c;
}
function trenchMaterials(){
  const tex=(name,repeat,turn)=>{const t=new THREE.CanvasTexture(trenchCanvas(name));if(name!=='ironBump')t.encoding=THREE.sRGBEncoding;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;if(turn){t.center.set(.5,.5);t.rotation=Math.PI/2;}return t;};
  const M=o=>new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.97,...o});
  const wood=tex('wood'),woodV=tex('wood',false,true),mud=tex('mud',true),burlap=tex('burlap'),iron=tex('iron'),cloth=tex('cloth');
  const m={
    mud:M({map:mud,bumpMap:mud,bumpScale:.03,color:0x5d4630,roughness:.7}),
    earth:M({map:mud,bumpMap:mud,bumpScale:.03,color:0xffffff,roughness:1}),
    wood:M({map:wood,bumpMap:wood,bumpScale:.012}),woodV:M({map:woodV,bumpMap:woodV,bumpScale:.012}),
    bag:M({map:burlap,bumpMap:burlap,bumpScale:.01,roughness:1}),
    iron:M({map:iron,bumpMap:tex('ironBump'),bumpScale:.05,roughness:.7,metalness:.35}),
    metal:M({roughness:.55,metalness:.5}),cloth:M({map:cloth,roughness:1}),plain:M({roughness:.92}),
    dark:new THREE.MeshStandardMaterial({color:0x070605,roughness:1,metalness:0}),
    lamp:new THREE.MeshStandardMaterial({color:0xffb347,emissive:0xff7a1a,emissiveIntensity:1.6,roughness:.4}),
    sign:new THREE.MeshStandardMaterial({map:tex('signs'),roughness:.95,metalness:0}),
    water:new THREE.MeshStandardMaterial({color:0x17130d,roughness:.05,metalness:.15,transparent:true,opacity:.9}),
  };
  if(typeof shineMat==='function'){shineMat(m.water,1.3);shineMat(m.metal,.22);}
  return m;
}
function trenchBagGeometry(){
  const g=new THREE.SphereGeometry(1,7,5).rotateZ(Math.PI/2),p=g.attributes.position,sq=(v,k)=>Math.sign(v)*Math.pow(Math.abs(v),k);
  for(let i=0;i<p.count;i++)p.setXYZ(i,sq(p.getX(i),.5),sq(p.getY(i),.75),sq(p.getZ(i),.6));
  g.computeVertexNormals();return g;
}
function trenchLumpGeometry(){
  const g=new THREE.SphereGeometry(1,8,4),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=1+.3*(trenchNoise(x*1.3+5.3,z*1.3+y*1.6+1.9)-.5);p.setXYZ(i,x*d,y*d,z*d);}
  g.computeVertexNormals();return g;
}
function drawTrenchNetwork2d(g){
  const t=trenchTopology();if(!t.rects.length)return;
  const inside=(x,y)=>t.rects.some(r=>inRect(x,y,r)),edges=t.boundary.filter(e=>!trenchBunkerBoundary(e)&&!trenchOpenEdge(e));
  const R=trenchRng(1916),r=(a,b)=>a+R()*(b-a),at=(e,a,off)=>e.axis==='x'?[a,e.fixed+off]:[e.fixed+off,a];
  g.save();
  // Déblais rejetés de part et d'autre : terre remuée, plus sombre que le tapis.
  for(const e of edges)for(let a=e.a;a<e.b;a+=.22){
    const [x,y]=at(e,a+r(-.1,.1),e.normal*r(.25,1.05));if(inside(x,y)||x<0||y<0||x>BW||y>BH)continue;
    g.fillStyle=R()<.7?`rgba(52,38,24,${r(.16,.34)})`:`rgba(118,96,66,${r(.1,.22)})`;g.beginPath();g.ellipse(px(x),px(y),px(r(.14,.4)),px(r(.12,.3)),r(0,3),0,7);g.fill();
  }
  // Fond : boue, flaques et piste de caillebotis, sans bordure interne aux jonctions.
  g.save();g.beginPath();for(const q of t.rects)g.rect(px(q.x),px(q.y),px(q.w),px(q.h));g.clip();
  g.fillStyle='#3a2d1e';for(const q of t.rects)g.fillRect(px(q.x),px(q.y),px(q.w),px(q.h));
  for(const q of t.rects){
    for(let i=0,n=Math.ceil(q.w*q.h*9);i<n;i++){g.fillStyle=R()<.5?`rgba(20,14,9,${r(.1,.28)})`:`rgba(110,88,58,${r(.08,.2)})`;g.beginPath();g.ellipse(px(q.x+r(0,q.w)),px(q.y+r(0,q.h)),px(r(.05,.3)),px(r(.04,.2)),r(0,3),0,7);g.fill();}
    for(let y=q.y+.06;y<q.y+q.h;y+=.12)for(let x=q.x+.06;x<q.x+q.w;x+=.12){const f=trenchFirmness(x,y);if(f>=TRENCH_WATER)continue;g.fillStyle=f<.08?'#161b1d':'#1f2224';g.beginPath();g.arc(px(x),px(y),px(.1),0,7);g.fill();}
  }
  for(const q of t.rects)for(let y=q.y+.06;y<q.y+q.h;y+=.36)for(let x=q.x+.06;x<q.x+q.w;x+=.36)if(trenchFirmness(x,y)<.05){g.strokeStyle='rgba(170,180,176,.3)';g.lineWidth=1;g.beginPath();g.ellipse(px(x),px(y),px(.12),px(.05),.4,0,3);g.stroke();}   // reflets
  t.rects.forEach((q,qi)=>{
    if(q.bunkerInterior)return;const hz=q.w>=q.h,len=hz?q.w:q.h,width=hz?q.h:q.w,tw=Math.min(1.25,width-.5);if(tw<.5)return;
    const P=(a,l)=>hz?[q.x+a,q.y+q.h/2+l]:[q.x+q.w/2+l,q.y+a];
    g.fillStyle='#2a1f15';for(const s of [-1,1]){const [x,y]=P(0,s*tw*.34-.045);g.fillRect(px(x),px(y),px(hz?len:.09),px(hz?.09:len));}
    for(let a=.14;a<len-.08;a+=.2){
      const [cx,cy]=P(a,0);if(t.rects.slice(0,qi).some(o=>inRect(cx,cy,o))||R()<.06)continue;
      const l=tw*r(.92,1.04),shade=Math.round(r(92,132));g.save();g.translate(px(cx),px(cy));g.rotate((hz?Math.PI/2:0)+r(-.05,.05));
      g.fillStyle='rgba(0,0,0,.4)';g.fillRect(px(-l/2)+1,px(-.07)+1.5,px(l),px(.15));
      g.fillStyle=`rgb(${shade},${Math.round(shade*.8)},${Math.round(shade*.58)})`;g.fillRect(px(-l/2),px(-.075),px(l),px(.15));
      g.fillStyle='rgba(255,240,205,.14)';g.fillRect(px(-l/2),px(-.075),px(l),1);g.restore();
    }
  });
  // Ombre portée des parois sur le fond.
  for(const e of edges){
    const hz=e.axis==='x',[x0,y0]=at(e,e.a,0),[x1,y1]=at(e,e.a,-e.normal*.55),grad=g.createLinearGradient(px(x0),px(y0),px(x1),px(y1));
    grad.addColorStop(0,'rgba(0,0,0,.72)');grad.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=grad;
    const d=-e.normal*.55,x=hz?e.a:e.fixed+Math.min(0,d),y=hz?e.fixed+Math.min(0,d):e.a;g.fillRect(px(x),px(y),px(hz?e.b-e.a:.55),px(hz?.55:e.b-e.a));
  }
  g.restore();
  // Revêtement de planches et étais, puis deux rangs décalés de sacs de sable.
  for(const e of edges){
    const hz=e.axis==='x',[x0,y0]=at(e,e.a,0),[x1,y1]=at(e,e.b,0);
    g.strokeStyle='#17110b';g.lineWidth=px(.16);g.beginPath();g.moveTo(px(x0),px(y0));g.lineTo(px(x1),px(y1));g.stroke();
    g.strokeStyle='#6b5338';g.lineWidth=px(.06);g.beginPath();g.moveTo(px(x0),px(y0));g.lineTo(px(x1),px(y1));g.stroke();
    const nb=Math.max(1,Math.round((e.b-e.a)/1.05));
    for(let b=0;b<=nb;b++){const [x,y]=at(e,Math.min(e.b-.08,Math.max(e.a+.08,e.a+(e.b-e.a)*b/nb)),-e.normal*.07);g.fillStyle='#4a3826';g.fillRect(px(x-.065),px(y-.065),px(.13),px(.13));g.strokeStyle='#150f0a';g.lineWidth=1;g.strokeRect(px(x-.065),px(y-.065),px(.13),px(.13));}
    for(let row=0;row<2;row++)for(let a=e.a+.18+(row?.185:0);a<e.b-.1;a+=.37){
      if(row&&R()<.25)continue;const [x,y]=at(e,a+r(-.02,.02),e.normal*(row?.27:.36));if(inside(x,y))continue;
      const k=r(.8,1.08),col=[[150,134,96],[132,120,88],[166,150,108],[116,104,78]][Math.floor(R()*4)].map(v=>Math.round(v*k*(row?1.06:.86)));
      g.save();g.translate(px(x),px(y));g.rotate((hz?0:Math.PI/2)+r(-.1,.1));
      g.fillStyle='rgba(0,0,0,.38)';g.beginPath();g.ellipse(1.5,2,px(.19),px(.12),0,0,7);g.fill();
      g.fillStyle=`rgb(${col})`;g.beginPath();g.ellipse(0,0,px(.185),px(.115),0,0,7);g.fill();g.strokeStyle='rgba(44,36,22,.85)';g.lineWidth=1;g.stroke();
      g.strokeStyle='rgba(255,246,214,.25)';g.beginPath();g.ellipse(-px(.02),-px(.02),px(.11),px(.055),0,3.3,5.6);g.stroke();
      g.strokeStyle='rgba(44,36,22,.4)';g.beginPath();g.moveTo(-px(.15),0);g.lineTo(px(.15),0);g.stroke();g.restore();
    }
  }
  g.restore();
}
// Boîte à outils commune aux tranchées et aux autres décors : matériaux, repère local, accessoires, fusion finale.
function terrainKit3d(addMesh){
  const created=[],add=(...args)=>{const mesh=addMesh(...args);created.push(mesh);return mesh;};
  const M=trenchMaterials(),PI=Math.PI;
  const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,7),CONE=new THREE.CylinderGeometry(1,.72,1,8),BAG=trenchBagGeometry(),LUMP=trenchLumpGeometry(),TORUS=new THREE.TorusGeometry(1,.09,5,14),BALL=new THREE.SphereGeometry(1,8,6);
  // Chaque élément est posé dans un repère local : X le long de la paroi, Z vers l'intérieur du boyau, Y vers le haut.
  let F=new THREE.Matrix4(),piece,R=trenchRng(1),lastPart,B=0,T=.95,groundY=()=>B;   // B : sol, T : sommet de la paroi d'appui
  const L=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),W=new THREE.Vector3();
  const r=(a,b)=>a+R()*(b-a),pick=list=>list[Math.floor(R()*list.length)];
  const tint=(hex,jitter=.2)=>{const c=new THREE.Color(hex);return c.multiplyScalar(1+(R()-.5)*jitter);};
  const part=(geo,m,name,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,colour)=>{
    const mesh=add(geo,m,0,0,0);L.compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),S.set(sx,sy,sz));mesh.applyMatrix4(L.premultiply(F));
    mesh.name=name;if(piece!==undefined)mesh.userData.terrainPieceId=piece;if(colour!==undefined)mesh.userData.tint=colour.isColor?colour:new THREE.Color(colour);return lastPart=mesh;
  };
  const world=(x,y,z)=>W.set(x,y,z).applyMatrix4(F);
  const within=(x,y,z,rx,ry,rz,fn)=>{const keep=F;F=F.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(1,1,1)));fn();F=keep;};
  // Libre de tout décor et sur le plateau : pour ce qui dépasse à l'extérieur du boyau.
  const clear=(x,z)=>{const p=world(x,0,z);return p.x>.15&&p.z>.15&&p.x<BW-.15&&p.z<BH-.15&&!G.terrain.some(t=>inRect(p.x,p.z,t));};
  const WOOD=[0x5d4c39,0x6d5a44,0x4a3d2e,0x5a544b,0x77664c],BAGS=[0x9a8c66,0xa89a72,0x857a58,0x7a7054,0xa0946e,0x8d8870],EARTH=[0x44321f,0x3a2a1c,0x4d3b28],RUST=[0x8a6a52,0x9a9a94,0x7a5038,0xa08468],STEEL=0x4a4d48,BRASS=0xb48a34,OLIVE=0x4d5238,COAT=[0x5a6a78,0x6a6654,0x4f5a4a,0x7a7262];
  const wood=(j=.3)=>tint(pick(WOOD),j),earth=()=>tint(pick(EARTH),.25);
  const sandbag=(x,y,z,k=1,ry=0,name='trench-sandbag')=>part(BAG,M.bag,name,x,y,z,.19*r(.92,1.08),.095*r(.9,1.1),.125*r(.92,1.08),r(-.04,.04),ry+r(-.1,.1),r(-.05,.05),tint(pick(BAGS),.18).multiplyScalar(k));
  const signPlane=row=>{const n=TRENCH_SIGNS.length,plane=new THREE.PlaneGeometry(1,1),uv=plane.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-(row+1-uv.getY(i))/n);return plane;};
  // ---- Accessoires ----
  const props={
    ladder(x){within(x,B+.03,.37,-.27,0,r(-.03,.03),()=>{
      for(const s of [-1,1])part(BOX,M.woodV,'trench-ladder',s*.14,.63,0,.045,1.26,.045,0,0,0,wood());
      for(let i=0;i<5;i++)if(R()>.1)part(BOX,M.wood,'trench-ladder',0,.2+i*.22,0,.3,.035,.035,0,0,r(-.04,.04),wood());});},
    crates(x){
      const n=1+Math.floor(R()*3);let top=B+.07;
      for(let i=0;i<n;i++){
        const beside=i===2,cx=x+(beside?.4:r(-.03,.03)),y=(beside?B+.07:top)+.11,ry=r(-.25,.25),colour=R()<.5?tint(OLIVE,.25):wood(.2);
        within(cx,y,.21,0,ry,0,()=>{part(BOX,M.wood,'trench-ammo-crate',0,0,0,.36,.22,.26,0,0,0,colour);for(const s of [-1,1]){part(BOX,M.wood,'trench-ammo-crate',s*.12,.115,0,.045,.02,.27,0,0,0,wood(.2));part(BOX,M.metal,'trench-ammo-crate',s*.181,0,0,.008,.05,.09,0,0,0,STEEL);}});
        if(!beside)top+=.22;
      }
      if(R()<.6){part(CONE,M.metal,'trench-mess-tin',x+r(-.08,.08),top+.035,.2,.035,.07,.035,0,0,0,tint(0x8b8c84,.2));}
    },
    rifle(x){within(x,B+.07,.3,-.23,r(-.3,.3),r(-.1,.1),()=>{
      part(BOX,M.wood,'trench-rifle',0,.3,0,.04,.6,.055,0,0,0,tint(0x4a3220,.2));part(CYL,M.metal,'trench-rifle',0,.74,-.008,.011,.34,.011,0,0,0,0x2c2d2b);
      part(BOX,M.metal,'trench-rifle',0,.36,.03,.02,.1,.03,0,0,0,0x2c2d2b);if(R()<.5)part(BOX,M.metal,'trench-bayonet',0,1,-.008,.008,.2,.02,0,0,0,0x8d9092);});},
    tools(x){
      within(x,B+.07,.26,-.2,r(-.5,.5),r(-.12,.12),()=>{part(CYL,M.woodV,'trench-shovel',0,.42,0,.014,.62,.014,0,0,0,wood());part(BOX,M.metal,'trench-shovel',0,.08,0,.12,.17,.012,0,0,0,tint(STEEL,.3));part(BOX,M.wood,'trench-shovel',0,.74,0,.09,.022,.022,0,0,0,wood());});
      if(R()<.6)within(x+.22,B+.07,.24,-.18,r(-.4,.4),r(-.1,.1),()=>{part(CYL,M.woodV,'trench-pickaxe',0,.36,0,.016,.72,.016,0,0,0,wood());part(BOX,M.metal,'trench-pickaxe',0,.7,0,.34,.03,.03,0,0,.1,tint(STEEL,.3));});
    },
    slump(x){
      for(let i=0;i<4;i++)part(LUMP,M.earth,'trench-wall-slump',x+r(-.3,.3),B+r(0,.08),r(.08,.28),r(.16,.32),r(.09,.2),r(.14,.24),0,r(0,6),0,earth());
      part(BOX,M.wood,'trench-wall-slump',x+r(-.1,.1),B+.17,.24,r(.4,.7),.03,.14,r(-.3,.3),r(-.5,.5),r(-.35,.35),wood());
    },
    casings(x){for(let i=0;i<9;i++){const cx=x+r(-.3,.3),cz=r(.12,.55);part(CYL,M.metal,'trench-spent-casing',cx,groundY(cx,cz)+.022,cz,.016,.085,.016,0,r(0,6),PI/2,tint(BRASS,.3));}
      if(R()<.5)part(BOX,M.metal,'trench-ammo-tin',x+.2,B+.13,.18,.2,.13,.1,0,r(-.3,.3),0,tint(OLIVE,.2));},
    bucket(x){part(CONE,M.metal,'trench-bucket',x,B+.15,.22,.09,.17,.09,0,0,0,tint(0x6d7068,.2));part(CYL,M.water,'trench-bucket',x,B+.215,.22,.078,.01,.078);
      if(R()<.7)part(CYL,M.metal,'trench-rum-jar',x+.24,B+.16,.2,.075,.19,.075,0,0,0,tint(0xb9a98a,.12)),part(CYL,M.metal,'trench-rum-jar',x+.24,B+.275,.2,.03,.05,.03,0,0,0,0x5a3a22);},
    brazier(x){
      part(CYL,M.metal,'trench-brazier',x,B+.24,.3,.11,.2,.11,0,0,0,tint(0x3a2a22,.2));
      for(let i=0;i<3;i++){const a=i*PI*2/3+.4;part(CYL,M.metal,'trench-brazier',x+Math.cos(a)*.09,B+.1,.3+Math.sin(a)*.09,.012,.16,.012,0,0,0,0x2a2420);}
      for(let i=0;i<6;i++){const a=r(0,6),d=r(0,.07);part(LUMP,i%2?M.lamp:M.dark,'trench-brazier-embers',x+Math.cos(a)*d,B+.345,.3+Math.sin(a)*d,.035,.025,.035,0,r(0,6),0);}
      part(CONE,M.metal,'trench-mess-tin',x+.24,B+.12,.26,.045,.06,.045,0,0,0,tint(0x8b8c84,.2));
    },
    coat(x){
      part(CYL,M.metal,'trench-coat-nail',x,T-.2,.04,.012,.08,.012,PI/2,0,0,0x2a2420);
      const colour=tint(pick(COAT),.2);part(BOX,M.cloth,'trench-greatcoat',x,T-.5,.065,.3,.56,.04,.05,0,r(-.05,.05),colour);
      for(const s of [-1,1])part(BOX,M.cloth,'trench-greatcoat',x+s*.17,T-.42,.06,.08,.36,.045,.04,0,s*.14,colour);
      if(R()<.6)props.helmet(x+r(-.02,.02),T-.2,.09,.5);
    },
    stretcher(x){within(x,B+.06,.3,-.2,0,r(-.04,.04),()=>{
      for(const s of [-1,1])part(CYL,M.woodV,'trench-stretcher',s*.15,.6,0,.016,1.2,.016,0,0,0,wood(.2));
      part(BOX,M.cloth,'trench-stretcher',0,.6,.005,.29,.86,.012,0,0,0,tint(0x8a8068,.2));if(R()<.6)part(BOX,M.cloth,'trench-stretcher',r(-.05,.05),r(.4,.7),.013,.16,.2,.004,0,0,r(-.4,.4),0x4a1512);});},
    helmet(x,y,z,tilt=0){part(LUMP,M.metal,'trench-helmet',x,y,z,.085,.06,.085,tilt,r(0,6),r(-.2,.2),tint(0x4c5548,.2));part(CYL,M.metal,'trench-helmet',x,y-.012,z,.115,.012,.115,tilt,0,lastPart.rotation.z,tint(0x4c5548,.2));},
    lantern(x){
      part(CYL,M.metal,'trench-lantern',x,T-.2,.16,.007,.1,.007,PI/2,0,0,0x1c1a18);
      part(BOX,M.metal,'trench-lantern',x,T-.27,.2,.07,.02,.07,0,0,0,0x1c1a18);part(BOX,M.lamp,'trench-lantern-glow',x,T-.32,.2,.05,.08,.05);part(BOX,M.metal,'trench-lantern',x,T-.37,.2,.07,.02,.07,0,0,0,0x1c1a18);
    },
    sign(x){
      part(BOX,M.woodV,'trench-signpost',x,(B+T+.75)/2,.1,.07,T+.75-B,.07,0,0,r(-.04,.04),wood());
      const tilt=r(-.07,.07),plane=signPlane(Math.floor(R()*(TRENCH_SIGNS.length-2)));
      part(BOX,M.wood,'trench-signboard',x,T+.56,.15,.86,.24,.035,0,0,tilt,wood(.15));part(plane,M.sign,'trench-signboard',x,T+.56,.169,.8,.2,1,0,0,tilt);
    },
    dugout(x){
      part(BOX,M.dark,'trench-dugout-entrance',x,T-.5,.032,.64,.86,.03);
      for(const s of [-1,1])part(BOX,M.woodV,'trench-dugout-frame',x+s*.37,T-.47,.08,.11,.95,.13,0,0,r(-.02,.02),wood(.2));
      part(BOX,M.wood,'trench-dugout-frame',x,T-.04,.08,.96,.12,.15,0,0,r(-.02,.02),wood(.2));
      const colour=tint(pick(COAT),.2);part(BOX,M.cloth,'trench-gas-curtain',x-.13,T-.42,.07,.36,.66,.014,.03,0,r(-.04,.04),colour);part(CYL,M.cloth,'trench-gas-curtain',x+.15,T-.13,.075,.04,.3,.04,0,0,PI/2,colour);
      for(const s of [-1,1])sandbag(x+s*.2,B+.13,.2,.8,0,'trench-dugout-step');
      if(R()<.5)props.lantern(x+.37);
    },
  };
  const finish=()=>{
  // Fusionner les éléments statiques par matériau et section : quelques dizaines
  // de dessins GPU plutôt que plusieurs milliers de planches et sacs indépendants.
  const groups=new Map(),geometries=new Set();
  for(const mesh of created){const key=mesh.material.uuid+':'+mesh.userData.terrainPieceId;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);}
  for(const meshes of groups.values()){
    const positions=[],normals=[],uvs=[],colours=[],normalMatrix=new THREE.Matrix3(),v=new THREE.Vector3(),n=new THREE.Vector3();
    for(const mesh of meshes){
      mesh.updateMatrix();normalMatrix.getNormalMatrix(mesh.matrix);
      const geo=mesh.geometry,p=geo.attributes.position,norm=geo.attributes.normal,uv=geo.attributes.uv,col=geo.attributes.color,t=mesh.userData.tint,index=geo.index,count=index?index.count:p.count;
      for(let i=0;i<count;i++){
        const k=index?index.getX(i):i;v.fromBufferAttribute(p,k).applyMatrix4(mesh.matrix);positions.push(v.x,v.y,v.z);
        if(norm){n.fromBufferAttribute(norm,k).applyMatrix3(normalMatrix).normalize();normals.push(n.x,n.y,n.z);}else normals.push(0,1,0);
        uvs.push(uv?uv.getX(k):0,uv?uv.getY(k):0);
        colours.push((col?col.getX(k):1)*(t?t.r:1),(col?col.getY(k):1)*(t?t.g:1),(col?col.getZ(k):1)*(t?t.b:1));
      }
      geometries.add(geo);if(mesh.parent)mesh.parent.remove(mesh);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
    const cast=![M.water,M.mud].includes(meshes[0].material);
    const merged=addMesh(geo,meshes[0].material,0,0,0,cast);merged.name='trench-network-batch';merged.userData.trenchParts=[...new Set(meshes.map(m=>m.name))];merged.userData.terrainPieceId=meshes[0].userData.terrainPieceId;
  }
  for(const geo of [...geometries,BOX,CYL,CONE,BAG,LUMP,TORUS,BALL])geo.dispose();
  };
  return {M,BOX,CYL,CONE,BAG,LUMP,TORUS,BALL,add,part,within,world,clear,r,pick,tint,wood,earth,sandbag,props,finish,signPlane,R:()=>R(),last:()=>lastPart,
    WOOD,BAGS,EARTH,RUST,STEEL,BRASS,OLIVE,COAT,
    seed(n){R=trenchRng(n);},frame(m){F=m;},piece(id){piece=id;},level(b,t){B=b;T=t;},ground(fn){groundY=fn||(()=>B);}};
}
function buildTrenchNetwork3d(addMesh){
  const topology=trenchTopology();if(!topology.rects.length)return;
  const K=terrainKit3d(addMesh),{M,BOX,CYL,CONE,BAG,LUMP,part,within,world,clear,r,pick,tint,wood,earth,sandbag,props,R,WOOD,BAGS,EARTH,RUST,STEEL,BRASS,OLIVE,COAT}=K,D=TRENCH_DEPTH,PI=Math.PI;
  const mudY=(x,z)=>{const p=world(x,0,z);return trenchMudHeight(p.x,p.z);};
  K.level(-D,0);K.ground(mudY);
  // ---- Fond : boue modelée, eau stagnante dans les creux ----
  K.add(trenchMudGeometry(),M.mud,0,0,0,false).name='trench-excavated-floor';
  K.add(trenchSurfaceGeometry(true,-D),M.water,0,0,0,false).name='trench-standing-water';
  const FEATURES=['ladder','crates','crates','rifle','tools','slump','casings','bucket','brazier','coat','stretcher'];
  // ---- Parois, parapets et vie du boyau, travée par travée ----
  for(const e of topology.boundary){
    if(trenchBunkerBoundary(e)||trenchOpenEdge(e))continue;
    const horizontal=e.axis==='x',length=e.b-e.a,mid=(e.a+e.b)/2,half=length/2;
    K.seed(Math.round(e.fixed*977+e.a*131+e.normal*7+(horizontal?3:11)));
    K.frame(new THREE.Matrix4().makeRotationY(horizontal?(e.normal<0?0:PI):(e.normal<0?PI/2:-PI/2)).setPosition(horizontal?mid:e.fixed,0,horizontal?e.fixed:mid));
    {const p=world(0,0,.05).clone(),t=topology.rects.find(t=>inRect(p.x,p.z,t));K.piece(t?.pieceId);}
    const bays=Math.max(1,Math.round(length/1.05)),bay=length/bays,wired=length>2.5&&R()<.55;
    let style='planks',dugouts=0,signs=0,lastFeature=-9;
    const upright=x=>{
      const top=r(.02,.16),cx=Math.min(half-.08,Math.max(-half+.08,x));
      if(R()<.3)part(CYL,M.woodV,'trench-upright',cx,(top-D)/2,.075,.062,D+top,.062,r(-.03,.03),r(0,3),r(-.03,.03),wood());
      else part(BOX,M.woodV,'trench-upright',cx,(top-D)/2,.075,.11,D+top,.11,r(-.03,.03),r(-.2,.2),r(-.03,.03),wood());
      part(BOX,M.metal,'trench-iron-fastening',cx,-.16,.133,.13,.02,.006,0,0,0,tint(0x4a3a30,.3));
      return cx;
    };
    for(let b=0;b<bays;b++){
      const x0=-half+b*bay,xc=x0+bay/2;
      if(b%3===0||R()<.15){const v=R();style=v<.5?'planks':v<.72?'iron':v<.88?'wattle':'bags';}
      part(BOX,M.earth,'trench-earth-cut',xc,-D/2,-.1,bay,D,.2,0,0,0,earth());
      let gap=false;
      if(style==='planks'){
        for(let row=0;row<5;row++){
          if(R()<.07){gap=true;continue;}
          const broken=R()<.06,len=broken?bay*r(.45,.7):bay+.04;
          part(BOX,M.wood,'trench-revetment',xc+(broken?(R()<.5?-1:1)*(bay-len)/2:r(-.02,.02)),-.115-row*.182,r(-.004,.008),len,.168,.05,r(-.03,.03),0,r(-.012,.012),wood(.35));
        }
      }else if(style==='iron'){
        part(BOX,M.iron,'trench-corrugated-iron',xc,-.47,.012,bay-.02,.92+r(-.03,.06),.03,r(-.03,.03),0,r(-.02,.02),tint(pick(RUST),.2));
        part(BOX,M.wood,'trench-revetment',xc,-.3+r(-.04,.04),.045,bay+.04,.08,.045,0,0,r(-.01,.01),wood());
      }else if(style==='wattle'){
        for(const k of [.25,.5,.75])part(CYL,M.woodV,'trench-wattle',x0+bay*k,-D/2+.02,.03,.026,D+r(0,.1),.026,r(-.03,.03),0,r(-.03,.03),tint(0x4a3b29,.3));
        for(let row=0;row<11;row++)part(CYL,M.woodV,'trench-wattle',xc,-.06-row*.083+r(-.008,.008),.03+(row%2?.02:-.012),.03*r(.8,1.15),bay+.06,.03*r(.8,1.15),0,0,PI/2+r(-.025,.025),tint(pick([0x4f3f2b,0x5d4a33,0x41352a]),.3));
      }else{
        const n=Math.max(2,Math.round(bay/.37));
        for(let row=0;row<5;row++)for(let i=0;i<n+(row%2);i++){const x=x0+(i+(row%2?0:.5))*bay/n;if(x>half-.1||x<-half+.1)continue;sandbag(x,-.1-row*.178,.035,.78+row*.02,0,'trench-sandbag-revetment');}
      }
      const post=upright(x0);if(b===bays-1)upright(half);
      if(wired)for(const s of [0,1]){const seg=bay/2,drop=.06,len=Math.hypot(seg,drop);part(BOX,M.dark,'trench-field-telephone-wire',x0+seg*(s+.5),-.235,.142,len,.014,.014,0,0,(s?1:-1)*Math.atan2(drop,seg));}
      // Entrée d'abri ou accessoire adossé à la paroi, jamais deux travées de suite.
      const roll=R();
      if(style==='planks'&&bay>=.95&&b>0&&b<bays-1&&!dugouts&&roll<.16&&b-lastFeature>1){props.dugout(xc);dugouts++;lastFeature=b;}
      else if(bay>=.8&&roll<.5&&b-lastFeature>1){props[pick(FEATURES)](xc);lastFeature=b;}
      else if(gap&&R()<.6)props.slump(xc);
      if(R()<.1)props.lantern(post);
      if(!signs&&length>5&&b>0&&R()<.12){props.sign(post);signs++;}
    }
    // Parapet : déblais en talus, sacs de sable en assises décalées, de hauteur inégale.
    const profile=Array.from({length:Math.ceil(length/1.4)+2},()=>R());
    const courses=x=>{const t=(x+half)/1.4,i=Math.floor(t),f=t-i,v=profile[i]*(1-f)+profile[i+1]*f;return v<.24?1:v<.7?2:3;};
    for(let x=-half+.15;x<half;x+=r(.4,.62)){
      const z=-.62+r(-.1,.12);if(clear(x,z-.3))part(LUMP,M.earth,'trench-spoil',x,r(-.04,.0),z,r(.36,.56),r(.09,.17),r(.3,.44),0,r(0,6),0,earth());
      const zz=-r(.85,1.02);if(R()<.6&&clear(x,zz-.2))part(LUMP,M.earth,'trench-spoil',x+r(-.2,.2),-.01,zz,r(.12,.26),r(.04,.09),r(.12,.24),0,r(0,6),0,earth());
    }
    for(let c=0;c<3;c++)for(let x=-half+.18+(c%2?.185:0);x<half-.1;x+=.37){
      if(courses(x)<=c||c===2&&R()<.12||!clear(x,-.3))continue;
      sandbag(x+r(-.02,.02),.085+c*.155+r(-.008,.008),-.31+c*.035+r(-.02,.02),.84+c*.08,R()<.1?PI/2:0);
    }
    if(horizontal)for(const s of [-1,1])if(clear(s*(half+.24),-.26))for(let c=0;c<2;c++)sandbag(s*(half+.2),.085+c*.155,-.24,.84+c*.08,-s*PI/4);
    // Sur le parapet : plaque de tir blindée, casque oublié, pelle plantée, piquets.
    for(let x=-half+r(.8,2.6);x<half-.6;x+=r(1.8,4.5)){
      if(!clear(x,-.35))continue;const v=R(),top=.085+courses(x)*.155;
      if(v<.3){part(BOX,M.metal,'trench-loophole-plate',x,.2,-.13,.52,.4,.028,r(-.08,.02),0,r(-.03,.03),tint(0x3b3d38,.25));part(BOX,M.dark,'trench-loophole-plate',x,.24,-.13,.17,.05,.034,K.last().rotation.x,0,K.last().rotation.z);}
      else if(v<.5)props.helmet(x,top+.01,-.3);
      else if(v<.7)within(x,0,-.62,r(-.3,.1),r(0,6),r(-.25,.25),()=>{part(CYL,M.woodV,'trench-shovel',0,.4,0,.014,.6,.014,0,0,0,wood());part(BOX,M.wood,'trench-shovel',0,.7,0,.09,.022,.022,0,0,0,wood());part(BOX,M.metal,'trench-shovel',0,.1,0,.12,.17,.012,0,0,0,tint(STEEL,.3));});
      else if(v<.88)for(let i=0;i<2;i++)part(CYL,M.woodV,'trench-picket',x+i*r(.5,.8),.2,-.7+r(-.1,.1),.022,.5,.022,r(-.25,.25),0,r(-.25,.25),wood());
      else part(BOX,M.wood,'trench-ammo-crate',x,.11,-.72,.36,.22,.26,0,r(0,3),r(-.1,.1),tint(OLIVE,.25));
    }
  }
  // ---- Caillebotis : une piste étroite posée sur la boue, lattes inégales ou manquantes ----
  for(let ri=0;ri<topology.rects.length;ri++){
    const q=topology.rects[ri];if(q.bunkerInterior)continue;const horizontal=q.w>=q.h,len=horizontal?q.w:q.h,width=horizontal?q.h:q.w,tw=Math.min(1.25,width-.5);
    K.seed(Math.round(q.x*313+q.y*571+q.w*17));K.piece(q.pieceId);
    K.frame(horizontal?new THREE.Matrix4().makeTranslation(q.x,0,q.y+q.h/2):new THREE.Matrix4().makeRotationY(-PI/2).setPosition(q.x+q.w/2,0,q.y));
    const covered=a=>{const p=world(a,0,0);return topology.rects.slice(0,ri).some(o=>inRect(p.x,p.z,o));};
    if(tw>=.5){
      for(let a=0;a<len;a+=3){const seg=Math.min(3,len-a);for(const s of [-1,1])part(BOX,M.wood,'trench-floor-runner',a+seg/2,-D+.05,s*tw*.34,seg-.03,.07,.09,0,r(-.008,.008),0,wood());}
      for(let a=.14;a<len-.08;a+=.2){
        if(covered(a)||R()<.06)continue;
        const broken=R()<.07,l=broken?tw*r(.35,.6):tw*r(.93,1.05);
        part(BOX,M.wood,'trench-duckboard',a,-D+.1+r(-.004,.004),broken?(R()<.5?-1:1)*(tw-l)/2:r(-.03,.03),l,.04,.15,r(-.03,.03),PI/2+r(-.05,.05),broken?r(-.12,.12):0,wood(.4));
      }
    }
    // Épaves dans la boue de part et d'autre de la piste.
    const side=width/2-.45,inner=tw/2+.22;
    if(side>inner)for(let a=r(.6,2);a<len-.5;a+=r(1.1,2.6)){
      const z=(R()<.5?-1:1)*r(inner,side);if(covered(a))continue;const y=mudY(a,z),v=R();
      if(v<.3)part(BOX,M.wood,'trench-debris',a,y+.03,z,r(.45,.9),.035,.13,r(-.08,.08),r(0,3),r(-.1,.1),wood(.4));
      else if(v<.55)for(let i=0;i<3;i++)part(LUMP,M.earth,'trench-debris',a+r(-.2,.2),y+.02,z+r(-.15,.15),r(.05,.11),r(.04,.07),r(.05,.1),0,r(0,6),0,tint(0x6a665e,.25));
      else if(v<.7)props.helmet(a,y+.04,z,r(-.5,.5));
      else if(v<.85)for(let i=0;i<7;i++){const cx=a+r(-.25,.25),cz=z+r(-.2,.2);part(CYL,M.metal,'trench-spent-casing',cx,mudY(cx,cz)+.022,cz,.016,.085,.016,0,r(0,6),PI/2,tint(BRASS,.3));}
      else{part(CYL,M.metal,'trench-tin-can',a,y+.04,z,.04,.09,.04,0,r(0,6),PI/2,tint(0x8a7a66,.3));part(CYL,M.metal,'trench-tin-can',a+.14,y+.055,z+.08,.04,.09,.04,0,0,0,tint(0x7d5a3e,.3));}
    }
  }
  K.finish();
}
// Les raccords suivent les sections lorsque le terrain est édité.
function reconnectGameTrenches(){
  if(['trenchlines','salient'].includes(G.scn.layout))return;
  if(!G.terrainPieces || !G.terrain.some(t=>t.k==='trench'))return;
  const remap=new Map(),pieces=[];
  G.terrainPieces.forEach((p,i)=>{if(p && !p.trenchConnector){remap.set(i,pieces.length);pieces.push(p);}});
  G.terrain=G.terrain.filter(t=>!t.trenchConnector).map(t=>t.pieceId===undefined?t:{...t,pieceId:remap.get(t.pieceId)});
  for(const b of G.bunkers||[])b.pieceId=remap.get(b.pieceId);
  G.manualTerrain=(G.manualTerrain||[]).filter(id=>remap.has(id)).map(id=>remap.get(id));
  if(G.terrainSelected!==null)G.terrainSelected=remap.get(G.terrainSelected)??null;
  G.terrainPieces=pieces;
  const connections=trenchConnections(G.terrain.filter(t=>t.k==='trench'));
  if(G.scn.id==='breathe')connections.push(...breatheBunkerConnections(G.terrainPieces));
  for(const p of connections){const id=G.terrainPieces.length;G.terrainPieces.push(p);G.terrain.push(...terrainPieceParts(p,id));}
}

function trenchBunkerBoundary(e){
  const x=e.axis==='x'?(e.a+e.b)/2:e.fixed,y=e.axis==='x'?e.fixed:(e.a+e.b)/2;
  return (G.terrainPieces||[]).some(p=>p.kind==='bunker' && x>=p.x-.001 && x<=p.x+p.w+.001 && y>=p.y-.001 && y<=p.y+p.h+.001);
}
// Casemates en béton de 1914–1918 : dalle épaisse et embrasures en retrait.
function bunkerConcreteMaterial(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  let seed=1917;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  g.fillStyle='#77766b';g.fillRect(0,0,256,256);
  for(let i=0;i<13000;i++){const grey=Math.floor(65+random()*110);g.fillStyle=`rgba(${grey},${grey},${Math.max(0,grey-9)},${.06+random()*.15})`;g.fillRect(random()*256,random()*256,.5+random()*2.5,.5+random()*2);}
  // Traces régulières laissées par les planches du coffrage.
  for(let y=0;y<256;y+=28){g.fillStyle='rgba(33,34,27,.22)';g.fillRect(0,y,256,1);g.fillStyle='rgba(186,183,161,.13)';g.fillRect(0,y+1,256,2);for(let i=0;i<14;i++){g.fillStyle='rgba(36,38,29,.12)';g.fillRect(random()*256,y+random()*24,8+random()*40,.7);}}
  for(let i=0;i<100;i++){g.fillStyle='rgba(24,29,23,.28)';g.beginPath();g.arc(random()*256,random()*256,.5+random()*.9,0,Math.PI*2);g.fill();}
  const texture=new THREE.CanvasTexture(c);texture.encoding=THREE.sRGBEncoding;texture.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.025,color:0xc1c1b4,roughness:.98,metalness:0});
}
function buildIntactBunker3d(p,add){
  const bottom=trenchElevation(p.x+p.w/2,p.y+p.h/2),wallHeight=1.65,top=bottom+wallHeight,entryTop=p.entrySide!=='b',roofs=[];
  const concrete=bunkerConcreteMaterial(),foundation=mat3(0x55584c,.99),steel=mat3(0x3b4239,.8),dark=mat3(0x121812,1),earth=mat3(0x4d442f,1);
  const box=(w,h,d,m,x,y,z,name)=>{const mesh=add(new THREE.BoxGeometry(w,h,d),m,x,y,z);mesh.name=name;return mesh;};
  const cx=p.x+p.w/2,cz=p.y+p.h/2,front=entryTop?p.y+p.h-.2:p.y+.2,entry=entryTop?p.y+.2:p.y+p.h-.2;
  box(p.w-.12,.13,p.h-.12,foundation,cx,bottom-.065,cz,'intact-bunker-floor');
  function embrasureWall(t,centres){
    const horizontal=t.w>=t.h,length=horizontal?t.w:t.h,thickness=horizontal?t.h:t.w,start=horizontal?t.x:t.y;
    const bandBottom=1.04,slitHeight=.16,slitWidth=horizontal?1.02:.76;
    const segment=(a,len,lo,height,name)=>{if(len<=.001)return;box(horizontal?len:thickness,height,horizontal?thickness:len,concrete,horizontal?start+a+len/2:t.x+t.w/2,bottom+lo+height/2,horizontal?t.y+t.h/2:start+a+len/2,name);};
    segment(0,length,0,bandBottom,'intact-bunker-wall');segment(0,length,bandBottom+slitHeight,wallHeight-bandBottom-slitHeight,'intact-bunker-wall');
    let cursor=0;
    for(const centre of centres){
      segment(cursor,centre-slitWidth/2-cursor,bandBottom,slitHeight,'intact-bunker-embrasure-cheek');
      const x=horizontal?start+centre:t.x+t.w/2,z=horizontal?t.y+t.h/2:start+centre;
      box(horizontal?slitWidth:.025,slitHeight,horizontal?.025:slitWidth,dark,x,bottom+bandBottom+slitHeight/2,z,'intact-bunker-embrasure');cursor=centre+slitWidth/2;
    }
    segment(cursor,length-cursor,bandBottom,slitHeight,'intact-bunker-embrasure-cheek');
  }
  for(const t of terrainPieceParts(p,0).filter(t=>t.k==='wall')){
    const isSide=t.h>t.w,isFront=!isSide && Math.abs(t.y+t.h/2-front)<.01;
    if(isFront)embrasureWall(t,[p.w*.27,p.w*.73]);
    else if(isSide)embrasureWall(t,[p.h*.54]);
    else box(t.w,wallHeight,t.h,concrete,t.x+t.w/2,bottom+wallHeight/2,t.y+t.h/2,'intact-bunker-wall');
    box(t.w,.22,t.h+.025,foundation,t.x+t.w/2,bottom+.11,t.y+t.h/2,'intact-bunker-foundation');
  }
  // Unique accès protégé depuis le boyau ; aucune avancée dans son axe de circulation.
  const doorway=1.42;
  box(2,wallHeight-doorway,.4,concrete,cx,bottom+doorway+(wallHeight-doorway)/2,entry,'intact-bunker-lintel');
  for(const sign of [-1,1])box(.1,doorway,.11,steel,cx+sign*1.02,bottom+doorway/2,entry,'intact-bunker-door-frame');
  box(.075,1.32,.83,steel,cx-1.06,bottom+.66,entry+(entryTop?.55:-.55),'intact-bunker-open-steel-door');
  // Épaisse dalle de couverture à léger débord, sans charpente ni pignon.
  roofs.push(box(p.w+.2,.44,p.h+.2,concrete,cx,top+.22,cz,'intact-bunker-roof'));
  roofs.push(box(p.w+.08,.09,p.h+.08,foundation,cx,top-.025,cz,'intact-bunker-roof-underlip'));
  const bagGeometry=new THREE.SphereGeometry(1,7,5),bagMat=mat3(0x777055,.98);
  // Quelques sacs et une mince couche de terre amortissent la silhouette de la dalle.
  roofs.push(box(p.w-.22,.055,p.h-.22,earth,cx,top+.467,cz,'intact-bunker-roof-earth'));
  for(let x=p.x+.26;x<p.x+p.w-.18;x+=.56){const bag=add(bagGeometry,bagMat,x,top+.57,front);bag.scale.set(.31,.12,.19);bag.name='intact-bunker-roof-sandbag';roofs.push(bag);}
  // Remblai au pied des flancs, contenu dans l'emprise des bâtiments.
  for(const x of [p.x+.12,p.x+p.w-.12])for(let z=p.y+.7;z<p.y+p.h-.4;z+=.6){const bank=add(bagGeometry,earth,x,-.03,z);bank.scale.set(.18,.2,.47);bank.name='intact-bunker-earth-bank';}
  // Vie de la casemate : mitrailleuses aux embrasures, visières blindées, coulures, aérations, antenne et lanterne d'entrée.
  const R=trenchRng(Math.round(p.x*311+p.y*173)),r=(a,b)=>a+R()*(b-a),out=entryTop?1:-1,face=front+out*.2;
  const gun=mat3(0x2b2d2a,.6),rust=mat3(0x5d4231,.95),stain=new THREE.MeshStandardMaterial({color:0x2e241b,roughness:1,transparent:true,opacity:.38}),glow=new THREE.MeshStandardMaterial({color:0xffb347,emissive:0xff7a1a,emissiveIntensity:1.6,roughness:.4});
  for(const f of [.27,.73]){
    const x=p.x+p.w*f,y=bottom+1.12;
    const barrel=add(new THREE.CylinderGeometry(.028,.028,.5,7),gun,x+r(-.15,.15),y,face+out*.1);barrel.rotation.x=Math.PI/2;barrel.rotation.z=r(-.25,.25);barrel.name='intact-bunker-gun-barrel';
    const jacket=add(new THREE.CylinderGeometry(.055,.055,.3,8),gun,barrel.position.x,y,face-out*.12);jacket.rotation.x=Math.PI/2;jacket.name='intact-bunker-gun-barrel';
    const visor=box(1.14,.03,.24,steel,x,bottom+1.25,face+out*.1,'intact-bunker-embrasure-visor');visor.rotation.x=out*.38;
    for(let i=0;i<4;i++){const h=r(.25,.8);box(r(.05,.14),h,.012,stain,x+r(-.5,.5),bottom+1.04-h/2,face+out*.008,'intact-bunker-rust-streak').castShadow=false;}
    for(let i=0;i<6;i++){const casing=add(new THREE.CylinderGeometry(.016,.016,.085,6),mat3(0xb48a34,.5),x+r(-.4,.4),.02,face+out*r(.15,.6));casing.rotation.set(0,r(0,6),Math.PI/2);casing.name='intact-bunker-spent-casing';}
  }
  for(let i=0;i<7;i++){const h=r(.3,1),side=R()<.5?p.x-.008:p.x+p.w+.008;box(.012,h,r(.06,.16),stain,side,top-h/2,r(p.y+.5,p.y+p.h-.5),'intact-bunker-rust-streak').castShadow=false;}
  for(const f of [.2,.8]){
    const x=p.x+p.w*f,z=cz-out*p.h*.2;
    const pipe=add(new THREE.CylinderGeometry(.07,.07,.5,8),rust,x,top+.69,z);pipe.name='intact-bunker-vent';roofs.push(pipe);
    const cowl=add(new THREE.ConeGeometry(.14,.12,8),rust,x,top+.99,z);cowl.name='intact-bunker-vent';roofs.push(cowl);
  }
  {const mast=add(new THREE.CylinderGeometry(.012,.018,1.7,5),gun,cx-p.w*.38,top+1.29,cz-out*p.h*.3);mast.rotation.z=.04;mast.name='intact-bunker-antenna';roofs.push(mast);
   for(const s of [-1,1]){const guy=add(new THREE.CylinderGeometry(.004,.004,1.5,4),gun,mast.position.x+s*.4,top+1.02,mast.position.z);guy.rotation.z=s*.6;guy.name='intact-bunker-antenna';guy.castShadow=false;roofs.push(guy);}}
  for(let i=0;i<Math.round(p.w*p.h*.6);i++){const clod=add(bagGeometry,earth,r(p.x+.3,p.x+p.w-.3),top+.5,r(p.y+.3,p.y+p.h-.3));clod.scale.set(r(.12,.3),r(.04,.08),r(.12,.3));clod.rotation.y=r(0,3);clod.name='intact-bunker-roof-earth';roofs.push(clod);}
  for(const x of [p.x+.14,p.x+p.w-.14])for(let z=p.y+.3;z<p.y+p.h-.2;z+=.56){if(R()<.25)continue;const bag=add(bagGeometry,bagMat,x,top+.57,z);bag.scale.set(.19,.12,.3);bag.rotation.y=r(-.1,.1);bag.name='intact-bunker-roof-sandbag';roofs.push(bag);}
  {const z=entry-out*.24,x=cx+1.16;box(.07,.02,.07,gun,x,bottom+1.34,z,'intact-bunker-lantern');box(.05,.08,.05,glow,x,bottom+1.29,z,'intact-bunker-lantern').castShadow=false;box(.07,.02,.07,gun,x,bottom+1.24,z,'intact-bunker-lantern');}
  return roofs;
}
function drawIntactBunkers2d(g){
  g.save();
  for(const p of G.terrainPieces||[]){if(p.kind!=='bunker')continue;
    g.fillStyle='#62675a';g.fillRect(px(p.x),px(p.y),px(p.w),px(p.h));
    g.strokeStyle='#97998a';g.lineWidth=px(.19);g.strokeRect(px(p.x+.1),px(p.y+.1),px(p.w-.2),px(p.h-.2));
    const front=p.entrySide==='b'?p.y:p.y+p.h,entry=p.entrySide==='b'?p.y+p.h:p.y;
    g.fillStyle='#161d17';for(const f of [.27,.73])g.fillRect(px(p.x+p.w*f-.51),px(front-.1),px(1.02),px(.2));
    g.strokeStyle='#222b24';g.lineWidth=px(.12);g.beginPath();g.moveTo(px(p.x+p.w/2-1),px(entry));g.lineTo(px(p.x+p.w/2+1),px(entry));g.stroke();
    g.fillStyle='#7f7859';for(let x=p.x+.25;x<p.x+p.w-.2;x+=.55){g.beginPath();g.ellipse(px(x),px(front),px(.27),px(.12),0,0,Math.PI*2);g.fill();}
  }
  g.restore();
}

function trenchOpenEdge(e){return e.axis==='x'?Math.abs(e.fixed)<1e-6 || Math.abs(e.fixed-BH)<1e-6:Math.abs(e.fixed)<1e-6 || Math.abs(e.fixed-BW)<1e-6;}
