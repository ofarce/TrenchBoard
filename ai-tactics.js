'use strict';
// IA de scénario. Sources, limites et correspondance des variantes : docs/IA-STRATEGIES.md.
const aiScenarioActive = () => !!G && ['claim','supply','train'].includes(G.scn?.id);
const AI_FAMILIES = {
  newantioch:{cover:1.3, assault:1, cohesion:1.2},
  trenchpilgrim:{cover:1, assault:1.4, cohesion:1.4},
  processionofthesacredaffliction:{cover:1, assault:1.5, cohesion:1.4},
  ironsultanate:{cover:1.2, assault:1, cohesion:1},
  hereticlegion:{cover:1.2, assault:1.1, cohesion:.8},
  hereticnavalraiders:{cover:1.1, assault:1.3, cohesion:1},
  cultoftheblackgrail:{cover:1, assault:1.4, cohesion:1.3},
  courtofthesevenheadedserpent:{cover:1.2, assault:1.2, cohesion:1.2}
};
// Ajustements d'heuristique, pas des bonus de règles. Les profils réels restent prioritaires.
const AI_VARIANTS = {
  papalstatesinterventionforce:{cover:1.5, cohesion:1.5}, eirerangers:{cover:1.5, assault:1.1},
  stortruppenofthefreestateofprussia:{assault:1.5, cohesion:1.3}, kingdomofalbaassaultdetatchment:{assault:1.6},
  expeditionaryforcedofabyssinia:{assault:1.2, cohesion:1.4}, redbrigade:{assault:1.5, cohesion:1.4},
  cavalcadeofthetenthplague:{assault:1.5, cohesion:1.4}, warpilgimageofsaintmethodius:{cover:1.3, assault:1.1},
  theknightsofsaintlazarus:{assault:1.5, cohesion:1.2}, processionoftheblessedflock:{cohesion:1.8},
  fidaiofalamut:{cover:1.5, assault:1.3}, houseofwisdom:{cohesion:1.5}, defendersoftheironwall:{cover:1.6, assault:.8},
  trenchghosts:{cover:1.1, assault:.9}, knightsofavarice:{cover:1.5, assault:1.1},
  dirgeofthegreathegemon:{cover:1.3, assault:.9, cohesion:1.5}, thegreathunger:{assault:1.7, cohesion:1.6},
  drownedchoir:{cohesion:1.9}, leviathanshoal:{assault:1.7, cohesion:1.4},
  cathedraofpride:{cover:1.5}, goldenseatofgreed:{cover:1.3}, fleshdivanoflust:{assault:1.4, cohesion:1.5},
  blackklismosofenvy:{cover:1.4}, devouringthroneofgluttony:{assault:1.5, cohesion:1.5},
  hungeringthroneofgluttony:{assault:1.5, cohesion:1.5}, ironcuruleofwrath:{assault:1.7, cohesion:1.5}, silkbedofsloth:{cover:1.5}
};
function aiFactionProfile(fid){
  const family = Object.keys(AI_FAMILIES).find(k => fid.replace(/^fc_(cf_)?/,'').startsWith(k));
  const variant = Object.keys(AI_VARIANTS).find(k => fid.endsWith('_'+k));
  return Object.assign({cover:1, assault:1, cohesion:1}, AI_FAMILIES[family], AI_VARIANTS[variant]);
}
const aiPointGoal = (id, p, type, radius=1) => ({id, type, cx:p.x, cy:p.y, x:p.x-radius, y:p.y-radius, w:radius*2, h:radius*2});
const aiGoalDistance = (u, g) => Math.max(0, rectDist(u.x,u.y,g)-u.r);
const aiVisibleFoes = u => foes(u).filter(e => (!['deploy','terrain'].includes(G.phase) || e.placed) && !isHidden(e));
function aiUnitRole(u){
  const p = aiFactionProfile(SETUP[u.side].fid);
  const guns = u.ranged.map(id => WEAPONS[id]).filter(Boolean);
  const fireSupport = guns.some(w => w.range >= 24 && (w.kw.includes('heavy') || u.rD >= 2));
  const support = u.abil.has('hymns') || u.abil.has('dread') || u.abil.has('cleric') || u.school || u.philosophy || /Castigator|Matagot Hag|Desecrated Saint/.test(u.def.n);
  const durable = Math.max(0,-armTotal(u)) + (u.kw.has('tough') ? 1 : 0) + (u.regen || 0);
  return {p, fireSupport, support, durable, runner:Math.max(1,u.move)/6 + (u.fly ? .4 : 0) - (fireSupport ? .7 : 0) - (support ? .5 : 0) - Math.max(0,u.cost-65)/180};
}
// Même règle de contrôle que claimControl, sans modifier les positions réelles.
function aiClaimControlAt(o, moved, point){
  const units = alive(); const xy = u => u === moved ? point : u;
  const on = s => units.filter(u => u.side === s && inRect(xy(u).x,xy(u).y,o)).length;
  const near = s => units.filter(u => u.side === s && inRect(xy(u).x,xy(u).y,{x:o.x-1-u.r,y:o.y-1-u.r,w:o.w+2+2*u.r,h:o.h+2+2*u.r})).length;
  const a=on(0),b=on(1); if(a&&!b)return 0;if(b&&!a)return 1;
  const na=near(0),nb=near(1);return na>nb?0:nb>na?1:-1;
}
function aiCriticalObjective(u){
  if(G.scn.id !== 'claim') return null;
  return (G.objectives || []).find(o => claimControl(o) === u.side && aiClaimControlAt(o,u,{x:-100,y:-100}) !== u.side) || null;
}
// Réservations publiques de destinations : elles empêchent de concentrer toute la bande sur une seule caisse.
function aiAssigned(u, id){
  const orders = G.aiOrders || {};
  return friends(u).filter(f => {const order=orders[f.id];
    return !f.down && order?.turn===G.turn && order.id===id && (!order.area || (id.startsWith('claim:') ? rectDist(f.x,f.y,order.area)>f.r+1 : !inRect(f.x,f.y,order.area)));
  }).length;
}
function aiRememberGoal(u,g){
  if(g){ G.aiOrders = G.aiOrders || {}; G.aiOrders[u.id] = {id:g.id,turn:G.turn,area:{x:g.x,y:g.y,w:g.w,h:g.h}}; }
  return g;
}
function aiClaimGoal(u){
  const held = aiCriticalObjective(u);
  if(held) return Object.assign({id:'claim:'+held.i,type:'hold'},held);
  let best=null,bs=-Infinity;
  for(const o of G.objectives || []){
    const enemy=aiVisibleFoes(u).filter(e => rectDist(e.x,e.y,o) <= e.r+1).length;
    const own=friends(u).filter(f => rectDist(f.x,f.y,o) <= f.r+1).length;
    const id='claim:'+o.i, reserved=aiAssigned(u,id), ctrl=claimControl(o);
    const relief=ctrl===u.side && enemy===0 && reserved===0 && friends(u).some(f=>inRect(f.x,f.y,o)&&f.cost>u.cost+35&&(aiUnitRole(f).fireSupport||aiUnitRole(f).support));
    const need=Math.max(0,enemy+1-own-reserved);
    const value=(ctrl===u.side ? (relief?20:4) : 24)+Math.min(3,need)*4-(need===0&&!relief?20:0);
    const score=value-aiGoalDistance(u,o)*1.1-reserved*5;
    if(score>bs){bs=score;best=Object.assign({id,type:ctrl===u.side?'support':'claim'},o);}
  }
  return best;
}
function aiSupplyGoal(u){
  const caches=(G.caches || []).filter(c=>c.alive);let best=null,bs=-Infinity;
  const defender=u.side===G.defender,role=aiUnitRole(u);
  for(const [i,c] of (G.caches || []).entries()){
    if(!c.alive)continue;const id='cache:'+i;
    const danger=aiVisibleFoes(u).reduce((s,e)=>s+Math.max(0,12-edge(e,c))/4,0);
    const guards=friends(u).filter(f=>edge(f,c)<=5).length;
    const score=(defender?danger*6-guards*5:20)-Math.hypot(c.x-u.x,c.y-u.y)-aiAssigned(u,id)*8;
    if(score>bs){bs=score;best=aiPointGoal(id,c,defender?'guard':'raid',defender?3:Math.max(.6,u.r+c.r+.7));if(!defender)best.cache=c;}
  }
  // Un tireur défensif couvre les approches au lieu de s'entasser sur le marqueur.
  if(best && defender && role.fireSupport) best.type='guard';
  return caches.length ? best : null;
}
function aiTrainGoal(u){
  if(!G.train || u.carry)return null;let best=null,bs=-Infinity;
  const role=aiUnitRole(u);
  const points=doorPoints().filter(d=>d.wagon.crates===null || d.wagon.crates>0).map(d=>({p:{x:d.x+(d.side===0?-1:1),y:d.y},id:'wagon:'+d.wagon.id,door:d,open:d.open,capacity:d.wagon.crates ?? 2}));
  (G.train.loose || []).forEach(c=>points.push({p:c,id:'loose:'+c.id,open:true,capacity:1}));
  for(const q of points){
    const distance=Math.hypot(u.x-q.p.x,u.y-q.p.y);
    const score=28+(q.open?5:0)+role.runner*3-distance-aiAssigned(u,q.id)*10/Math.max(1,q.capacity);
    if(score>bs){bs=score;
      if(q.door?.wagon.id===1 && !trainLevel(u)){const ramp={x:q.p.x,y:u.y<24?18:30};best=aiPointGoal(q.id,ramp,'ramp',.35);}
      else {best=aiPointGoal(q.id,q.p,'wagon',Math.max(.7,u.r+.6));best.interaction=q.door || q.p;}
    }
  }
  const carriers=friends(u).filter(f=>f.carry);
  if(carriers.length && (role.runner<.5 || !best)){
    const c=carriers.sort((a,b)=>edge(u,a)-edge(u,b))[0];
    if(!best || edge(u,c)<10) best=aiPointGoal('escort:'+c.id,c,'escort',3);
  }
  if(!best && G.turn<=G.maxTurns-2 && !trainDeedCompleted('koth',u.side)) best=aiPointGoal('hill',G.train.battery,'hill',3);
  return best;
}
function aiScenarioGoal(u){
  if(!aiScenarioActive())return null;
  let goal=G.scn.id==='claim'?aiClaimGoal(u):G.scn.id==='supply'?aiSupplyGoal(u):aiTrainGoal(u);
  if(!goal && G.scn.id==='supply' && !(G.caches||[]).some(c=>c.alive)){const vp=supplyVP();if(vp[u.side]>vp[1-u.side])goal=aiPointGoal('preserve:'+u.id,u,'hold',1);}
  if(!goal){const t=aiVisibleFoes(u).sort((a,b)=>(b.carry?30:0)-(a.carry?30:0)+edge(u,a)-edge(u,b))[0];
    if(t)goal=aiPointGoal('intercept:'+t.id,t,'intercept',wantsMelee(u)?1:Math.max(2,...u.ranged.map(id=>WEAPONS[id].range*.4)));}
  return aiRememberGoal(u,goal);
}
function aiGoalContains(u,p,goal){
  if(goal.type==='exit')return Math.min(p.x-u.r,BW-p.x-u.r,p.y-u.r,BH-p.y-u.r)<=.6;
  if(goal.cache)return edge(p,goal.cache)<=1;
  if(goal.interaction)return Math.hypot(p.x-goal.interaction.x,p.y-goal.interaction.y)-u.r<=1;
  return inRect(p.x,p.y,goal);
}
// Distances inverses depuis toutes les cellules de destination, avec coûts du terrain,
// ennemis et interdiction de couper diagonalement un coin infranchissable.
function aiGoalField(u,goal,R){
  const dist=new Float64Array(GN*GN).fill(Infinity),heap=new Heap();
  for(let k=0;k<dist.length;k++){
    const [x,y]=cellXY(k);
    if(!R.blockedCell(k) && aiGoalContains(u,{x,y,r:u.r},goal)){dist[k]=0;heap.push(0,k);}
  }
  const dx=[1,-1,0,0,1,1,-1,-1],dy=[0,0,1,-1,1,-1,1,-1];
  while(heap.size){
    const [d,k]=heap.pop();if(d!==dist[k])continue;
    const x=k%GN,y=(k/GN)|0;
    for(let n=0;n<8;n++){
      const nx=x+dx[n],ny=y+dy[n];if(nx<0||ny<0||nx>=GN||ny>=GN)continue;
      const nk=ny*GN+nx;if(R.blockedCell(nk))continue;
      if(n>=4&&(R.blockedCell(y*GN+nx)||R.blockedCell(ny*GN+x)))continue;
      const nd=d+CS*(n<4?1:1.4142)*Math.max(R.st.mul[k],R.st.mul[nk]);
      if(nd<dist[nk]){dist[nk]=nd;heap.push(nd,nk);}
    }
  }
  return dist;
}
function aiCoverAt(u,p){ return G.terrain.some(t=>t.cover&&(t.k==='trench'?inRect(p.x,p.y,t):rectDist(p.x,p.y,t)<=u.r+.3)); }
function aiExposure(u,p,en=aiVisibleFoes(u)){
  let risk=0;
  for(const e of en){
    if(e.down)continue;const d=Math.hypot(p.x-e.x,p.y-e.y)-u.r-e.r;
    if(!e.acted && d<e.move+3)risk+=(Math.max(0,e.mD)+1)*Math.max(0,1-d/(e.move+4));
    const w=e.ranged.map(id=>WEAPONS[id]).filter(Boolean).sort((a,b)=>b.range-a.range)[0];
    if(w && d<=w.range && hasLOS(e,p))risk+=(Math.max(0,e.rD)+1)*(d<=w.range/2?1:.5)*(aiCoverAt(u,p)?.5:1);
  }
  return risk;
}
function aiPositionScore(u,p,goal,distance,context){
  const {role,en}=context;let s=0;
  if(Number.isFinite(distance))s-=distance*3;
  if(aiGoalContains(u,p,goal))s+=12;
  s+=(aiCoverAt(u,p)?4:0)*role.p.cover;
  s-=aiExposure(u,p,en)*role.p.cover*(u.blood>=3?2:1)/(1+role.durable*.25);
  if(wantsMelee(u) && goal.type!=='hold'){
    const d=Math.min(Infinity,...en.filter(e=>aiScenarioTargetBonus(u,e)>0).map(e=>Math.hypot(p.x-e.x,p.y-e.y)-u.r-e.r));
    s+=Math.max(0,8-d)*role.p.assault;
  }
  if(G.scn.id==='claim'){
    for(const o of G.objectives || []){
      const before=claimControl(o),after=aiClaimControlAt(o,u,p);
      if(after===u.side)s+=36+(G.turn===G.maxTurns?12:0);
      if(before===u.side && after!==u.side)s-=70;
      if(before===1-u.side && after!==1-u.side)s+=16;
    }
  }
  if(goal.type==='guard'){
    const threat=en.filter(e=>Math.hypot(e.x-goal.cx,e.y-goal.cy)<12);
    s+=threat.some(e=>hasLOS(p,e))?5:0;
    if(role.fireSupport && p.x===u.x && p.y===u.y && bestShot(u))s+=12;
  }
  // Cohésion locale : fireteams et auras, sans abandonner un objectif pour se regrouper.
  for(const f of friends(u)){
    const d=Math.hypot(p.x-f.x,p.y-f.y)-u.r-f.r;
    if(u.ft && u.ft===f.ft && d<=8)s+=3*role.p.cohesion;
    if((f.abil.has('hymns')||f.abil.has('dread')||f.abil.has('cleric')||/Castigator|Matagot Hag/.test(f.def.n)) && d<=6)s+=2*role.p.cohesion;
    if(d<1.5 && en.some(e=>e.gren.some(id=>WEAPONS[id]?.blast)))s-=3;
  }
  if(/Lazarist Communicant of the Flock/.test(u.def.n) && !friends(u).some(f=>/Castigator/.test(f.def.n)&&Math.hypot(p.x-f.x,p.y-f.y)-u.r-f.r<=6))s-=14;
  if((u.ups||[]).includes('Chewa'))s+=friends(u).filter(f=>Math.hypot(p.x-f.x,p.y-f.y)-u.r-f.r<3).length*role.p.cohesion;
  if(/dirgeofthegreathegemon/.test(SETUP[u.side].fid) && /Bereaved/.test(u.def.n) && friends(u).some(f=>/Executor|Plague Knight/.test(f.def.n)&&Math.hypot(p.x-f.x,p.y-f.y)<=18))s+=4;
  if(/defendersoftheironwall/.test(SETUP[u.side].fid) && u.ranged.includes('siegejez') && friends(u).some(f=>Math.hypot(p.x-f.x,p.y-f.y)-u.r-f.r<=1))s+=4;
  if(role.fireSupport && !u.used.shoot && en.some(e=>u.ranged.some(id=>WEAPONS[id]?.range>=edge(p,e)&&hasLOS(p,e))))s+=5;
  return s;
}
async function aiScenarioMove(u,dash=false,goal=aiScenarioGoal(u),retreat=false){
  if(!goal || u.dead || u.down)return false;
  const mode=retreat?'retreat':dash?'dash':'move',budget=moveBudget(u,mode);
  if(budget<=0)return false;
  const R=reachOf(u,budget,retreat?'retreat':'move'),field=aiGoalField(u,goal,R);
  const context={role:aiUnitRole(u),en:aiVisibleFoes(u)};
  const start={x:u.x,y:u.y,r:u.r};let best=-1,bs=aiPositionScore(u,start,goal,field[R.s],context);
  // Chaque cellule est examinée : pas de dépendance à la parité ou à l'identifiant du modèle.
  for(let k=0;k<R.dist.length;k++){
    if(R.dist[k]<.3 || !cellOK(u,R,k,budget,retreat?'retreat':'move') || !Number.isFinite(field[k]))continue;
    const [x,y]=cellXY(k),p={x,y,r:u.r};
    let score=aiPositionScore(u,p,goal,field[k],context)-R.dist[k]*.03;
    for(let step=k;step>=0;step=R.prev[step])if(R.st.danger[step]){score-=12;break;}
    if(score>bs+.1){bs=score;best=k;}
  }
  if(best<0)return false;
  await doMoveTo(u,best,R,mode);return true;
}
function aiScenarioDashNeeded(u){
  if(!aiScenarioActive() || u.dead || u.down || u.carry || u.used.dash || u.hevShot || touching(u).length)return false;
  const goal=aiScenarioGoal(u);if(!goal || goal.type==='hold' || aiGoalContains(u,u,goal))return false;
  // Seuls les retards vers un objectif justifient le jet risqué ; Move a déjà eu lieu.
  return goal.type!=='guard' || !bestShot(u);
}
function aiScenarioTargetBonus(u,t){
  if(!aiScenarioActive())return 0;
  if(G.scn.id==='train')return t.carry?80:nearWagon(t,3)?18:0;
  if(G.scn.id==='claim')return (G.objectives || []).some(o=>rectDist(t.x,t.y,o)<=t.r+1)?28:0;
  if(u.side===G.defender){
    const cs=(G.caches || []).filter(c=>c.alive);
    const near=cs.some(c=>edge(t,c)<=t.move+2);
    const gun=cs.some(c=>t.ranged.some(id=>WEAPONS[id]?.kw.includes('heavy')&&edge(t,c)<=WEAPONS[id].range&&hasLOS(t,c)));
    return gun?65:near?40:0;
  }
  return (G.caches || []).some(c=>c.alive&&edge(t,c)<5)?22:0;
}
function aiScenarioChargeAllowed(u,t){
  if(!aiScenarioActive())return true;
  const held=aiCriticalObjective(u);
  if(held && !inRect(t.x,t.y,held))return false;
  const goal=aiScenarioGoal(u);
  if(goal && G.scn.id!=='claim' && aiScenarioTargetBonus(u,t)===0 && aiGoalDistance(t,goal)>6)return false;
  return true;
}
function aiScenarioChoose(side){
  const units=ready(side);let best=null,bs=-Infinity;
  for(const u of units){
    const goal=aiScenarioGoal(u),role=aiUnitRole(u);
    let s=touching(u).length?35:0;
    if(u.carry)s+=70;
    if(G.scn.id==='supply'&&side===G.attacker&&(cacheTargets(u,'melee').length||cacheTargets(u,'ranged').length))s+=60;
    const shot=bestShot(u);if(shot)s+=Math.min(30,shot.s/5)+aiScenarioTargetBonus(u,shot.t)/3;
    if(goal)s+=Math.max(0,18-aiGoalDistance(u,goal))+role.runner*3;
    if(u.down)s-=12;
    if(s>bs){bs=s;best=u;}
  }
  return best;
}
function aiForcePriority(u){
  const role=aiUnitRole(u);let s=u.cost/12+role.durable*2+(role.support?5:0);
  if(u.side===G.attacker)s+=u.ranged.some(id=>WEAPONS[id]?.kw.includes('heavy'))?12:role.runner*5;
  else s+=role.fireSupport?12:role.durable*2;
  if(u.kw.has('infiltrator'))s+=8;return s;
}
function aiSupplyMarker(side){
  const z=zoneOf(G.attacker),origin={x:(z.x0+z.x1)/2,y:BH/2,r:.5};let best=null,bs=-Infinity;
  for(let x=1.25;x<BW-1;x+=.75)for(let y=6.25;y<BH-6;y+=.75){
    if(validCache(x,y,side))continue;const p={x,y,r:CACHE_R};
    const d=rectDist(x,y,{x:z.x0,y:z.y0,w:z.x1-z.x0,h:z.y1-z.y0});
    const exposed=[.2,.5,.8].reduce((n,t)=>n+(hasLOS({...origin,y:BH*t},p)?1:0),0);
    const s=side===G.attacker?-d+exposed*3:d-exposed*8;
    if(s>bs){bs=s;best=p;}
  }
  return best;
}
function aiScenarioPlacement(u){
  const goal=aiScenarioGoal(u);if(!goal)return null;const z=zoneOf(u.side);let best=null,bs=-Infinity;
  // Les règles de validPlace filtrent normalement Infiltrator et Flanking.
  const infiltrate=u.kw.has('infiltrator')||u.flanking;
  const bounds=infiltrate?{x0:u.r,x1:BW-u.r,y0:u.r,y1:BH-u.r}:z;
  for(let x=bounds.x0+u.r;x<=bounds.x1-u.r;x+=1)for(let y=bounds.y0+u.r;y<=bounds.y1-u.r;y+=1){
    if(!validPlace(u,x,y))continue;const p={x,y,r:u.r};
    const s=-aiGoalDistance(p,goal)*2+(aiCoverAt(u,p)?5:0)-aiExposure(u,p,aiVisibleFoes(u).filter(e=>e.placed));
    if(s>bs){bs=s;best=p;}
  }
  if(best){u.x=best.x;u.y=best.y;u.placed=true;return true;}return false;
}

// La distance d'extraction est une distance de chemin, pas une ligne droite vers le bord.
function aiTrainExitPlan(u){
  const R=reachOf(u,BW*BH*2,'move');let best=-1,bs=Infinity;
  for(let k=0;k<R.dist.length;k++){
    const [x,y]=cellXY(k);if(Math.min(x-u.r,BW-x-u.r,y-u.r,BH-y-u.r)>.6 || !cellOK(u,R,k,Infinity,'move'))continue;
    const score=R.dist[k]+aiExposure(u,{x,y,r:u.r})*2;
    if(score<bs){bs=score;best=k;}
  }
  return {distance:best<0?Infinity:R.dist[best],R,k:best};
}
function aiTrainCrateChoice(u){
  const exit=aiTrainExitPlan(u),role=aiUnitRole(u);
  const moves=(u.used.move?0:1)+Math.max(0,G.maxTurns-G.turn);
  const canEscape=exit.distance<=Math.max(0,unitMove(u))*moves;
  const turns=Math.ceil(exit.distance/Math.max(.1,unitMove(u)));
  const survival=clamp(1-aiExposure(u,u)*.08*turns-u.blood*.08,.1,1);
  const success=pHit(rollPenalties(u).v);
  const carryValue=canEscape?3*survival-((role.fireSupport||role.support) ? .6 : 0)-Math.max(0,u.cost-70)/220:-1;
  return carryValue>2*success ? 'carry' : 'destroy';
}
async function aiTrainCarrier(u){
  if(touchesEdge(u)){trainEscape(u);return;}
  if(!u.used.move && !u.hevShot){
    const engaged=touching(u).length>0;
    if(!engaged || canRetreat(u))await aiScenarioMove(u,false,{id:'exit',type:'exit',x:0,y:0,w:BW,h:BH,cx:u.x,cy:u.y},engaged);
  }
  if(!u.dead && !u.down && u.carry && touchesEdge(u))trainEscape(u);
}
async function aiTrainEnd(u){
  if(!u.carry || u.dead || u.escaped)return;
  if(touchesEdge(u)){trainEscape(u);return;}
  // Relais vers un allié qui n'a pas encore agi, seulement s'il gagne du chemin.
  const own=aiTrainExitPlan(u);
  const relay=friends(u).filter(f=>!f.acted&&!f.down&&!f.carry&&edge(u,f)<=1&&!touching(f).length)
    .map(f=>({f,d:aiTrainExitPlan(f).distance})).sort((a,b)=>a.d-b.d)[0];
  if(relay && relay.d<own.distance-1){trainHand(u,relay.f);return;}
  if(aiTrainCrateChoice(u)==='destroy' && !u.used['ex:tr:cdestroy'])await trainRun(u,'ex:tr:cdestroy');
}

function aiReinforcementPlacement(u){
  const goal=aiScenarioGoal(u);if(!goal)return false;let best=null,bs=-Infinity;
  const x=sideEdgeX(u.side,u.r);
  for(let y=u.r+.05;y<=BH-u.r;y+=.5){
    if(!validReinf(u,x,y))continue;const p={x,y,r:u.r};
    const score=-aiGoalDistance(p,goal)*2+(aiCoverAt(u,p)?3:0)-aiExposure(u,p);
    if(score>bs){bs=score;best=p;}
  }
  if(!best)return false;
  u.x=best.x;u.y=best.y;u.placed=true;u.reserve=false;return true;
}
