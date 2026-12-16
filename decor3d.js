'use strict';
// Détails réalistes et accessoires des décors hors tranchées : cratères, barbelés, sacs de sable, murets,
// décombres, forêts, monuments, murs en ruine, batteries et décors libres. Purement visuel.
// S'appuie sur la boîte à outils de trenches3d.js (repère local, matériaux teintés, fusion par matériau).
const craterBowlDepth=R=>Math.min(.34,.16*R+.06);   // creux du sol au centre d'un cratère (relief3d.js)
function buildDecorDetails3d(addMesh){
  if(typeof terrainKit3d!=='function')return;
  const K=terrainKit3d(addMesh),{M,BOX,CYL,CONE,BAG,LUMP,TORUS,BALL,part,within,world,clear,r,pick,tint,wood,earth,sandbag,props,R,WOOD,EARTH,STEEL,BRASS,OLIVE,COAT}=K,PI=Math.PI;
  const SPIKE=new THREE.CylinderGeometry(0,1,1,5);
  const STONE=[0x8a8578,0x77736a,0x9a9488,0x6c6a64],GREEN=[0x3f4a26,0x4c5a2c,0x34401f,0x5a5f30],MOSS=[0x46502a,0x3a4424],BONE=0xcfc6ad,WAX=0xd8cfb4,TILE=[0x8c4630,0x9a5236,0x7a3c2a],BRICK=[0x7a4334,0x8a4d3a,0x6a3a30],CHAR=[0x1e1a17,0x2a231d,0x15120f],RUSTY=[0x5a3a28,0x6a4630,0x4a3024],BLACK=0x121214,VERDIGRIS=[0x4f6a58,0x5d7461,0x6a6a4a];
  const at=(x,z,yaw=0)=>K.frame(new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z));
  const gy=(x,z)=>{if(typeof groundHeight!=='function')return 0;const p=world(x,0,z);return groundHeight(p.x,p.z);};
  const stone=(j=.2)=>tint(pick(STONE),j),green=()=>tint(pick(GREEN),.3),rusty=()=>tint(pick(RUSTY),.3),char=()=>tint(pick(CHAR),.3);
  K.level(0,.95);
  // ---- Petits éléments réutilisés par plusieurs décors ----
  const D={
    stones(x,z,n=4,spread=.25,size=.09){for(let i=0;i<n;i++){const s=size*r(.5,1.3);part(LUMP,M.earth,'decor-stone',x+r(-spread,spread),s*.4,z+r(-spread,spread),s*r(.9,1.5),s*r(.5,.9),s*r(.8,1.3),r(-.3,.3),r(0,6),0,stone());}},
    grass(x,z,n=5,h=.22){for(let i=0;i<n;i++){const hh=h*r(.6,1.3);part(SPIKE,M.plain,'decor-grass',x+r(-.09,.09),hh*.48,z+r(-.09,.09),.018,hh,.018,r(-.35,.35),0,r(-.35,.35),green());}},
    moss(x,y,z,s=.14){part(LUMP,M.plain,'decor-moss',x,y,z,s*r(.8,1.4),.025,s*r(.7,1.2),0,r(0,6),0,tint(pick(MOSS),.3));},
    candle(x,y,z,h=.11){part(CYL,M.plain,'decor-candle',x,y+h/2,z,.02,h,.02,0,0,0,tint(WAX,.12));part(LUMP,M.lamp,'decor-candle-flame',x,y+h+.022,z,.012,.026,.012);},
    skull(x,y,z){part(BALL,M.plain,'decor-skull',x,y+.045,z,.05,.047,.057,0,r(0,6),0,tint(BONE,.15));part(BOX,M.plain,'decor-skull',x,y+.012,z,.05,.025,.045,0,K.last().rotation.y,0,tint(BONE,.15));},
    wreath(x,y,z,rx=-1.1){part(TORUS,M.plain,'decor-wreath',x,y,z,.15,.15,.15,rx,0,0,green());for(let i=0;i<5;i++){const a=i*1.26+.3;part(BALL,M.plain,'decor-wreath',x+Math.cos(a)*.15,y+Math.sin(a)*.15*Math.cos(rx)+.012,z-Math.sin(a)*.15*Math.sin(rx)+.012,.022,.022,.022,0,0,0,tint(pick([0x8a1f22,0xb8a23a,0xc8c0b0]),.2));}},
    flowers(x,y,z){part(CONE,M.plain,'decor-flower-jar',x,y+.05,z,.04,.1,.04,0,0,0,tint(0x7a6a58,.2));for(let i=0;i<4;i++){const dx=r(-.05,.05),dz=r(-.05,.05),h=r(.1,.18);part(CYL,M.plain,'decor-flowers',x+dx*.6,y+.1+h/2,z+dz*.6,.005,h,.005,dz*2,0,-dx*2,green());part(BALL,M.plain,'decor-flowers',x+dx,y+.1+h,z+dz,.022,.022,.022,0,0,0,tint(pick([0x9a2428,0xc9b23c,0xd8d2c4,0x6a4a8a]),.2));}},
    crow(x,y,z){within(x,y,z,0,r(0,6),0,()=>{part(LUMP,M.plain,'decor-crow',0,.055,0,.04,.04,.075,-.35,0,0,BLACK);part(BALL,M.plain,'decor-crow',0,.1,.06,.028,.028,.03,0,0,0,BLACK);part(SPIKE,M.plain,'decor-crow',0,.097,.1,.009,.035,.009,PI/2,0,0,0x2a2a26);part(BOX,M.plain,'decor-crow',0,.035,-.085,.035,.008,.07,.3,0,0,BLACK);});},
    barrel(x,z,lying=false){within(x,lying?.2:0,z,0,r(0,6),lying?PI/2:0,()=>{
      const c=tint(pick([0x5c452c,0x4e3a26,0x66513a]),.2);part(CYL,M.woodV,'decor-barrel',0,lying?0:.25,0,.17,.5,.17,0,0,0,c);part(CYL,M.woodV,'decor-barrel',0,lying?0:.25,0,.19,.26,.19,0,0,0,c);
      for(const h of [-.19,-.09,.09,.19])part(TORUS,M.metal,'decor-barrel-hoop',0,(lying?0:.25)+h,0,Math.abs(h)>.1?.175:.192,Math.abs(h)>.1?.175:.192,.1,PI/2,0,0,rusty());});},
    wheel(x,y,z,rx,ry,rz,rad=.26){within(x,y,z,rx,ry,rz,()=>{part(TORUS,M.woodV,'decor-cart-wheel',0,0,0,rad,rad,rad*.7,0,0,0,wood());part(TORUS,M.metal,'decor-cart-wheel',0,0,0,rad*1.06,rad*1.06,rad*.3,0,0,0,rusty());for(let i=0;i<4;i++)if(R()>.15)part(BOX,M.wood,'decor-cart-wheel',0,0,0,rad*1.9,.028,.028,0,0,i*PI/4,wood());part(CYL,M.woodV,'decor-cart-wheel',0,0,0,.05,.08,.05,PI/2,0,0,wood());});},
    beams(x,z){const n=2+Math.floor(R()*3),a=r(0,6);for(let i=0;i<n;i++){const l=r(.9,1.7),lean=i?r(-.12,.12):r(.2,.5);part(BOX,M.wood,'decor-charred-beam',x+r(-.25,.25),.08+i*.06+Math.abs(Math.sin(lean))*l*.4,z+r(-.25,.25),l,r(.09,.14),r(.09,.14),r(-.1,.1),a+r(-.7,.7),lean,R()<.6?char():wood());}},
    door(x,z){within(x,.05,z,r(-.12,.05),r(0,6),r(-.1,.1),()=>{part(BOX,M.wood,'decor-fallen-door',0,0,0,.52,.045,1.05,0,0,0,tint(pick([0x4a5a4e,0x5a4a36,0x6a3a2c]),.2));for(const s of [-.3,.3])part(BOX,M.wood,'decor-fallen-door',0,.03,s,.5,.02,.1,0,0,0,wood(.2));part(BALL,M.metal,'decor-fallen-door',.19,.045,.05,.022,.022,.022,0,0,0,BRASS);});},
    chair(x,z){within(x,0,z,R()<.6?PI/2+r(-.2,.2):0,r(0,6),0,()=>{const c=wood(.2);part(BOX,M.wood,'decor-chair',0,.26,0,.26,.03,.26,0,0,0,c);for(const sx of [-1,1])for(const sz of [-1,1])if(R()>.12)part(BOX,M.woodV,'decor-chair',sx*.11,sz<0?.3:.13,sz*.11,.03,sz<0?.6:.26,.03,0,0,0,c);for(const h of [.42,.55])part(BOX,M.wood,'decor-chair',0,h,-.11,.22,.05,.02,0,0,0,c);});},
    stove(x,z){within(x,0,z,0,r(0,6),r(-.08,.08),()=>{part(BOX,M.metal,'decor-stove',0,.22,0,.34,.36,.28,0,0,0,tint(0x2a2622,.2));for(const sx of [-1,1])for(const sz of [-1,1])part(BOX,M.metal,'decor-stove',sx*.14,.03,sz*.11,.03,.06,.03,0,0,0,0x1e1c1a);part(BOX,M.metal,'decor-stove',0,.2,.143,.16,.14,.01,0,0,0,rusty());part(CYL,M.metal,'decor-stove',.08,.6,-.06,.045,.42,.045,0,0,r(-.15,.15),rusty());part(CYL,M.metal,'decor-stove',.08,.83,-.06,.045,.3,.045,r(.6,1.2),0,0,rusty());});},
    bed(x,z){within(x,0,z,0,r(0,6),r(-.06,.06),()=>{const c=rusty();for(const e of [-.48,.48]){for(const s of [-.22,.22])part(CYL,M.metal,'decor-bedstead',s,e<0?.26:.18,e,.014,e<0?.52:.36,.014,0,0,0,c);part(CYL,M.metal,'decor-bedstead',0,e<0?.5:.34,e,.012,.44,.012,0,0,PI/2,c);part(CYL,M.metal,'decor-bedstead',0,.2,e,.01,.44,.01,0,0,PI/2,c);}for(const s of [-.22,.22])part(BOX,M.metal,'decor-bedstead',s,.16,0,.02,.02,.96,0,0,0,c);if(R()<.7)part(BOX,M.cloth,'decor-bedstead',0,.19,r(-.1,.1),.4,.05,.7,r(-.05,.05),0,r(-.08,.08),tint(pick(COAT),.25));});},
    tiles(x,z){for(let i=0;i<12;i++)part(BOX,M.plain,'decor-roof-tiles',x+r(-.35,.35),.02+R()*.07,z+r(-.35,.35),r(.12,.2),.018,r(.14,.24),r(-.3,.3),r(0,6),r(-.3,.3),tint(pick(TILE),.2));},
    bricks(x,z,stack=false){if(stack){for(let l=0;l<3;l++)for(let i=0;i<3-l;i++)part(BOX,M.plain,'decor-bricks',x+(i-(2-l)/2)*.2,.045+l*.09,z,.18,.08,.09,0,r(-.08,.08),0,tint(pick(BRICK),.2));}else for(let i=0;i<10;i++)part(BOX,M.plain,'decor-bricks',x+r(-.3,.3),.03+R()*.05,z+r(-.3,.3),.18,.08,.09,r(-.4,.4),r(0,6),r(-.4,.4),tint(pick(BRICK),.2));},
    rebar(x,z){for(let i=0;i<4;i++){const h=r(.3,.75);part(CYL,M.metal,'decor-rebar',x+r(-.2,.2),h*.45,z+r(-.2,.2),.011,h,.011,r(-.6,.6),0,r(-.6,.6),rusty());}D.stones(x,z,3,.2,.12);},
    windowFrame(x,z){within(x,.06,z,PI/2+r(-.15,.15),r(0,6),0,()=>{const c=tint(pick([0x6a665a,0x5a4a36]),.2);for(const s of [-.2,.2])part(BOX,M.wood,'decor-window-frame',s,0,0,.04,.62,.04,0,0,0,c);for(const s of [-.3,0,.3])part(BOX,M.wood,'decor-window-frame',0,s,0,.44,.04,.04,0,0,0,c);});},
    shell(x,y,z,rx,ry){within(x,y,z,rx,ry,0,()=>{part(CYL,M.metal,'decor-dud-shell',0,0,0,.075,.34,.075,0,0,0,tint(0x5a5a52,.2));part(SPIKE,M.metal,'decor-dud-shell',0,.25,0,.075,.16,.075,0,0,0,tint(0x5a5a52,.2));part(CYL,M.metal,'decor-dud-shell',0,-.13,0,.079,.03,.079,0,0,0,tint(BRASS,.2));});},
    grave(x,z,ry=0){within(x,0,z,0,ry,0,()=>{part(BOX,M.metal,'decor-rifle-grave',0,.38,0,.035,.76,.05,r(-.08,.08),0,r(-.1,.1),tint(0x3a2a1e,.2));props.helmet(0,.78,0,r(-.3,.3));part(LUMP,M.earth,'decor-rifle-grave',0,.0,.32,.24,.09,.5,0,0,0,earth());});},
    sign(x,z,ry,row){within(x,0,z,0,ry,r(-.08,.08),()=>{part(BOX,M.woodV,'decor-warning-sign',0,.38,0,.05,.76,.05,0,0,0,wood());part(BOX,M.wood,'decor-warning-sign',0,.66,.035,.56,.19,.03,0,0,r(-.06,.06),wood(.15));part(K.signPlane(row),M.sign,'decor-warning-sign',0,.66,.052,.52,.16,1,0,0,K.last().rotation.z);});},
    machineGun(x,y,z,ry){within(x,y,z,0,ry,0,()=>{
      const c=tint(0x2e302c,.2);part(CYL,M.metal,'decor-machine-gun',.2,.2,0,.048,.46,.048,0,0,PI/2,c);part(CYL,M.metal,'decor-machine-gun',.5,.2,0,.018,.16,.018,0,0,PI/2,c);part(BOX,M.metal,'decor-machine-gun',-.14,.2,0,.24,.11,.07,0,0,0,c);
      for(const s of [-1,1])part(BOX,M.wood,'decor-machine-gun',-.29,.2,s*.045,.07,.1,.02,0,0,0,wood());
      for(const [a,l] of [[0,.34],[2.4,.3],[-2.4,.3]])part(CYL,M.metal,'decor-machine-gun',Math.cos(a)*.11,.1,Math.sin(a)*.11,.013,l,.013,Math.sin(a)*.75,0,-Math.cos(a)*.75,c);
      part(BOX,M.metal,'decor-machine-gun',-.08,.07,.17,.2,.13,.1,0,r(-.2,.2),0,tint(OLIVE,.2));part(BOX,M.metal,'decor-machine-gun',-.08,.17,.09,.03,.012,.14,.5,0,0,tint(BRASS,.2));});},
    campfire(x,z){for(let i=0;i<8;i++){const a=i*PI/4;part(LUMP,M.earth,'decor-campfire',x+Math.cos(a)*.17,.03,z+Math.sin(a)*.17,r(.04,.065),r(.03,.05),r(.04,.065),0,r(0,6),0,stone());}
      for(let i=0;i<4;i++)part(CYL,M.woodV,'decor-campfire',x+r(-.04,.04),.05,z+r(-.04,.04),.022,.26,.022,0,i*.8,PI/2+r(-.2,.2),char());
      for(let i=0;i<4;i++)part(LUMP,M.lamp,'decor-campfire-embers',x+r(-.06,.06),.07,z+r(-.06,.06),.025,.018,.025,0,r(0,6),0);
      for(const s of [-1,1])part(CYL,M.woodV,'decor-campfire',x+s*.24,.21,z,.012,.44,.012,0,0,s*.1,wood());part(CYL,M.woodV,'decor-campfire',x,.41,z,.01,.52,.01,0,0,PI/2,wood());part(CONE,M.metal,'decor-campfire',x,.27,z,.06,.09,.06,0,0,0,0x1a1816);part(CYL,M.metal,'decor-campfire',x,.36,z,.004,.1,.004,0,0,0,0x1a1816);},
  };
  // Accessoires militaires posés au sol, adossés à une face (repère : X le long, Z vers l'extérieur).
  const FLOOR_PROPS=['crates','crates','casings','bucket','tools','rifle','barrel','bricks','stones','bags','brazier'];
  const floorProp=x=>{
    const kind=pick(FLOOR_PROPS);
    if(kind==='barrel')D.barrel(x,.24,R()<.2);else if(kind==='bricks')D.bricks(x,.2,true);else if(kind==='stones')D.stones(x,.2,6,.22,.11);
    else if(kind==='bags'){for(let i=0;i<3;i++)sandbag(x+(i-1)*.36,.085,.2,.85);for(let i=0;i<2;i++)sandbag(x+(i-.5)*.36,.24,.2,.9);}
    else props[kind](x);
  };
  const footing=(len,n,size)=>{for(let i=0;i<n;i++){const x=r(-len/2,len/2),z=r(.02,.22);if(clear(x,z+.05))part(LUMP,M.earth,'decor-wall-footing',x,r(0,.03),z,size*r(.6,1.5),size*r(.4,.9),size*r(.6,1.2),0,r(0,6),0,stone());}};
  for(const t of G.terrain){
    const horiz=t.w>=t.h,len=horiz?t.w:t.h,width=horiz?t.h:t.w,cx=t.x+t.w/2,cz=t.y+t.h/2,owner=G.terrainPieces&&G.terrainPieces[t.pieceId];
    K.seed(Math.round(t.x*733+t.y*419+t.w*53+t.h*29)+t.k.length);K.piece(t.pieceId);
    const along=()=>horiz?at(t.x,cz,0):at(cx,t.y,-PI/2);   // origine au début de la pièce, X le long
    if(t.k==='crater'){
      // ---- Cratère : mare au fond, mottes sur la lèvre, éjectas, éclats et épaves ----
      const rad=Math.min(t.w,t.h)/2,depth=craterBowlDepth(rad);at(cx,cz);
      if(rad>=.9&&R()<.75)part(CYL,M.water,'crater-water',0,-depth*.62,0,rad*.27,.004,rad*.27);
      for(let i=0,n=Math.round(rad*10);i<n;i++){const a=r(0,6.28),d=rad*r(.58,.93),s=rad*r(.05,.11)+.03;part(LUMP,M.earth,'crater-rim-clod',Math.cos(a)*d,r(.06,.2),Math.sin(a)*d,s*r(.9,1.5),s*r(.5,.9),s*r(.9,1.4),0,r(0,6),0,earth());}
      for(let i=0,n=Math.round(rad*12);i<n;i++){const a=r(0,6.28),d=rad*r(1.04,1.75),x=Math.cos(a)*d,z=Math.sin(a)*d,s=r(.03,.08);if(clear(x,z))part(LUMP,M.earth,'crater-ejecta',x,gy(x,z)+s*.3,z,s*r(.9,1.6),s*r(.5,.9),s,0,r(0,6),0,R()<.25?stone():earth());}
      for(let i=0,n=3+Math.round(rad*3);i<n;i++){const a=r(0,6.28),d=rad*r(.1,.9),x=Math.cos(a)*d,z=Math.sin(a)*d;part(BOX,M.metal,'crater-shrapnel',x,(d<rad*.45?gy(x,z):.1)+.02,z,r(.05,.14),.012,r(.03,.07),r(-.6,.6),r(0,6),r(-.6,.6),tint(0x2a2826,.3));}
      if(rad>=1.4){const a=r(0,6.28),d=rad*.25,x=Math.cos(a)*d,z=Math.sin(a)*d;D.shell(x,gy(x,z)+.05,z,r(.7,1.2),r(0,6));}
      const a=r(0,6.28),v=R(),x=Math.cos(a)*rad*.92,z=Math.sin(a)*rad*.92;
      if(v<.3)D.grave(x,z,-a+PI/2);else if(v<.55)D.wheel(Math.cos(a)*rad*.4,gy(Math.cos(a)*rad*.4,Math.sin(a)*rad*.4)+.1,Math.sin(a)*rad*.4,r(.9,1.3),r(0,6),0);
      else if(v<.8)for(let i=0;i<3;i++)part(BOX,M.wood,'crater-splintered-plank',x*r(.3,.8),.14+i*.03,z*r(.3,.8),r(.4,.8),.03,.1,r(-.4,.4),r(0,6),r(-.3,.3),R()<.5?char():wood());
      else props.helmet(x*.4,gy(x*.4,z*.4)+.05,z*.4,r(-.6,.6));
    }else if(t.k==='wire'){
      // ---- Barbelés : chevaux de frise, queues de cochon, fils bas emmêlés, lambeaux et boîtes d'alerte ----
      along();const hw=width/2;
      for(const a of [.42,len-.42]){
        for(const s of [-.28,.28])for(const tilt of [-.72,.72])part(BOX,M.woodV,'wire-knife-rest',a+s,.3,0,.055,.92,.055,tilt,0,0,wood());
        part(CYL,M.woodV,'wire-knife-rest',a,.34,0,.03,.78,.03,0,0,PI/2,wood());
      }
      for(let a=.9;a<len-.6;a+=r(.9,1.4))for(const s of [-1,1]){const z=s*hw*r(.55,.8),h=r(.55,.75);part(CYL,M.metal,'wire-screw-picket',a,h/2,z,.012,h,.012,r(-.15,.15),0,r(-.15,.15),rusty());for(const k of [.55,.98])part(TORUS,M.metal,'wire-screw-picket',a,h*k,z,.03,.03,.03,0,PI/2,0,rusty());}
      for(let i=0,n=Math.round(len*2.2);i<n;i++)part(BOX,M.metal,'wire-low-tangle',r(.3,len-.3),r(.05,.34),r(-hw*.7,hw*.7),r(.7,1.5),.012,.012,0,r(-.7,.7),r(-.25,.25),tint(0x3a2c24,.3));
      for(let i=0,n=1+Math.round(len/2.5);i<n;i++)part(BOX,M.cloth,'wire-torn-cloth',r(.4,len-.4),r(.3,.5),r(-.2,.2),r(.1,.18),r(.16,.3),.008,r(-.2,.2),r(0,3),r(-.2,.2),tint(pick(COAT),.25));
      for(let i=0,n=Math.round(len/1.6);i<n;i++)part(CYL,M.metal,'wire-alarm-tin',r(.4,len-.4),r(.2,.32),r(-.2,.2),.03,.075,.03,r(-.3,.3),0,r(-.3,.3),tint(0x8a7a66,.3));
      if(R()<.6){const a=r(.8,len-.8);props.helmet(a,.06,r(-hw*.5,hw*.5),r(-.5,.5));}
      if(R()<.7&&clear(-.25,hw*.5)){const p=world(-.25,0,hw*.5).clone(),keep=horiz?-PI/2:PI;K.frame(new THREE.Matrix4().makeRotationY(keep+r(-.3,.3)).setPosition(p.x,0,p.z));D.sign(0,0,0,TRENCH_SIGNS.length-1-Math.floor(R()*2));along();}
      for(let i=0,n=Math.round(len*1.2);i<n;i++){const x=r(.2,len-.2),z=r(-hw,hw);part(LUMP,M.earth,'wire-churned-mud',x,.0,z,r(.08,.2),r(.02,.05),r(.08,.18),0,r(0,6),0,earth());}
    }else if(t.k==='low'&&t.style!=='wall'){
      // ---- Sacs de sable : assises décalées sur deux rangs, crête inégale, poste de tir ----
      along();const deep=Math.min(.16,Math.max(0,width/2-.14));
      const crest=Array.from({length:Math.ceil(len/1.2)+2},()=>R()),high=x=>{const k=x/1.2,i=Math.floor(k),f=k-i;return crest[i]*(1-f)+crest[i+1]*f>.45;};
      for(let c=0;c<4;c++)for(const z of (c<2&&deep>.05?[-deep,deep]:[0]))for(let x=.19+(c%2?.185:0);x<len-.12;x+=.37){
        if(c===3&&!high(x)||c===2&&R()<.06)continue;
        sandbag(x+r(-.02,.02),.085+c*.15+r(-.008,.008),z+r(-.02,.02),.82+c*.06,R()<.08?PI/2:0,'low-sandbag');
      }
      for(const x of [.02,len-.02])for(let c=0;c<2;c++)sandbag(x,.085+c*.15,0,.84,PI/2,'low-sandbag');
      const top=x=>.085+(high(x)?4:3)*.15-.06,side=R()<.5?1:-1;
      if(len>=3.2){const x=len/2+r(-.4,.4);D.machineGun(x,top(x)-.03,0,side*PI/2);for(let i=0;i<10;i++){const cx2=x+r(-.3,.3),z=-side*r(.4,.7);if(clear(cx2,z))part(CYL,M.metal,'trench-spent-casing',cx2,.02,z,.016,.085,.016,0,r(0,6),PI/2,tint(BRASS,.3));}}
      for(let x=r(.5,1.2);x<len-.3;x+=r(.9,1.8)){
        const v=R();if(len>=3.2&&Math.abs(x-len/2)<.8)continue;
        if(v<.3)props.helmet(x,top(x)+.045,r(-.05,.05));
        else if(v<.5)part(BOX,M.metal,'trench-ammo-tin',x,top(x)+.065,0,.2,.13,.1,0,r(-.4,.4),0,tint(OLIVE,.2));
        else if(v<.7)within(x,top(x)+.03,0,0,side*PI/2+r(-.3,.3),0,()=>{part(BOX,M.wood,'trench-rifle',0,0,0,.6,.04,.055,0,0,0,tint(0x4a3220,.2));part(CYL,M.metal,'trench-rifle',.44,.008,0,.011,.34,.011,0,0,PI/2,0x2c2d2b);});
        else if(v<.85)part(CONE,M.metal,'trench-mess-tin',x,top(x)+.035,r(-.05,.05),.04,.07,.04,0,0,0,tint(0x8b8c84,.2));
      }
      for(let x=r(.4,1);x<len-.3;x+=r(1.2,2.4)){const z=-side*(width/2+.24);if(!clear(x,z))continue;const v=R();
        if(v<.4){part(BOX,M.wood,'trench-ammo-crate',x,.11,z,.36,.22,.26,0,r(-.3,.3),0,R()<.5?tint(OLIVE,.25):wood(.2));}
        else if(v<.6)D.grass(x,z,5);else if(v<.75)sandbag(x,.085,z,.8,r(0,3),'low-sandbag');
      }
    }else if(t.k==='low'){
      // ---- Muret de pierre : éboulis au pied, mousse sur le faîte, herbes folles ----
      along();
      for(const s of [-1,1])for(let x=r(.1,.5);x<len;x+=r(.25,.6)){const z=s*(width/2+r(.04,.2));if(clear(x,z))D.stones(x,z,1+Math.floor(R()*2),.06,r(.06,.13));}
      for(let x=r(.2,.6);x<len;x+=r(.4,.9))D.moss(x,.585,r(-width*.3,width*.3),r(.08,.16));
      for(const s of [-1,1])for(let x=r(.2,.8);x<len;x+=r(.5,1.1)){const z=s*(width/2+r(.06,.16));if(clear(x,z))D.grass(x,z,4+Math.floor(R()*3),r(.16,.3));}
      const s=R()<.5?1:-1,x=r(.6,len-.6),z=s*(width/2+.1);
      if(clear(x,z+s*.2)){const v=R();if(v<.35)D.wheel(x,.27,z,s*.32,0,0);else if(v<.6)D.barrel(x,s*(width/2+.24));else if(v<.8)within(x,0,z,-s*.2,0,r(-.1,.1),()=>{part(CYL,M.woodV,'trench-shovel',0,.36,0,.014,.62,.014,0,0,0,wood());part(BOX,M.metal,'trench-shovel',0,.05,0,.12,.17,.012,0,0,0,tint(STEEL,.3));});else props.helmet(x,.6,0,r(-.2,.2));}
      if(R()<.5)D.crow(r(.5,len-.5),.58,0);
    }else if(t.k==='rubble'){
      // ---- Décombres : poutres calcinées, mobilier brisé, tuiles, ferrailles ----
      at(t.x,t.y);const inRuin=owner&&['building','corner'].includes(owner.kind),n=Math.max(2,Math.round(t.w*t.h/(inRuin?3.2:1.9)));
      const kinds=['beams','door','chair','stove','bed','tiles','bricks','rebar','windowFrame','barrel','tiles','beams','wheel','bucket'],spots=[];
      for(let i=0,tries=0;i<n&&tries<60;tries++){
        const x=r(.45,t.w-.45),z=r(.45,t.h-.45);if(spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<.85))continue;spots.push([x,z]);
        const kind=kinds[(i*5+Math.floor(R()*3))%kinds.length];i++;
        if(kind==='wheel')D.wheel(x,.12,z,r(1.1,1.4),r(0,6),0);else if(kind==='bucket'){at(t.x+x,t.y+z,r(0,6));props.bucket(0);at(t.x,t.y);}else if(kind==='barrel')D.barrel(x,z,R()<.5);else D[kind](x,z);
      }
      for(let i=0,k=Math.round(t.w*t.h*.5);i<k;i++)part(BOX,M.wood,'decor-splinters',r(.3,t.w-.3),r(.03,.2),r(.3,t.h-.3),r(.25,.6),.03,r(.04,.09),r(-.4,.4),r(0,6),r(-.3,.3),R()<.4?char():wood(.4));
      if(!inRuin&&R()<.5)D.crow(r(.6,t.w-.6),.3,r(.6,t.h-.6));
    }else if(t.k==='forest'){
      // ---- Forêt : souches éclatées, chandelles mortes, fougères, litière, corbeaux, bivouac ----
      at(t.x,t.y);const area=t.w*t.h,trees=forestTrees(t).map(q=>[q.x-t.x,q.y-t.y]),spots=trees.slice();
      const free=(x,z,d)=>!spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<d);
      for(let i=0,tries=0,n=Math.round(area/5);i<n&&tries<80;tries++){
        const x=r(.4,t.w-.4),z=r(.4,t.h-.4);if(!free(x,z,.6))continue;spots.push([x,z]);i++;
        const rad=r(.1,.19),snag=R()<.35,h=snag?r(1,2.1):r(.14,.4),bark=tint(pick([0x3a2c20,0x44352a,0x2e241c]),.25);
        part(CYL,M.woodV,'forest-stump',x,h/2,z,rad*(snag?.8:1),h,rad*(snag?.8:1),r(-.06,.06),r(0,6),r(-.06,.06),bark);part(CYL,M.woodV,'forest-stump',x,.05,z,rad*1.35,.1,rad*1.35,0,r(0,6),0,bark);
        for(let k=0;k<4;k++){const a=k*1.6+r(0,.8);part(SPIKE,M.woodV,'forest-stump',x+Math.cos(a)*rad*.5,h+r(.05,.14),z+Math.sin(a)*rad*.5,rad*.3,r(.14,.34),rad*.3,r(-.25,.25),0,r(-.25,.25),tint(0x8a7352,.25));}
        if(snag){const a=r(0,6),l=r(.4,.8);part(CYL,M.woodV,'forest-stump',x+Math.cos(a)*l*.4,h*.6,z+Math.sin(a)*l*.4,.035,l,.035,Math.sin(a)*1.1,0,-Math.cos(a)*1.1,bark);if(R()<.6)D.crow(x,h+.12,z);}
        else if(R()<.4)D.moss(x,h+.005,z,rad*.8);
      }
      for(let i=0,n=Math.round(area*1.3);i<n;i++){const x=r(.2,t.w-.2),z=r(.2,t.h-.2);part(CYL,M.plain,'forest-leaf-litter',x,.006+R()*.006,z,r(.1,.3),.004,r(.08,.22),0,r(0,6),0,tint(pick([0x5a4424,0x6a5028,0x4a3a22,0x70582a]),.3));}
      for(let i=0,n=Math.round(area*1.1);i<n;i++){const x=r(.2,t.w-.2),z=r(.2,t.h-.2);if(R()<.55)D.grass(x,z,5+Math.floor(R()*3),r(.18,.36));else for(let k=0;k<6;k++){const a=k*1.05+r(0,.3);part(BOX,M.plain,'forest-fern',x+Math.cos(a)*.1,.08,z+Math.sin(a)*.1,.26,.006,.07,0,-a,.5,green());}}
      for(let i=0,n=Math.round(area/3);i<n;i++){const l=r(.5,1.3);part(CYL,M.woodV,'forest-fallen-branch',r(.4,t.w-.4),.035,r(.4,t.h-.4),.022,l,.022,0,r(0,6),PI/2+r(-.08,.08),tint(0x3a2c20,.3));}
      for(const [x,z] of trees){if(R()<.5)D.moss(x+r(-.15,.15),.02,z+r(-.15,.15),r(.18,.3));if(R()<.3)for(let k=0;k<3;k++){const a=r(0,6);part(BALL,M.plain,'forest-mushroom',x+Math.cos(a)*.24,.05,z+Math.sin(a)*.24,.03,.018,.03,0,0,0,tint(pick([0xb09070,0x9a3a2a,0xc8b89a]),.2));part(CYL,M.plain,'forest-mushroom',x+Math.cos(a)*.24,.02,z+Math.sin(a)*.24,.008,.045,.008,0,0,0,tint(WAX,.1));}}
      if(area>=14)for(let tries=0;tries<40;tries++){const x=r(.8,t.w-.8),z=r(.8,t.h-.8);if(!free(x,z,.9))continue;D.campfire(x,z);if(R()<.7){at(t.x+x+.45,t.y+z,r(0,6));props.crates(0);at(t.x,t.y);}break;}
    }else if(t.k==='landmark'){
      // ---- Monuments : statue drapée, cierges allumés, couronnes, ex-voto ----
      at(cx,cz,(t.turn||0)*PI/2);const style=t.style||'statue',hx=t.w/2,hz=t.h/2,st=()=>stone(.12);
      if(style==='statue'){
        part(BOX,M.earth,'statue-pedestal',0,.44,0,.72,.06,.72,0,0,0,st());part(BOX,M.earth,'statue-pedestal',0,.69,0,.6,.5,.6,0,0,0,st());part(BOX,M.earth,'statue-pedestal',0,.96,0,.72,.07,.72,0,0,0,st());
        part(BOX,M.metal,'statue-plaque',0,.69,.305,.34,.2,.012,0,0,0,tint(pick(VERDIGRIS),.15));
        const c=st();
        part(CONE,M.earth,'statue-figure',0,1.34,0,.21,.7,.18,PI,0,0,c);part(CONE,M.earth,'statue-figure',0,1.82,0,.17,.3,.12,0,0,0,c);
        part(BALL,M.earth,'statue-figure',0,2.07,.01,.085,.095,.09,0,0,0,c);part(BALL,M.earth,'statue-figure',0,2.085,-.03,.11,.115,.11,0,0,0,c);
        for(const s of [-1,1]){part(CYL,M.earth,'statue-figure',s*.13,1.8,.06,.05,.34,.05,.55,0,s*.5,c);part(BALL,M.earth,'statue-figure',s*.035,1.67,.15,.04,.04,.04,0,0,0,c);}
        part(BOX,M.metal,'statue-sword',0,1.3,.17,.04,.72,.014,0,0,0,tint(pick(VERDIGRIS),.15));part(BOX,M.metal,'statue-sword',0,1.66,.17,.22,.03,.03,0,0,0,tint(pick(VERDIGRIS),.15));part(BALL,M.metal,'statue-sword',0,1.75,.17,.03,.03,.03,0,0,0,tint(pick(VERDIGRIS),.15));
        part(TORUS,M.metal,'statue-halo',0,2.1,-.09,.15,.15,.08,0,0,0,tint(0x8a7a3c,.15));
        for(let i=0;i<5;i++)part(BOX,M.earth,'statue-figure',r(-.12,.12),r(1.05,1.6),.165+R()*.01,.02,r(.25,.5),.012,0,0,r(-.08,.08),c);   // plis du drapé
        if(R()<.7)D.crow(R()<.5?.12:-.12,1.95,0);
        D.wreath(r(-.1,.1),.56,.36,-1.25);
      }else if(style==='shrine'){
        part(BOX,M.metal,'shrine-roof-cross',0,2.2,0,.05,.36,.05,0,0,0,tint(0x8a7a3c,.15));part(BOX,M.metal,'shrine-roof-cross',0,2.26,0,.2,.05,.05,0,0,0,tint(0x8a7a3c,.15));
        for(let i=0;i<5;i++)D.candle(r(-.26,.26),.41,r(.0,.3),r(.06,.14));
        for(const s of [-1,1])for(let i=0;i<2;i++)part(BOX,M.plain,'shrine-ex-voto',s*.45,.8+i*.22,.33,.12,.09,.012,0,0,r(-.06,.06),tint(pick([0xc8c0a8,0xa89a78]),.15));
        D.flowers(-.3,.41,.36);part(CYL,M.metal,'shrine-lamp',0,1.46,.2,.004,.16,.004,0,0,0,0x1c1a18);part(BOX,M.lamp,'shrine-lamp',0,1.36,.2,.04,.05,.04);
        for(let i=0;i<3;i++)D.moss(r(-.5,.5),1.56+R()*.06,r(-.3,.3),.1);
      }else{
        const red=tint(0x5a1a18,.15);
        part(BOX,M.cloth,'altar-cloth',0,1.086,0,.56,.012,t.h*.72,0,0,0,red);for(const s of [-1,1])part(BOX,M.cloth,'altar-cloth',0,.95,s*t.h*.355,.56,.28,.012,0,0,0,red);
        part(BOX,M.metal,'altar-cloth',0,.9,t.h*.362,.2,.02,.004,0,0,0,BRASS);part(BOX,M.metal,'altar-cloth',0,.9,t.h*.362,.02,.14,.004,0,0,0,BRASS);
        for(const s of [-.4,.4])part(LUMP,M.lamp,'decor-candle-flame',s,1.345,0,.014,.03,.014);
        part(CYL,M.metal,'altar-chalice',.16,1.11,.1,.035,.012,.035,0,0,0,BRASS);part(CYL,M.metal,'altar-chalice',.16,1.15,.1,.008,.08,.008,0,0,0,BRASS);part(CONE,M.metal,'altar-chalice',.16,1.215,.1,.04,.06,.04,0,0,0,BRASS);
        for(const s of [-1,1])part(BOX,M.plain,'altar-book',-.14+s*.062,1.105,.1,.12,.02,.17,0,0,s*.12,tint(0xd6ccb0,.1));part(BOX,M.plain,'altar-book',-.14,1.094,.1,.27,.012,.19,0,0,0,0x3a1a16);
        part(BOX,M.metal,'altar-cross',0,1.33,-.22,.04,.46,.04,0,0,0,tint(0x8a7a3c,.15));part(BOX,M.metal,'altar-cross',0,1.42,-.22,.2,.04,.04,0,0,0,tint(0x8a7a3c,.15));
        D.skull(.02,1.09,-.08);
      }
      // Offrandes au pied du socle, côté face.
      for(let i=0,n=3+Math.floor(R()*4);i<n;i++){const x=r(-hx*.85,hx*.85),z=hz+r(.06,.22);if(clear(x,z))D.candle(x,0,z,r(.05,.13));}
      if(clear(hx*.5,hz+.2)&&R()<.7)D.flowers(r(-hx*.7,hx*.7),0,hz+r(.12,.24));
      if(style!=='statue'&&clear(0,hz+.2))D.wreath(r(-.3,.3),.14,hz+.07,-1.2);
      if(R()<.6&&clear(-hx-.15,0))D.skull(-hx-r(.1,.2),0,r(-.3,.3));
      for(const s of [-1,1])for(let i=0;i<3;i++){const x=s*(hx+r(.03,.14)),z=r(-hz,hz);if(clear(x,z))D.grass(x,z,4,r(.14,.26));}
      for(let i=0;i<4;i++)D.moss(r(-hx,hx)*.9,.225,(R()<.5?-1:1)*hz*r(.82,.95),.1);
    }else if(t.k==='wall'&&!(owner&&['building','bunker'].includes(owner.kind))){
      // ---- Murs en ruine isolés et angles : éboulis au pied, accessoires adossés ----
      for(const s of [1,-1]){
        K.frame(horiz?new THREE.Matrix4().makeRotationY(s>0?0:PI).setPosition(cx,0,s>0?t.y+t.h:t.y):new THREE.Matrix4().makeRotationY(s>0?PI/2:-PI/2).setPosition(s>0?t.x+t.w:t.x,0,cz));
        footing(len,Math.round(len*2.6),.09);
        for(let x=-len/2+r(.5,1.2);x<len/2-.4;x+=r(1.3,2.4)){if(R()<.4||!clear(x,.25)||!clear(x-.3,.3)||!clear(x+.3,.3))continue;within(x,0,0,0,0,0,()=>floorProp(0));}
        for(let x=-len/2+r(.2,.6);x<len/2;x+=r(.6,1.3))if(clear(x,.12))D.grass(x,r(.05,.14),3+Math.floor(R()*3),r(.14,.28));
      }
    }else if(t.k==='battery'&&t.warbandBattery){
      // ---- Pièce d'artillerie : roues, bouclier, flèche et munitions ----
      at(cx,cz);const c=tint(0x4a5044,.15);
      for(const s of [-1,1]){D.wheel(0,.44,s*.46,0,0,0,.31);}
      part(CYL,M.metal,'battery-axle',0,.44,0,.035,.96,.035,PI/2,0,0,c);part(BOX,M.metal,'battery-shield',.32,.72,0,.04,.62,.86,0,0,-.12,c);
      part(BOX,M.metal,'battery-trail',-.55,.3,0,1,.08,.14,0,0,.32,c);part(BOX,M.metal,'battery-trail',-1.02,.15,0,.06,.16,.3,0,0,0,c);
      for(let i=0;i<5;i++){const x=-.2+i*.1,z=.75;part(CYL,M.metal,'battery-shells',x,.27,z,.045,.26,.045,0,0,0,tint(BRASS,.2));part(SPIKE,M.metal,'battery-shells',x,.45,z,.045,.1,.045,0,0,0,tint(0x5a5a52,.2));}
      part(BOX,M.wood,'trench-ammo-crate',-.3,.23,-.72,.46,.22,.3,0,r(-.3,.3),0,tint(OLIVE,.25));
    }
  }
  // ---- Décors libres du tapis : tombes, tonneaux, arbres morts ----
  K.piece(undefined);
  for(const d of ((G.layer&&G.layer.items)||[])){
    K.seed(Math.round(d.x*911+d.y*353));at(d.x,d.y,r(0,6));
    if(d.k==='cross'){part(LUMP,M.earth,'decor-grave-mound',0,.0,.45,.28,.1,.55,0,0,0,earth());if(R()<.5)props.helmet(0,1.04,0,r(-.3,.3));if(R()<.5)D.wreath(0,.2,.1,-1.2);D.grass(r(-.3,.3),r(.2,.8),4);if(R()<.4)D.candle(.15,0,.12,.07);}
    else if(d.k==='barrel'){for(const h of [.14,.72])part(TORUS,M.metal,'decor-barrel-hoop',0,h,0,.405,.405,.12,PI/2,0,0,rusty());part(CYL,M.metal,'decor-barrel-hoop',0,.43,0,.412,.05,.412,0,0,0,rusty());part(CYL,M.woodV,'decor-barrel',0,.86,0,.36,.02,.36,0,0,0,wood());if(R()<.6)part(CONE,M.metal,'trench-mess-tin',r(-.1,.1),.905,r(-.1,.1),.05,.07,.05,0,0,0,tint(0x8b8c84,.2));if(R()<.5)D.barrel(.62,r(-.2,.2),true);}
    else if(d.k==='tree'){for(let i=0;i<3;i++){const l=r(.5,1.1);part(CYL,M.woodV,'forest-fallen-branch',r(-.6,.6),.04,r(-.6,.6),.03,l,.03,0,r(0,6),PI/2,tint(0x2a2018,.3));}D.grass(r(-.3,.3),r(-.3,.3),5);if(R()<.6)D.crow(0,2.62,0);}
    else D.stones(0,0,5,.4,.1);
  }
  K.finish();SPIKE.dispose();
}
