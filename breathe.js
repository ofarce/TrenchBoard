'use strict';
// Don't Breathe — règles : https://trench-companion.com/compendium/scenarios/dont-breathe
const isBreathe = () => !!G && G.scn.id === 'breathe';
// Carte v1.1 (p. 94) : zone de l'attaquant 10″, zone de mines 20″, zone du défenseur 18″ ; tranchées de 8″ × 4″
const BREATHE_DEF_DEPTH = 18, BREATHE_MINE_DEPTH = 20, BREATHE_ATT_DEPTH = 10, BREATHE_TRENCH_W = 4;
const BREATHE_DEEDS = {
  burning:{name:'Burning Sight',description:'Faire exploser un nuage à plus de 14″ du modèle et mettre un ennemi hors de combat.'},
  combustive:{name:'Combustive',description:'Faire exploser un nuage qui met au moins deux ennemis hors de combat.'},
  deep:{name:'Deep Breaths',description:'Provoquer la mise hors de combat d’un ennemi en le forçant à se déplacer à 6″ d’un nuage. Déclaration disponible pour les effets de déplacement résolus manuellement.'},
  lungs:{name:'Iron Lungs',description:'Contrôler le même bunker à 6″ d’un nuage à la fin de deux tours consécutifs.'},
  rage:{name:'Poisonous Rage',description:'Depuis une position à 6″ d’un nuage, mettre un ennemi hors de combat en mêlée.'}
};
const breatheDeedCompleted = (key,side) => !!G.deeds[`breathe:${side}:${key}`];
function breatheAward(key,side){
  if(!isBreathe() || !BREATHE_DEEDS[key] || deedTaken('breathe',key))return;
  G.deeds[`breathe:${side}:${key}`]={turn:G.turn,side};
  log(`<b>★ ${BREATHE_DEEDS[key].name}</b> — ${SETUP[side].name} : +1 VP en fin de partie.`);
  if(typeof queueDeedBanner==='function')queueDeedBanner(BREATHE_DEEDS[key],side);
}
const breatheNearCloud = u => (G.gasClouds||[]).some(c=>!c.removed && Math.hypot(u.x-c.x,u.y-c.y)- (u.r||0)<=6);
const breatheHasCharge = (b,u) => (b.chargeOwners || [b.chargeOwner]).includes(u.id);
const breatheChargeOwner = (b,human=false) => G.units.find(u=>breatheHasCharge(b,u) && !u.dead && !u.down && !u.reserve && (!human || !isAI(u.side)));
const breatheBunkerRect = b => G.terrainPieces[b.pieceId];
function breatheControl(b){
  if(b.destroyed)return -1;
  const p=breatheBunkerRect(b),n=[0,1].map(s=>alive(s).filter(u=>rectDist(u.x,u.y,p)<=u.r+1).length);
  return n[0]>n[1]?0:n[1]>n[0]?1:-1;
}
function breatheZoneRect(){const z=zoneOf(G.defender);return {x:z.x0,y:z.y0,w:z.x1-z.x0,h:z.y1-z.y0};}
function breatheMineArea(){return {x:1,y:G.zones[G.defender]==='t'?BREATHE_DEF_DEPTH:BH-BREATHE_DEF_DEPTH-BREATHE_MINE_DEPTH,w:BW-2,h:BREATHE_MINE_DEPTH};}
function breatheTerrain(){
  // Disposition de repli symétrique dans la zone de 18″ du défenseur (positions exactes de la carte non lisibles) : deux rangées de trois tranchées de 8″ × 4″, puis les bunkers
  const top=G.zones[G.defender]==='t',flip=p=>top?p:{...p,y:BH-p.y-p.h};
  const pieces=[];
  for(const y of [1,7])for(const x of [2,20,38])pieces.push({...flip({x,y,w:8,h:BREATHE_TRENCH_W}),kind:'trench',requiredTrench:true});
  for(const x of [3.8,15.8,27.8,39.8])pieces.push({...flip({x,y:12,w:4.4,h:3.2}),kind:'bunker',bunkerSite:true,intact:true,entrySide:top?'t':'b'});
  pieces.push(...trenchConnections(pieces.filter(p=>p.kind==='trench')),...breatheBunkerConnections(pieces));
  const reserved=pieces.slice(),generated=genTerrain([],'nml');
  const groups=new Map();for(const t of generated){const group=groups.get(t.pieceId)||[];group.push(t);groups.set(t.pieceId,group);}
  const T=pieces.flatMap((p,i)=>terrainPieceParts(p,i));
  for(const parts of groups.values()){
    // Étendre le générateur historique 36″ au plateau 48″, hors des deux zones.
    const scaled=parts.map(t=>({...t,x:t.x*4/3,y:t.y*4/3,w:t.w*4/3,h:t.h*4/3}));
    const x=Math.min(...scaled.map(t=>t.x)),y=Math.min(...scaled.map(t=>t.y));
    const p={x,y,w:Math.max(...scaled.map(t=>t.x+t.w))-x,h:Math.max(...scaled.map(t=>t.y+t.h))-y,kind:scaled.some(t=>t.k==='wall')?'corner':({low:'linear',wire:'dangerous',crater:'difficult',rubble:'difficult',forest:'difficult'}[scaled[0].k]),variant:['crater','forest'].includes(scaled[0].k)?scaled[0].k:'rubble'};
    const dz=top?{y0:BREATHE_DEF_DEPTH,y1:BH-BREATHE_ATT_DEPTH}:{y0:BREATHE_ATT_DEPTH,y1:BH-BREATHE_DEF_DEPTH};   // hors des deux zones de déploiement
    if(p.y<dz.y0 || p.y+p.h>dz.y1 || reserved.some(q=>terrainGap(p,q)<3))continue;
    const id=pieces.length;pieces.push(p);T.push(...scaled.map(t=>({...t,pieceId:id})));
  }
  G.bunkers=pieces.flatMap((p,pieceId)=>p.kind==='bunker'?[{id:pieceId-5,pieceId,x:p.x+p.w/2,y:p.y+p.h/2,destroyed:false}]:[]);
  G.gasClouds=[];G.breatheScoredTurns={};G.breatheFinalized=false;
  const a=breatheMineArea();G.trenchMines=Array.from({length:12},(_,i)=>({id:i+1,x:a.x+(i%6+.5)*a.w/6,y:a.y+(Math.floor(i/6)+.5)*a.h/2,removed:false,revealed:false}));
  return {pieces,T};
}
// Ligne de circulation continue devant les bâtiments, salles enterrées en annexe.
// Le socle des bâtiments ne coupe jamais le boyau principal.
function breatheBunkerConnections(pieces){
  const bunkers=pieces.filter(p=>p.kind==='bunker');if(!bunkers.length)return [];
  const top=G.zones[G.defender]==='t',out=[{kind:'trench',x:2,y:top?10.2:BH-12,w:44,h:1.8,trenchConnector:true,bunkerAccess:true}];
  for(const p of bunkers)out.push({kind:'trench',x:p.x,y:p.y,w:p.w,h:p.h,trenchConnector:true,bunkerInterior:true});
  return out;
}
function breatheMineError(mines=G.trenchMines){
  const area=breatheMineArea(),z=breatheZoneRect(),inside=(m,p)=>m.x-.25>=p.x && m.x+.25<=p.x+p.w && m.y-.25>=p.y && m.y+.25<=p.y+p.h;
  if(mines.length!==12)return 'Placez 12 mines.';
  if(mines.some(m=>!inside(m,area)&&!inside(m,z)))return 'Les mines doivent être entièrement dans la zone de mines ou celle du défenseur.';
  if(mines.filter(m=>inside(m,area)).length<8)return 'Au moins 8 mines doivent rester dans la zone de mines.';
  if(mines.some((m,i)=>mines.some((n,j)=>i!==j && Math.hypot(m.x-n.x,m.y-n.y)<.5)))return 'Les marqueurs de mine ne doivent pas se chevaucher.';
  return '';
}
function breatheTerrainError(p,ignoreId=null){
  const previous=ignoreId===null?null:G.terrainPieces[ignoreId];
  if(previous?.bunkerSite || previous?.requiredTrench)return 'Les six tranchées et les quatre emplacements de bunker sont fixes dans cette disposition.';
  if(p.kind==='trench'){
    const z=breatheZoneRect();
    if(p.x<z.x || p.y<z.y || p.x+p.w>z.x+z.w || p.y+p.h>z.y+z.h)return 'Les tranchées supplémentaires doivent rester entièrement dans la zone du défenseur.';
    if(G.bunkers.some(b=>rectDist(b.x,b.y,p)<=3))return 'Gardez plus de 3″ entre une tranchée supplémentaire et le centre de chaque bunker.';
  }else if([zoneOf(0),zoneOf(1)].some(z=>rectsOverlap(p,{x:z.x0,y:z.y0,w:z.x1-z.x0,h:z.y1-z.y0})))return 'Aucun décor ordinaire dans une zone de déploiement.';
  return '';
}
async function breatheCreateCloud(m){
  const c={id:(G.gasCloudSerial=(G.gasCloudSerial||0)+1),x:m.x,y:m.y,r:.25,removed:false};G.gasClouds.push(c);
  log(`<b>Nuage de gaz ${c.id}</b> : +1 Sang aux modèles à 6″.`);
  for(const u of alive().filter(u=>Math.hypot(u.x-c.x,u.y-c.y)-u.r<=6))await giveBlood(null,u,1);
  return c;
}
async function breatheMineStep(u,final,source=null){
  if(!isBreathe() || G.phase!=='play' || u.dead || u.neg?.has('mined'))return;
  for(const m of G.trenchMines||[]){
    if(m.removed || m.revealed || u.fly&&!final || Math.hypot(u.x-m.x,u.y-m.y)>u.r+(u.fly?.25:3))continue;
    m.revealed=true;
    if(trenchSecrets.get(G)?.has(m.id)){log(`Mine à gaz ${m.id} : leurre.`);continue;}
    m.removed=true;log(`<b>Choking Mine ${m.id} : explosion !</b>`);
    await injuryRoll(u,u,{n:'Choking Mine',t:'effect',kw:['gas']});   // v1.1 : comme MINED, mais GAS au lieu de SHRAPNEL
    await breatheCreateCloud(m);
    if(source && u.dead && source.side!==u.side && breatheNearCloud(u))breatheAward('deep',source.side);
    if(u.dead || u.down)return;
  }
}
async function breatheActivationStart(u){
  if(!isBreathe())return;
  // Chaque nuage place son propre marqueur, une seule fois par activation réelle.
  for(const c of G.gasClouds.filter(c=>!c.removed && Math.hypot(u.x-c.x,u.y-c.y)-u.r<=6))await giveBlood(null,u,1);
}
async function breathePush(u,c,distance,source){
  if(u.noForce)return;
  const angle=Math.atan2(u.y-c.y,u.x-c.x),st=getStatic(u.r,false);
  for(let travelled=0;travelled<distance-1e-6;travelled+=.1){
    const step=Math.min(.1,distance-travelled),x=u.x+Math.cos(angle)*step,y=u.y+Math.sin(angle)*step;
    if(x<u.r || x>BW-u.r || y<u.r || y>BH-u.r || st.blocked[cellIdx(x,y)] || G.terrain.some(t=>t.k==='low' && rectDist(x,y,t)<u.r) || alive().some(v=>v!==u && Math.hypot(x-v.x,y-v.y)<u.r+v.r))break;
    u.x=x;u.y=y;
    await breatheMineStep(u,false,source);if(u.dead)break;
  }
  await breatheMineStep(u,true,source);
}
async function breatheExplodeCloud(c,source){
  if(c.removed)return;c.removed=true;
  const distant=source && Math.hypot(source.x-c.x,source.y-c.y)-source.r>14;
  const victims=alive().filter(u=>Math.hypot(u.x-c.x,u.y-c.y)-u.r<=3);let kills=0;
  log(`<b>Explosion du nuage ${c.id} !</b>`);G.blastFx={x:c.x,y:c.y,r:3,t:0};
  for(const u of victims){
    if(u.dead)continue;
    await injuryRoll(source||u,u,{n:'Explosion de gaz',t:'effect',injD:2,kw:['fire']});
    if(u.dead){if(source && u.side!==source.side)kills++;}
    else await breathePush(u,c,d3(),source);
  }
  if(source && kills){if(distant)breatheAward('burning',source.side);if(kills>=2)breatheAward('combustive',source.side);}
  refresh();
}
async function breatheBlastAt(source,point,radius){
  if(!isBreathe())return;
  for(const c of G.gasClouds.filter(c=>!c.removed && Math.hypot(c.x-point.x,c.y-point.y)<=radius+.25))await breatheExplodeCloud(c,source);
}
const breatheCloudTargets = (u,wid,melee=false) => !isBreathe()?[]:(G.gasClouds||[]).filter(c=>{
  const w=WEAPONS[wid];return !c.removed && (w.blast || w.kw.includes('blast') || w.kw.includes('fire')) && edge(u,c)<=(melee?1:w.range) && hasLOS(u,c);
});
async function breatheAttackCloud(u,wid,c,melee=false){
  if(!breatheCloudTargets(u,wid,melee).includes(c) || (melee?(u.used.fight||u.shotNonAssault):rangedState(u,wid)))return false;
  const w=WEAPONS[wid];note(u,'Attaque du nuage '+c.id);u.hidden=false;
  if(melee){u.used.fight=true;u.fought=true;}else {if(w.t==='g')u.used.throw=true;else u.used.shoot=true;if(!w.kw.includes('assault'))u.shotNonAssault=true;if(w.kw.includes('heavy')&&!heavyNegated(u))u.hevShot=true;}
  const long=!melee && edge(u,c)>w.range/2 && !w.kw.includes('ignoreLong');
  const result=w.kw.includes('flamethrower')?'success':await successRoll(u,{mod:(melee?u.mD:u.rD)+(w.dice||0)-(long?1:0),attack:true,melee,risky:w.kw.includes('risky'),label:w.n+' — nuage de gaz'});
  if(result!=='fail'){await breatheExplodeCloud(c,u);if(w.blast)await breatheBlastAt(u,c,w.blast);}
  else if(w.blast && w.kw.includes('scatter')){const a=Math.random()*Math.PI*2,d=Math.max(1,7-(G.lastRoll||4));await breatheBlastAt(u,{x:c.x+Math.cos(a)*d,y:c.y+Math.sin(a)*d},w.blast);}
  if(w.kw.includes('reload'))endAct();refresh();return true;
}
function breatheSpecials(u){
  if(!isBreathe())return [];
  const out=[];
  if(u.demoCharge && !u.used.breathePlace && G.bunkers.some(b=>!b.destroyed && rectDist(u.x,u.y,breatheBunkerRect(b))<=u.r+.05))out.push({key:'breathe:place',n:'Place Demo Charge',tip:'Poser votre charge au contact d’un bunker. Aucun jet.',coded:true});
  if(G.bunkers.some(b=>!b.destroyed && breatheHasCharge(b,u)) && !u.used.breatheDetonate)out.push({key:'breathe:detonate',n:'Detonate Demo Charge',tip:'Détruire le bunker : blessure Ignore Armour pour chaque modèle à 3″ du bâtiment. Aucun jet.',coded:true});
  for(const wid of u.melee)if(!u.used.fight && !u.shotNonAssault && breatheCloudTargets(u,wid,true).length)out.push({key:'breathe:melee:'+wid,n:'Enflammer un nuage — '+WEAPONS[wid].n,tip:'Attaquer un nuage à 1″ avec cette arme de mêlée Fire.',coded:true});
  return out;
}
async function breatheSpecial(u,key){
  if(!isBreathe() || u.dead || u.down || G.phase!=='play')return;
  const melee=key.startsWith('breathe:melee:'),placing=key==='breathe:place';
  if(melee){const wid=key.slice('breathe:melee:'.length),cs=breatheCloudTargets(u,wid,true);if(!cs.length)return;const c=cs.length===1?cs[0]:await askFor(u.side,'Choisir un nuage',cs.map(c=>({label:'Nuage '+c.id,value:c})));return breatheAttackCloud(u,wid,c,true);}
  const bs=G.bunkers.filter(b=>!b.destroyed && (placing?u.demoCharge && !u.used.breathePlace && rectDist(u.x,u.y,breatheBunkerRect(b))<=u.r+.05:breatheHasCharge(b,u) && !u.used.breatheDetonate));
  if(!bs.length)return;
  const b=bs.length===1||isAI(u.side)?bs[0]:await askFor(u.side,'Choisir un bunker',bs.map(b=>({label:'Bunker '+b.id,value:b})));
  if(placing){u.demoCharge=false;u.used.breathePlace=true;b.chargeOwners=b.chargeOwners || [];b.chargeOwners.push(u.id);b.chargeOwner=u.id;note(u,'Place Demo Charge');log(`${ulabel(u)} pose une charge sur le bunker ${b.id}.`);}
  else {
    u.used.breatheDetonate=true;note(u,'Detonate Demo Charge');b.destroyed=true;b.destroyedTurn=G.turn;
    log(`<b>Bunker ${b.id} détruit par ${u.name} !</b>`);
    const p=breatheBunkerRect(b);for(const v of alive().filter(v=>rectDist(v.x,v.y,p)<=v.r+3))if(!v.dead)await injuryRoll(u,v,{n:'Demo Charge',t:'effect',kw:['ignoreArmour']});
  }
  refresh();
}
function breatheScoreTurn(){
  if(G.breatheScoredTurns[G.turn])return;G.breatheScoredTurns[G.turn]=true;
  for(const t of trenchSections()){
    const length=Math.max(t.w,t.h),a=alive(G.attacker).some(u=>inRect(u.x,u.y,t)),d=alive(G.defender).some(u=>inRect(u.x,u.y,t));
    if(length>=6 && d)G.vp[G.defender]+=a?1:2;   // v1.1 : 6″ pour les deux camps
    if(length>=6 && a)G.vp[G.attacker]+=d?2:3;
  }
  for(const b of G.bunkers){
    if(b.destroyedTurn===G.turn)G.vp[G.attacker]+=2;
    const side=breatheControl(b),gassed=!b.destroyed && G.gasClouds.some(c=>!c.removed && rectDist(c.x,c.y,breatheBunkerRect(b))<=6);
    if(side>=0 && gassed){if(b.lastGasSide===side && b.lastGasTurn===G.turn-1)breatheAward('lungs',side);b.lastGasSide=side;b.lastGasTurn=G.turn;}
    else {b.lastGasSide=null;b.lastGasTurn=null;}
  }
  log(`<b>Don't Breathe — VP : ${G.vp[0]} / ${G.vp[1]}</b>`);
}
function breatheFinalize(){
  if(!isBreathe() || G.breatheFinalized)return;G.breatheFinalized=true;
  for(const b of G.bunkers){const side=breatheControl(b);if(side>=0)G.vp[side]+=4;}
  for(const key of Object.keys(BREATHE_DEEDS))for(const side of [0,1])if(breatheDeedCompleted(key,side))G.vp[side]++;
}
function breatheOnKill(att,t,o){if(o.melee && att.side!==t.side && breatheNearCloud(att))breatheAward('rage',att.side);}
function breatheGoal(u){
  const planted=G.bunkers.find(b=>!b.destroyed && breatheHasCharge(b,u));
  if(planted && rectDist(u.x,u.y,breatheBunkerRect(planted))<=u.r+3){const p=breatheBunkerRect(planted),x=clamp(u.x,u.r+.5,BW-u.r-.5),y=clamp(u.y+(u.y<planted.y?-1:1)*(p.h+5),u.r+.5,BH-u.r-.5);return {x:x-.5,y:y-.5,w:1,h:1,cx:x,cy:y};}
  const goals=[...G.bunkers.filter(b=>!b.destroyed).map(b=>{const p=breatheBunkerRect(b);return {...p,cx:p.x+p.w/2,cy:p.y+p.h/2};}),...trenchSections().map(t=>({...t,cx:t.x+t.w/2,cy:t.y+t.h/2}))];
  return goals.sort((a,b)=>rectDist(u.x,u.y,a)-rectDist(u.x,u.y,b))[0];
}
async function aiBreathe(u){
  if(!isBreathe() || u.dead || u.down)return;
  if(G.bunkers.some(b=>!b.destroyed && breatheHasCharge(b,u) && rectDist(u.x,u.y,breatheBunkerRect(b))>u.r+3))await breatheSpecial(u,'breathe:detonate');
  if(u.dead || u.down)return;
  await breatheSpecial(u,'breathe:place');
  if(G.turn===G.maxTurns && !u.dead && !u.down)await breatheSpecial(u,'breathe:detonate');
  if(u.dead || u.down)return;
  for(const wid of allWeapons(u))if(!rangedState(u,wid)){
    const c=breatheCloudTargets(u,wid).find(c=>alive(1-u.side).filter(t=>Math.hypot(t.x-c.x,t.y-c.y)-t.r<=3).length>alive(u.side).filter(t=>Math.hypot(t.x-c.x,t.y-c.y)-t.r<=3).length);
    if(c){await breatheAttackCloud(u,wid,c);break;}
  }
}
function breatheDraw(){
  if(!isBreathe())return;ctx.save();
  if(G.phase==='terrain'){const a=breatheMineArea();ctx.fillStyle='#b6ce4622';ctx.fillRect(px(a.x),px(a.y),px(a.w),px(a.h));}
  for(const c of G.gasClouds){if(c.removed)continue;ctx.fillStyle='#9cbc3833';ctx.strokeStyle='#c8de65';ctx.beginPath();ctx.arc(px(c.x),px(c.y),px(6),0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#e0f099';ctx.font='bold 13px sans-serif';ctx.fillText('Gaz '+c.id,px(c.x),px(c.y));}
  for(const b of G.bunkers){const p=breatheBunkerRect(b);ctx.strokeStyle=b.destroyed?'#777':'#e8d1a0';ctx.lineWidth=3;ctx.strokeRect(px(p.x),px(p.y),px(p.w),px(p.h));ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 13px sans-serif';ctx.fillText('B'+b.id+(b.destroyed?' détruit':b.chargeOwner!==undefined?' 💣':''),px(b.x),px(b.y));}
  ctx.restore();
}
async function breatheDeclareDeep(side){
  if(!isBreathe() || G.phase!=='play' || G.busy || breatheDeedCompleted('deep',side))return;
  const ok=await askFor(side,'Deep Breaths',[{label:'Confirmer le Haut Fait',value:true},{label:'Annuler',value:false}],`${SETUP[side].name} : un modèle ami a-t-il provoqué la mise hors de combat d’un ennemi en le déplaçant à 6″ d’un nuage ? Cette déclaration couvre les effets de déplacement résolus manuellement.`);
  if(ok)breatheAward('deep',side);refresh();
}
// Une charge posée peut être déclenchée hors de l'activation de son porteur.
// Pendant une résolution, la demande attend le prochain point d'interruption.
function breatheRemoteHTML(){
  if(!isBreathe() || G.phase!=='play')return '';
  const charges=G.bunkers.filter(b=>!b.destroyed && breatheChargeOwner(b,true));
  if(!charges.length)return '';
  return '<div class="hint">Charges posées — déclenchement possible pendant une autre activation.</div>'+charges.map(b=>`<button onclick="breatheRequestDetonation(${b.id})" ${G.breatheDetonationPending===b.id?'disabled':''}>💣 Détoner le bunker ${b.id}</button>`).join('');
}
async function breatheRequestDetonation(id){
  if(!isBreathe() || G.phase!=='play')return;
  const b=G.bunkers.find(b=>b.id===id),u=b && breatheChargeOwner(b,true);
  if(!b || b.destroyed || !u || u.dead || u.down || u.reserve || isAI(u.side))return;
  G.breatheDetonationPending=id;
  if(!G.busy && !(G.act && isAI(G.act.unit.side)))await breatheFlushDetonation();
  refresh();
}
async function breatheFlushDetonation(){
  if(!isBreathe() || G.breatheDetonationPending===undefined || G.breatheInterrupt)return;
  const id=G.breatheDetonationPending;delete G.breatheDetonationPending;
  const b=G.bunkers.find(b=>b.id===id),u=b && breatheChargeOwner(b);
  if(!b || b.destroyed || !u || u.dead || u.down || u.reserve)return;
  G.breatheInterrupt=true;
  try{await breatheSpecial(u,'breathe:detonate');}finally{G.breatheInterrupt=false;}
}
