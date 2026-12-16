'use strict';
(() => {
const stock={wood:100,stone:100,ammo:160,food:120,iron:35,coal:35};
const requirements={turret:{wood:8,stone:12,iron:6},wall:{stone:8},house:{wood:15,stone:10},mine:{wood:10,stone:15,iron:8},upgrade:{stone:10,iron:5},tower:{wood:12,stone:18,iron:8},gate:{wood:15,stone:20,iron:6},extraction:{wood:6,stone:4,iron:2}};
const $=id=>document.getElementById(id), costs={turret:50,wall:15,house:70,mine:90,upgrade:60,tower:75,gate:65,extraction:25};
const renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.setClearColor(0x172e38);
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x172e38,.018);const camera=new THREE.PerspectiveCamera(43,1,.1,300);scene.add(new THREE.HemisphereLight(0xb4dce5,0x394b34,1.25));const sun=new THREE.DirectionalLight(0xffdfab,1.65);sun.position.set(-20,35,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36});scene.add(sun);
const root=new THREE.Group();scene.add(root);const mat=(c,em)=>new THREE.MeshStandardMaterial({color:c,roughness:.9,...(em?{emissive:c,emissiveIntensity:em}:{})});const palette={ground:mat(0x566b52),edge:mat(0x354c44),stone:mat(0x677b70),dark:mat(0x253b40),cream:mat(0xc8c5a1),roof:mat(0x438e84),glow:mat(0x80ffce,1),alien:mat(0xac5970),eye:mat(0xffc870,2),gold:mat(0xe1b95f),wall:mat(0x8c9b81)};
function box(w,h,d,m,x=0,y=0,z=0,parent=root){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
const graphics=createColonyGraphics(THREE,scene,root,renderer,sun,palette);
let seed=7;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const buildings=[],aliens=[],colonists=[];let reputation=0,deliveries=0,deliveryClock=0,cityFounded=false,foodClock=0;let gold=150,kills=0,hp=100,time=0,spawn=8,income=0,selected=null,paused=false,over=false,angle=.72,distance=29,focus=new THREE.Vector3(),drag=null;
const jobs=[];
const deposits=[
 {key:'wood',name:'Bois · bosquet',x:-8,z:6,seconds:8},
 {key:'stone',name:'Pierre · carrière',x:-8,z:-6,seconds:9},
 {key:'iron',name:'Fer · filon',x:8,z:-6,seconds:10},
 {key:'coal',name:'Charbon · veine',x:10,z:2,seconds:10},
 {key:'food',name:'Vivres · culture',x:-4,z:8,seconds:8},
 {key:'gold',name:'Or · filon',x:4,z:8,seconds:12}
].map(d=>({...d,enabled:true,g:graphics.deposit(d)}));
for(const d of deposits){const button=document.createElement('button');button.dataset.deposit=d.key;button.onclick=()=>{if(!d.b){choose('extraction');build({x:d.x,z:d.z});return;}d.enabled=!d.enabled;if(d.b)d.b.enabled=d.enabled;if(!d.enabled)for(const c of colonists)if(c.job&&c.job.deposit===d){c.job=null;c.path=[];c.repath=0;}hud();};$('deposits').append(button);}

const constructionTime={wall:8,turret:14,house:18,mine:20,upgrade:12,repair:10,tower:18,gate:18,floor:18,extraction:16};
const names={wall:'Rempart',turret:'Mitrailleuse',house:'Quartier',mine:'Atelier',upgrade:'Amélioration',repair:'Réparation',tower:'Tour sur rempart',gate:'Porte de garde',floor:'Étage',extraction:'Site d’exploitation'};
const staffedTypes=new Set(['core','turret','tower','wall','gate','mine','extraction']);
function operated(b){return b.ready&&b.enabled&&colonists.some(c=>c.job&&c.job.kind==='operate'&&c.job.b===b&&!c.path.length&&Math.hypot(c.g.position.x-b.x,c.g.position.z-b.z)<(b.type==='core'?4.2:2.2));}
let lastServiceLabel='';
function gatePassable(b){return operated(b)&&!aliens.some(a=>Math.hypot(a.g.position.x-b.x,a.g.position.z-b.z)<4);}
function servicePosition(job){return job.kind==='repair'||job.kind==='operate'&&job.b.type==='core'?4:2;}
function building(type,x,z,ready=true){
 const g=new THREE.Group();g.position.set(x,0,z);root.add(g);
 const b={type,x,z,g,hp:type==='wall'?180:type==='gate'?240:100,level:1,floors:1,enabled:true,cool:0,ready};buildings.push(b);
 graphics.decorate(b);
 if(ready&&type==='house'){addColonist(x,z,b);addColonist(x,z,b);}
 return b;
}
function addColonist(x,z,home=null){const g=new THREE.Group();root.add(g);graphics.colonist(g);g.position.set(x,0,z+1.35);colonists.push({g,x,z,home,phase:random()*6,job:null,path:[],repath:0});}
function queueConstruction(b,kind){
 const job={b,kind,progress:0,total:constructionTime[kind]};jobs.push(job);
 if(kind!=='upgrade'&&kind!=='repair'&&kind!=='floor'){
  b.model=new THREE.Group();for(const child of [...b.g.children])b.model.add(child);b.g.add(b.model);b.model.visible=false;
 }
 job.site=graphics.site(b);say(names[kind]+' : chantier ouvert. Les colons vont rejoindre les travaux.');
}
function finishJob(job){
 const b=job.b;dispose(job.site);jobs.splice(jobs.indexOf(job),1);
 for(const c of colonists)if(c.job===job){c.job=null;c.path=[];}
 if(job.kind==='floor'){b.floors++;graphics.decorate(b);addColonist(b.x,b.z,b);addColonist(b.x,b.z,b);}else if(job.kind==='repair'){hp=Math.min(100,hp+35);}else if(job.kind==='upgrade'){b.level++;b.head.scale.multiplyScalar(1.12);}else{
  b.ready=true;b.model.visible=true;b.model.scale.setScalar(1);
  if(b.type==='house'){addColonist(b.x,b.z,b);addColonist(b.x,b.z,b);}
 }
 graphics.burst(b.g.position,0xe3ba71,10);say(names[job.kind]+' : travaux achevés par les colons.');
}
function routeToSite(c,job){
 const key=(x,z)=>x+','+z;
 const blocked=new Set([...buildings,...deposits].filter(b=>b!==job.b&&!(b.type==='gate'&&gatePassable(b))).map(b=>key(b.x,b.z)));
 blocked.add(key(job.b.x,job.b.z));
 const sx=Math.max(-10,Math.min(22,Math.round(c.g.position.x/2)*2)),sz=Math.max(-22,Math.min(22,Math.round(c.g.position.z/2)*2));
 const queue=[[sx,sz]],parents=new Map([[key(sx,sz),null]]);let end=null;
 for(let i=0;i<queue.length;i++){
  const [x,z]=queue[i];if(Math.abs(x-job.b.x)+Math.abs(z-job.b.z)===servicePosition(job)&&!blocked.has(key(x,z))){end=[x,z];break;}
  for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2]]){const nx=x+dx,nz=z+dz,k=key(nx,nz);if(nx< -10||nx>22||Math.abs(nz)>22||blocked.has(k)||parents.has(k))continue;parents.set(k,[x,z]);queue.push([nx,nz]);}
 }
 if(!end)return null;const path=[];for(let node=end;node;node=parents.get(key(...node)))path.unshift(new THREE.Vector3(node[0],0,node[1]));if(blocked.has(key(sx,sz)))path.shift();return path;
}
function updateBuilders(dt){
 for(let i=jobs.length-1;i>=0;i--)if(!buildings.includes(jobs[i].b)){const job=jobs[i];dispose(job.site);jobs.splice(i,1);for(const c of colonists)if(c.job===job){c.job=null;c.path=[];}}
 const reserved=b=>colonists.some(c=>c.job&&c.job.kind==='operate'&&c.job.b===b);
 const vacantSites=()=>jobs.filter(j=>colonists.filter(w=>w.job===j).length<2);
 for(const c of colonists){
  c.repath-=dt;
  const operation=c.job&&c.job.kind==='operate';
  if(operation&&(!buildings.includes(c.job.b)||!c.job.b.enabled)||c.job&&c.job.kind==='gather'&&!c.job.deposit.enabled){c.job=null;c.path=[];c.repath=0;}
  if(c.job&&(c.job.kind==='gather'||c.job.kind==='operate'&&c.job.b.type!=='core')&&vacantSites().length){c.job=null;c.path=[];c.repath=0;}
  if(c.job&&c.repath<=0){const path=routeToSite(c,c.job);if(path)c.path=path;else{c.job=null;c.path=[];}c.repath=2;}
  if(!c.job&&c.repath<=0){
   const assign=job=>{const path=routeToSite(c,job);if(!path)return false;c.job=job;c.path=path;return true;};
   const core=buildings.find(b=>b.type==='core'&&b.enabled&&!reserved(b));
   if(core)assign({kind:'operate',b:core});
   if(!c.job)for(const job of vacantSites().sort((a,b)=>c.g.position.distanceToSquared(a.b.g.position)-c.g.position.distanceToSquared(b.b.g.position)))if(assign(job))break;
   if(!c.job)for(const b of buildings.filter(b=>b.ready&&b.enabled&&staffedTypes.has(b.type)&&!reserved(b)).sort((a,b)=>(a.type==='mine'?1:0)-(b.type==='mine'?1:0)))if(assign({kind:'operate',b}))break;
   c.repath=2;
  }
  let walking=false,working=false;
  if(c.job){
   if(c.path.some(p=>[...buildings,...deposits].some(b=>b.x===p.x&&b.z===p.z&&!(b.type==='gate'&&gatePassable(b))))){c.path=[];c.repath=0;}
   if(c.path.length){const delta=c.path[0].clone().sub(c.g.position);delta.y=0;const d=delta.length();if(d<.08)c.path.shift();else{c.g.position.addScaledVector(delta.normalize(),Math.min(d,dt*2.2));c.g.rotation.y=Math.atan2(delta.x,delta.z);walking=true;}}
   else if(Math.hypot(c.g.position.x-c.job.b.x,c.g.position.z-c.job.b.z)<servicePosition(c.job)+.2){
    c.g.rotation.y=Math.atan2(c.job.b.x-c.g.position.x,c.job.b.z-c.g.position.z);
    if(c.job.kind!=='operate'){working=true;c.job.progress+=dt;if(c.job.kind==='gather'&&c.job.progress>=c.job.deposit.seconds){c.job.progress-=c.job.deposit.seconds;if(c.job.deposit.key==='gold')gold++;else stock[c.job.deposit.key]++;graphics.burst(c.job.b.g.position,0xc9a66f,3);}}
   }
  }
  graphics.animateColonist(c.g,time+c.phase,walking,working);c.g.visible=!(c.job&&c.job.kind==='operate'&&c.job.b.gunner&&operated(c.job.b));if(c.g.userData.tool)c.g.userData.tool.visible=!(c.job&&c.job.kind==='operate');
 }
 for(const job of [...jobs]){graphics.siteProgress(job.site,job.progress/job.total);if(job.b.model&&!['upgrade','repair','floor'].includes(job.kind)){job.b.model.visible=job.progress>job.total*.15;job.b.model.scale.y=Math.max(.12,job.progress/job.total);}if(job.progress>=job.total)finishJob(job);}
 for(const b of buildings)if(b.type==='extraction'&&b.deposit&&operated(b)){b.extractClock=(b.extractClock||0)+dt;if(b.extractClock>=b.deposit.seconds){b.extractClock-=b.deposit.seconds;if(b.deposit.key==='gold')gold++;else stock[b.deposit.key]+=b.deposit.key==='food'?4:1;graphics.burst(b.g.position,0xc9a66f,3);}}
 for(const b of buildings){const active=operated(b);if(b.gunner)b.gunner.visible=active;if(b.gateDoor){const friendly=colonists.some(c=>Math.hypot(c.g.position.x-b.x,c.g.position.z-b.z)<3.5),hostile=aliens.some(a=>Math.hypot(a.g.position.x-b.x,a.g.position.z-b.z)<4);b.gateDoor.position.y=THREE.MathUtils.lerp(b.gateDoor.position.y,active&&friendly&&!hostile?2.5:0,Math.min(1,dt*6));}graphics.serviceStatus(b,active);}
}
function toggleService(b){if(paused||over)return;b.enabled=!b.enabled;if(b.deposit)b.deposit.enabled=b.enabled;for(const c of colonists)if(c.job&&c.job.kind==='operate'&&c.job.b===b){c.job=null;c.path=[];c.repath=0;}say((names[b.type]||'Bastion')+' : '+(b.enabled?'affectation demandée.':'poste suspendu, colon libéré.'));hud();}
function interact(c){if(!c||paused||over)return;if(selected)return build(c);const b=buildings.find(b=>b.x===c.x&&b.z===c.z&&b.ready&&staffedTypes.has(b.type));if(b)toggleService(b);}
const bastion=building('core',0,0);const guards=[[-.95,.8],[.95,.8],[.95,-.8]].map(([x,z])=>({g:graphics.roofSoldier(bastion.g,x,z),cool:0}));for(let i=0;i<20;i++){const a=i/20*Math.PI*2,r=3.2+(i%3)*.4;addColonist(Math.cos(a)*r,Math.sin(a)*r-1.35,bastion);}
const ghost=box(1.9,.12,1.9,new THREE.MeshBasicMaterial({color:0x9df5cc,transparent:true,opacity:.55}),0,.15,0);ghost.visible=false;
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),hit=new THREE.Vector3();let cell=null;
function pick(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const intersections=ray.intersectObjects(buildings.map(b=>b.g),true);for(const intersection of intersections){let node=intersection.object,visible=true,owner=null;while(node){if(!node.visible)visible=false;const found=buildings.find(b=>b.g===node);if(found)owner=found;node=node.parent;}if(visible&&owner)return {x:owner.x,z:owner.z};}if(!ray.ray.intersectPlane(plane,hit))return null;const x=Math.round(hit.x/2)*2,z=Math.round(hit.z/2)*2;return x>=-10&&x<=22&&Math.abs(z)<=22?{x,z}:null;}
function say(text){$('message').textContent=text;}
function choose(type){selected=type;document.querySelectorAll('[data-build]').forEach(b=>b.classList.toggle('selected',b.dataset.build===type));$('hint').textContent=type==='upgrade'?'Cliquez sur une mitrailleuse pour demander son amélioration aux colons.':type?'Cliquez pour bâtir. Quartier sur quartier = étage ; tour sur rempart = poste surélevé.':'Mine sur ressource · tour sur mur · quartier sur quartier pour un étage.';ghost.visible=false;}
document.querySelectorAll('[data-build]').forEach(b=>b.onclick=()=>choose(selected===b.dataset.build?null:b.dataset.build));
function build(c){
 if(!c||!selected||over||paused)return;
 const required=requirements[selected];if(Object.entries(required).some(([k,v])=>stock[k]<v))return say('Matériaux insuffisants. Exploitez vos mines.');
 const source=deposits.find(d=>d.x===c.x&&d.z===c.z);if(selected==='extraction'){if(!source)return say('Construisez ce site sur une source de ressources.');if(source.b)return say('Cette source possède déjà son site d’exploitation.');}else if(source)return say('Cette source est réservée à son site d’exploitation.');
 const at=buildings.filter(b=>b.x===c.x&&b.z===c.z);let target=null,kind=selected;
 if(selected==='upgrade'){
  target=at.find(b=>b.type==='turret'||b.type==='tower');if(!target)return say('Choisissez une mitrailleuse ou une tour.');if(target.level>=4)return say('Niveau maximum atteint.');
 }else if(selected==='house'&&at.some(b=>b.type==='house')){target=at.find(b=>b.type==='house');kind='floor';}
 else if(selected==='tower'){
  target=at.find(b=>b.type==='wall');if(!target||!target.ready)return say('Une tour doit être construite sur un rempart terminé.');if(at.some(b=>b.type==='tower'))return say('Ce rempart porte déjà une tour.');
 }else if(at.length)return say('Cette case est déjà occupée.');
 if(target&&(!target.ready||jobs.some(j=>j.b===target)))return say('Des travaux sont déjà en cours ici.');
 if(gold<costs[selected])return say('Ducats insuffisants.');
 for(const [k,v] of Object.entries(required))stock[k]-=v;gold-=costs[selected];
 if(kind==='floor'||kind==='upgrade')queueConstruction(target,kind);
 else{const b=building(selected,c.x,c.z,false);if(selected==='tower')b.wall=target;if(selected==='extraction'){b.deposit=source;source.b=b;b.enabled=source.enabled;graphics.extraction(b);}queueConstruction(b,selected);}
 hud();
}
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button!==0&&e.button!==2)return;cell=pick(e);drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:e.button,moved:false};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{
 cell=pick(e);if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>3)drag.moved=true;
 if(drag.moved){if(drag.button===2){const scale=distance/innerHeight;focus.x-=Math.cos(angle)*dx*scale+Math.sin(angle)*dy*scale;focus.z+=Math.sin(angle)*dx*scale-Math.cos(angle)*dy*scale;}else{angle-=dx*.007;distance=Math.max(10,Math.min(70,distance+dy*.05));}}drag.x=e.clientX;drag.y=e.clientY;}
 ghost.visible=!!(selected&&cell&&!paused&&!over);if(cell){ghost.position.set(cell.x,.15,cell.z);const occupied=[...buildings,...deposits].some(b=>b.x===cell.x&&b.z===cell.z);const validOverlay=selected==='extraction'&&deposits.some(d=>d.x===cell.x&&d.z===cell.z&&!d.b)||selected==='tower'&&buildings.some(b=>b.x===cell.x&&b.z===cell.z&&b.type==='wall'&&b.ready)||selected==='house'&&buildings.some(b=>b.x===cell.x&&b.z===cell.z&&b.type==='house');ghost.material.color.setHex((occupied&&!validOverlay&&selected!=='upgrade')||gold<costs[selected]?0xff7777:0xdfc38a);}});
renderer.domElement.addEventListener('pointerup',()=>{if(drag&&drag.button===0&&!drag.moved)interact(cell);drag=null;});renderer.domElement.addEventListener('pointercancel',()=>{drag=null;});
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(10,Math.min(70,distance+e.deltaY*.025));},{passive:false});renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
const keys=new Set();addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());if(e.key==='Escape')choose(null);});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());$('pause').onclick=()=>{if(over)return;paused=!paused;$('pause').textContent=paused?'▶ Reprendre':'Ⅱ Pause';};$('repair').onclick=()=>{if(paused||over)return;if(hp>=100)return say('Le bastion est déjà en parfait état.');if(gold<40)return say('Il faut 40 or pour réparer.');if(jobs.some(j=>j.kind==='repair'))return;gold-=40;queueConstruction(buildings[0],'repair');hud();};$('restart').onclick=()=>location.reload();
function spawnAlien(){const edge=Math.floor(random()*3),g=new THREE.Group();g.position.set(edge===0?30:-8+random()*38,0,edge===0?-28+random()*56:edge===1?-30:30);root.add(g);const tough=random()<Math.min(.4,Math.max(0,time-150)/500);box(tough?.95:.65,tough?1:.65,.9,palette.alien,0,.65,0,g);for(let i of [-1,1]){box(.16,.15,.1,palette.eye,i*.2,.8,.48,g);box(.18,.5,.18,palette.dark,i*.48,.25,.2,g);box(.18,.5,.18,palette.dark,i*.48,.25,-.3,g);}graphics.alien(g,tough);g.position.y=graphics.groundHeight(g.position.x,g.position.z);aliens.push({g,unit:tough?'Infanterie lourde consacrée':'Soldat hérétique',hp:tough?65+time*.12:30+time*.08,speed:tough?1:1.5,reward:tough?12:7,phase:random()*6});}
function dispose(g){root.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
function shoot(b,a){
 if(stock.ammo<1)return;stock.ammo--;
 const start=new THREE.Vector3(b.x,b.muzzleHeight||1.25,b.z),end=a.g.position.clone().add(new THREE.Vector3(0,.8,0));
 b.head.rotation.y=Math.atan2(end.x-b.x,end.z-b.z);graphics.fire(start,end,b.head,!!b.sniper);
 graphics.burst(end,b.sniper?0xb0a188:0xffc46a,b.sniper?7:3);a.hp-=b.sniper?52:17+b.level*10;
}
function hud(){$('reputation').textContent=reputation;$('trade').textContent=(reputation*5)+' ducats au prochain appontage';const serviceBuildings=buildings.filter(b=>b.ready&&staffedTypes.has(b.type));const serviceLabels=serviceBuildings.map(b=>(b.type==='core'?'Bastion':names[b.type])+' ['+b.x+','+b.z+'] : '+(b.enabled?(operated(b)?'1/1 en poste':'0/1 requis'):'suspendu'));const display=serviceLabels.join('|');if(display!==lastServiceLabel){lastServiceLabel=display;$('services').textContent='';serviceBuildings.forEach((b,i)=>{const btn=document.createElement('button');btn.textContent=serviceLabels[i];btn.title='Suspendre ou reprendre le poste et son affectation';btn.onclick=()=>toggleService(b);$('services').append(btn);});}
for(const d of deposits){const btn=document.querySelector('[data-deposit="'+d.key+'"]');const worker=colonists.find(c=>c.job&&c.job.kind==='operate'&&c.job.b===d.b);btn.textContent=(d.enabled?'● ':'○ ')+d.name.split(' · ')[0]+' ∞ · '+(!d.b?'Mine 25 ◈':!d.b.ready?'Chantier':worker?(Math.floor((d.b.extractClock||0)/d.seconds*100)+' %'):'0/1 colon');btn.classList.toggle('selected',d.enabled);btn.title='Construire une mine sur cette source pour l’exploiter. Un colon requis ; source inépuisable.';}$('workers').textContent=colonists.filter(c=>c.job&&!['gather','operate'].includes(c.job.kind)).length+' bâtisseurs · '+colonists.filter(c=>c.job&&c.job.kind==='operate'&&c.job.b.type==='extraction').length+' mineurs · '+colonists.filter(c=>c.job&&c.job.kind==='operate'&&c.job.b.type!=='extraction').length+' en poste · '+colonists.filter(c=>!c.job).length+' libres / '+colonists.length;$('sites').textContent=jobs.length?jobs.map(j=>names[j.kind]+' '+Math.floor(j.progress/j.total*100)+' %').join(' · '):'Aucun chantier';for(const k of Object.keys(stock))$(k).textContent=Math.floor(stock[k]);$('delivery').textContent=deliveryClock<12?'En approche · '+Math.ceil(12-deliveryClock)+' s':deliveryClock<18?'Échange au quai':'Prochain convoi · '+Math.ceil(47-deliveryClock)+' s';$('objective').textContent=cityFounded?'Cité fondée · poursuivez la défense':`${colonists.length}/30 habitants · ${buildings.filter(b=>b.type==='wall'&&b.ready).length}/8 remparts · ${buildings.filter(b=>b.type==='mine'&&b.ready).length}/2 ateliers · ${deliveries}/3 convois`; $('gold').textContent=Math.floor(gold);$('people').textContent=colonists.length;$('kills').textContent=kills;$('time').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(Math.floor(time%60)).padStart(2,'0');$('hp').textContent=Math.ceil(hp)+'%';$('health').style.width=hp+'%';$('level').textContent='NIV. '+(1+Math.floor(time/90));$('repair').disabled=gold<40||hp>=100||jobs.some(j=>j.kind==='repair');document.querySelectorAll('[data-build]').forEach(b=>b.classList.toggle('poor',gold<costs[b.dataset.build]));}
function update(dt){time+=dt;deliveryClock+=dt;if(deliveryClock>=12&&deliveryClock-dt<12){deliveries++;const exchanged=reputation,paid=exchanged*5;gold+=paid;reputation=0;graphics.burst(new THREE.Vector3(-14,1,0),0xeacb86,16);say('Navire apponté : '+exchanged+' réputation échangée contre '+paid+' ducats. Aucun ravitaillement matériel.');}if(deliveryClock>=47)deliveryClock-=47;
if(!cityFounded&&colonists.length>=30&&buildings.filter(b=>b.type==='wall'&&b.ready).length>=8&&buildings.filter(b=>b.type==='mine'&&b.ready).length>=2&&deliveries>=3){cityFounded=true;say('Saint-Lazare est fondée ! La cité tient ses murs et son accès à la mer. Continuez à la défendre.');}
foodClock+=dt;if(foodClock>=60){foodClock-=60;stock.food=Math.max(0,stock.food-colonists.length);if(stock.food===0){hp=Math.max(0,hp-2);say('Les réserves de vivres sont épuisées : exploitez la culture !');}}spawn-=dt;if(spawn<=0){spawnAlien();spawn=Math.max(1,8-Math.max(0,time-90)*.025);}income+=dt;if(income>=5){income-=5;for(const b of buildings)if(operated(b)&&b.type==='mine'&&stock.iron>=1&&stock.coal>=1){stock.iron--;stock.coal--;stock.ammo+=6;}}
for(const guard of guards){guard.cool-=dt;const target=aliens.find(a=>a.hp>0&&Math.hypot(a.g.position.x,a.g.position.z)<12.5);if(operated(bastion)&&target&&guard.cool<=0){shoot({x:guard.g.position.x,z:guard.g.position.z,head:guard.g,level:0,muzzleHeight:4.2,sniper:true},target);guard.cool=2.8;}}
for(const b of buildings){if(!['turret','tower','gate'].includes(b.type)||!operated(b))continue;b.cool-=dt;const target=aliens.filter(a=>a.hp>0&&a.g.position.distanceTo(b.g.position)<(b.type==='tower'?14:8)+b.level*1.4).sort((a,c)=>a.g.position.lengthSq()-c.g.position.lengthSq())[0];if(target&&b.cool<=0){shoot({...b,muzzleHeight:b.type==='tower'?3.65:b.type==='gate'?2.7:1.25,sniper:b.type==='gate'},target);b.cool=b.type==='gate'?2.6:Math.max(.18,.8-b.level*.1);}}
for(let i=aliens.length-1;i>=0;i--){const a=aliens[i];if(a.hp<=0){reputation++;kills++;graphics.burst(a.g.position,0xd2ff70,20);dispose(a.g);aliens.splice(i,1);continue;}let target=buildings[0],best=Infinity;for(const b of buildings){const d=a.g.position.distanceTo(b.g.position);if(d<best){best=d;target=b;}}const delta=target.g.position.clone().sub(a.g.position);if(best>1.55){delta.y=0;delta.normalize();a.g.position.addScaledVector(delta,a.speed*dt);a.g.rotation.y=Math.atan2(delta.x,delta.z);a.g.position.y=graphics.groundHeight(a.g.position.x,a.g.position.z)+Math.sin(time*9+a.phase)*.08;}else if(target.type==='core'){hp=Math.max(0,hp-dt*4);}else{target.hp-=dt*17*(target.type==='wall'&&operated(target)?.45:1);if(target.hp<=0){for(const tower of buildings.filter(b=>b.wall===target)){dispose(tower.g);buildings.splice(buildings.indexOf(tower),1);}dispose(target.g);buildings.splice(buildings.indexOf(target),1);if(target.deposit)target.deposit.b=null;if(target.type==='house'&&target.ready){for(let n=colonists.length-1;n>=0;n--)if(colonists[n].home===target){dispose(colonists[n].g);colonists.splice(n,1);}}say('Un bâtiment a été détruit. Renforcez le périmètre !');}}}
updateBuilders(dt);
if(hp<=0){over=true;$('overlay').hidden=false;$('result').textContent=`Vous avez tenu ${Math.floor(time/60)} min ${Math.floor(time%60)} s et éliminé ${kills} hérétiques.`;}
}
let previous=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.max(0,Math.min((now-previous)/1000,.05));previous=now;if(!paused&&!over){update(dt);graphics.update(dt,time,deliveryClock);}const move=dt*12;if(keys.has('q')||keys.has('a')||keys.has('arrowleft'))focus.x-=move;if(keys.has('d')||keys.has('arrowright'))focus.x+=move;if(keys.has('z')||keys.has('w')||keys.has('arrowup'))focus.z-=move;if(keys.has('s')||keys.has('arrowdown'))focus.z+=move;focus.x=THREE.MathUtils.clamp(focus.x,-20,18);focus.z=THREE.MathUtils.clamp(focus.z,-18,18);camera.position.set(focus.x+Math.sin(angle)*distance,distance*.7,focus.z+Math.cos(angle)*distance);camera.lookAt(focus);renderer.render(scene,camera);hud();}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',resize);resize();hud();requestAnimationFrame(frame);
})();
