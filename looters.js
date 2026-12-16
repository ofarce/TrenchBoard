'use strict';
// ===== The Looters : scénario All Out War =====
const LOOTER_SUITS=['clubs','diamonds','hearts','spades'];
const LOOTER_RANKS=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const LOOTER_SUIT_RANK={clubs:0,diamonds:1,hearts:2,spades:3};
const LOOTER_DEEDS={
  lord:{name:'Lord of War',description:'Mettre deux ennemis hors de combat en mêlée avec un même modèle pendant un tour.'},
  protect:{name:'Protect the Supplies',description:'Mettre hors de combat un ennemi qui porte ou se trouve à 1″ d’une caisse.'},
  rampage:{name:'Rampage',description:'Détruire une deuxième caisse de ravitaillement.'},
  reaper:{name:'Reaper',description:'Mettre trois ennemis hors de combat.'},
  sniper:{name:'Sniper',description:'Mettre hors de combat un Élite à longue portée et à couvert avec une attaque à distance.'},
  bravery:{name:'Suicidal Bravery',description:'Charger avec succès deux modèles avec le même mouvement.'},
  supply:{name:'Supply Run',description:'S’échapper avec une deuxième caisse.'}
};
const lootersActive=()=>!!(G&&G.scn&&G.scn.id==='looters');
function lootersShuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function lootersCardDeck(){return lootersShuffle(LOOTER_SUITS.flatMap(s=>LOOTER_RANKS.map((r,i)=>({suit:s,rank:r,value:i*4+LOOTER_SUIT_RANK[s]}))));}
function lootersDraw(){if(!G.cardDeck.length)G.cardDeck=lootersShuffle(G.cardDiscard.splice(0));return G.cardDeck.pop();}
function lootersCardName(c){return `${c.rank}${({clubs:'♣',diamonds:'♦',hearts:'♥',spades:'♠'})[c.suit]}`;}
function lootersDrawOrder(){
  G.initiativeCards=SETUP.map((_,side)=>({side,card:lootersDraw()})).sort((a,b)=>b.card.value-a.card.value);
  log(`<b>Initiative :</b> ${G.initiativeCards.map(x=>`${SETUP[x.side].name} ${lootersCardName(x.card)}`).join(' · ')}`);
  G.init=G.initiativeCards[0].side;
  G.looterCardStage='turn';
  G.looterShownCards=G.initiativeCards.slice();G.looterCardsDown=new Set(G.initiativeCards.map(x=>x.side));G.looterActiveSide=null;
  lootersRenderCards();

}
function lootersZoneRect(index){
  // Eight deployment strips, two along each board edge.
  const zones=[
    {x0:6,x1:18,y0:0,y1:6},{x0:30,x1:42,y0:0,y1:6},
    {x0:42,x1:48,y0:6,y1:18},{x0:42,x1:48,y0:30,y1:42},
    {x0:30,x1:42,y0:42,y1:48},{x0:6,x1:18,y0:42,y1:48},
    {x0:0,x1:6,y0:30,y1:42},{x0:0,x1:6,y0:6,y1:18}
  ];
  return zones[index];
}
function lootersZone(side){return betrayalActive()?btZone(side):lootersZoneRect(G.looterZones[side]);}
function lootersSpacedZones(count){
  // Compare every subset: maximize the closest gap between rectangles, then total gaps.
  let best=[],bestMin=-1,bestTotal=-1;
  for(let mask=0;mask<256;mask++){
    const ids=Array.from({length:8},(_,i)=>i).filter(i=>mask&(1<<i));
    if(ids.length!==count)continue;
    let min=Infinity,total=0;
    for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
      const a=lootersZoneRect(ids[i]),b=lootersZoneRect(ids[j]);
      const d=Math.hypot(Math.max(0,a.x0-b.x1,b.x0-a.x1),Math.max(0,a.y0-b.y1,b.y0-a.y1));
      min=Math.min(min,d);total+=d;
    }
    if(min>bestMin+1e-9 || Math.abs(min-bestMin)<1e-9&&total>bestTotal+1e-9){best=ids;bestMin=min;bestTotal=total;}
  }
  return best;
}
function validLooterCrate(x,y,side,n){
  if(Math.hypot(x-24,y-24)>12)return false;
  if(G.crates.some(c=>Math.hypot(c.x-x,c.y-y)<=1.15))return false;
  if(G.terrain.some(t=>t.block&&rectDist(x,y,t)<=1.5))return false;
  const first=G.crates.find(c=>c.owner===side);if(n===1&&first&&Math.hypot(x-first.x,y-first.y)<=12)return false;
  return true;
}
async function lootersPlaceCrates(){
  G.crates=[];
  for(const side of G.looterDeployOrder)for(let n=0;n<2;n++){
    let p=null;
    if(!isAI(side)){G.phase='deploy';G.markerPlace={looter:true,side,n};G.hint=`The Looters — ${SETUP[side].name} : placez la caisse ${n+1}/2 dans la zone verte (à moins de 12″ du centre${n===1?", à plus de 12″ de votre première caisse":""})`;refresh();p=await new Promise(resolve=>{G.markerPlace.done=resolve;});G.markerPlace=null;}
    else for(let k=0;k<1500&&!p;k++){const x=rnd(12.5,35.5),y=rnd(12.5,35.5);if(validLooterCrate(x,y,side,n))p={x,y};}
    if(p)G.crates.push({...p,id:G.crates.length,owner:side,state:'ground',carrier:null,points:0});
  }
}
async function lootersSetupDeployment(){
  const count=SETUP.length;G.cardDeck=lootersCardDeck();G.cardDiscard=[];
  const initial=Array.from({length:count},(_,side)=>({side,card:lootersDraw()})).sort((a,b)=>b.card.value-a.card.value);const draw=initial.map(x=>x.side);G.cardDiscard.push(...initial.map(x=>x.card));
  G.looterCardStage='deployment';G.looterShownCards=initial.slice();G.looterCardsDown=new Set(draw);G.looterActiveSide=null;
  lootersRenderCards();await sleep(G.fast?120:350);
  for(const side of draw)await lootersFlipCards([side],false);
  log(`<b>Initiative de déploiement :</b> ${initial.map(x=>`${SETUP[x.side].name} ${lootersCardName(x.card)}`).join(' · ')}`);
  if(draw.some(side=>!isAI(side)))await askFor(0,'Initiative de déploiement',[{label:'Continuer',value:true}],initial.map((x,i)=>`${i+1}. ${SETUP[x.side].name} : ${lootersCardName(x.card)}`).join('<br>'));
  G.looterZones={};const freeZones=lootersSpacedZones(count);
  for(const side of draw){let zone;if(isAI(side))zone=freeZones[freeZones.length-1];else zone=await askFor(side,`${SETUP[side].name} : choisir une zone`,freeZones.map(i=>({label:`Zone ${i+1}`,value:i})),`Choisissez votre zone de déploiement de 6″ × 12″ parmi les zones les plus espacées.`);G.looterZones[side]=zone;freeZones.splice(freeZones.indexOf(zone),1);}
  G.crates=[];G.looterDeployOrder=draw;
  for(const side of draw){
    const units=G.units.filter(u=>u.side===side),maxFront=Math.floor(units.length/2);let front=Math.max(1,maxFront);const vanguard=[];
    if(isAI(side)){units.sort((a,b)=>(b.cost||0)-(a.cost||0));vanguard.push(...units.slice(0,front));}
    else{
      front=Number(await askFor(side,`${SETUP[side].name} : avant-garde`,Array.from({length:maxFront},(_,i)=>({label:`${i+1} modèle(s) en avant-garde`,value:i+1})),`Choisissez 1 à ${maxFront} modèles pour l’avant-garde. Les autres seront en réserve.`));
      const remaining=units.slice();for(let i=0;i<front;i++){const id=Number(await askFor(side,`Choisir l’avant-garde (${i+1}/${front})`,remaining.map(u=>({label:u.name,value:u.id})),`Sélectionnez un modèle.`));const j=remaining.findIndex(u=>u.id===id);if(j>=0)vanguard.push(...remaining.splice(j,1));}
    }
    const chosen=new Set(vanguard.map(u=>u.id));units.forEach(u=>{u.reserve=!chosen.has(u.id);});
    log(`${SETUP[side].name} : ${front} modèle(s) en avant-garde, ${units.length-front} en réserve.`);
  }
  await lootersPlaceCrates();
}
async function lootersDeployment(){
  G.attacker=G.looterDeployOrder[0];
  for(const side of G.looterDeployOrder){
    const queue=G.units.filter(u=>u.side===side&&!u.reserve&&!u.placed);
    for(const u of queue){
      if(isAI(side)){if(!lootersAutoPlace(u))log(`${u.name} ne trouve pas de place légale.`);}
      else {G.deploy={side,queue:[u],rest:[]};G.hint=`The Looters — ${SETUP[side].name} : déployez ${u.name} dans votre zone`;refresh();await new Promise(resolve=>{G.deploy.done=resolve;});G.deploy=null;}
      refresh();
    }
  }
  G.phase='play';
}
function validLooterPlace(u,x,y){const z=lootersZone(u.side);return x-u.r>=z.x0&&x+u.r<=z.x1&&y-u.r>=z.y0&&y+u.r<=z.y1&&deploymentTerrainClear(u,x,y)&&!G.units.some(o=>o!==u&&o.placed&&!o.dead&&Math.hypot(x-o.x,y-o.y)<u.r+o.r+.1)&&!getStatic(u.r).blocked[cellIdx(x,y)];}
function lootersAutoPlace(u){const z=lootersZone(u.side);for(let i=0;i<700;i++){const x=rnd(z.x0+u.r,z.x1-u.r),y=rnd(z.y0+u.r,z.y1-u.r);if(validLooterPlace(u,x,y)){u.x=x;u.y=y;u.placed=true;u.reserve=false;return true;}}return false;}
async function lootersReinforce(){
  for(const item of G.initiativeCards){const side=item.side,queue=G.units.filter(u=>u.side===side&&u.reserve&&!u.dead).slice(0,3);for(const u of queue){if(isAI(side)){if(!lootersAutoPlace(u))continue;}else{G.phase='deploy';G.reinforce=true;G.deploy={side,queue:[u],rest:[]};G.hint=`Renforts — ${SETUP[side].name} : déployez ${u.name} (${queue.length} maximum)`;refresh();await new Promise(resolve=>{G.deploy.done=resolve;});G.deploy=null;G.reinforce=false;G.phase='play';}}}
}
async function lootersEndActivation(u){
  if(!u.carryingCrate)return;const crate=G.crates.find(c=>c.id===u.carryingCrate);if(!crate)return;
  if(u.dead||u.down){crate.state='ground';crate.carrier=null;u.carryingCrate=null;crate.x=u.x;crate.y=u.y;return;}
  const z=lootersZone(u.side),escape=u.x-u.r>=z.x0&&u.x+u.r<=z.x1&&u.y-u.r>=z.y0&&u.y+u.r<=z.y1;
  const nearby=alive(u.side).filter(f=>f!==u&&edge(u,f)<=1),choices=[{label:'Déposer la caisse',value:'drop'},...nearby.map(f=>({label:`Passer à ${f.name}`,value:`pass:${f.id}`})),{label:'Détruire (+2 VP)',value:'destroy'},{label:'Piller les fournitures (+1 VP)',value:'supplies'}];if(escape)choices.unshift({label:'S’échapper avec la caisse (+3 VP)',value:'escape'});
  const value=isAI(u.side)?(escape?'escape':'drop'):await askFor(u.side,'Fin d’activation — caisse',choices,`${SETUP[u.side].name}, choisissez le sort de la caisse portée par ${u.name}.`);
  if(value==='escape'){crate.state='escaped';crate.points=3;crate.scoredBy=u.side;u.looterScore=(u.looterScore||0)+3;u.escaped=true;u.placed=false;log(`${ulabel(u)} s’échappe avec la caisse : +3 VP.`);if(G.crates.filter(c=>c.state==='escaped'&&c.scoredBy===u.side).length>=2)completeLooterDeed('supply',u.side);}
  else if(value==='drop'){crate.state='ground';lootersPlaceDroppedCrate(u,crate);log(`${ulabel(u)} dépose la caisse.`);}
  else if(value.startsWith('pass:')){const other=G.units.find(f=>f.id===Number(value.slice(5)));if(other){other.carryingCrate=crate.id;crate.carrier=other.id;crate.state='carried';log(`${ulabel(u)} passe la caisse à ${ulabel(other)}.`);}}
  else {const result=await successRoll(u,{label:value==='destroy'?'Détruire la caisse':'Piller les fournitures'});if(result==='fail'){log('La caisse résiste ; elle reste portée.');return;}crate.state=value==='destroy'?'destroyed':'supplied';crate.points=value==='destroy'?2:1;crate.scoredBy=u.side;u.looterScore=(u.looterScore||0)+crate.points;log(`${ulabel(u)} ${value==='destroy'?'détruit la caisse (+2 VP)':'pille les fournitures (+1 VP)'} !`);if(value==='destroy'&&G.crates.filter(c=>c.state==='destroyed'&&c.scoredBy===u.side).length>=2)completeLooterDeed('rampage',u.side);}
  u.carryingCrate=null;if(!value.startsWith('pass:'))crate.carrier=null;G.vp=lootersScore();refresh();
}
async function lootersOpenCrate(u,crate,choice){
  if(!lootersActive()||u.carryingCrate||u.side!==G.act?.unit.side||Math.hypot(u.x-crate.x,u.y-crate.y)-u.r>1)return false;
  if(choice==='carry'){crate.state='carried';crate.carrier=u.id;u.carryingCrate=crate.id;log(`${ulabel(u)} prend une caisse.`);}
  else if(choice==='destroy'||choice==='supplies'){const result=await successRoll(u,{label:choice==='destroy'?'Détruire la caisse':'Piller les fournitures'});if(result!=='fail'){crate.state=choice==='destroy'?'destroyed':'supplied';crate.points=choice==='destroy'?2:1;crate.scoredBy=u.side;u.looterScore=(u.looterScore||0)+crate.points;log(`${ulabel(u)} ${choice==='destroy'?'détruit la caisse (+2 VP)':'récupère les fournitures (+1 VP)'} !`);if(choice==='destroy'&&G.crates.filter(c=>c.state==='destroyed'&&c.scoredBy===u.side).length>=2)completeLooterDeed('rampage',u.side);}else log('La caisse résiste.');}
  u.used.looterCrate=true;G.vp=lootersScore();endAct();
  refresh();return true;
}
function lootersPlaceDroppedCrate(u,c){const dirs=[[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]];for(const [dx,dy] of dirs){const d=u.r+.6,x=clamp(u.x+dx*d,u.r,BW-u.r),y=clamp(u.y+dy*d,u.r,BH-u.r);if(alive().every(o=>o===u||Math.hypot(o.x-x,o.y-y)>o.r+.45)){c.x=x;c.y=y;return;}}c.x=u.x;c.y=u.y;}
function lootersDropCarrier(u){if(!u?.carryingCrate)return;const c=G.crates.find(x=>x.id===u.carryingCrate);if(c){c.state='ground';c.carrier=null;lootersPlaceDroppedCrate(u,c);}u.carryingCrate=null;}
function completeLooterDeed(key,side){const d=LOOTER_DEEDS[key];if(!d||G.deeds[`looters:${side}:${key}`])return false;G.deeds[`looters:${side}:${key}`]={turn:G.turn};log(`<b class="crit">★ Haut Fait — ${d.name}</b> : ${SETUP[side].name} le marque pour la fin de partie.`);if(typeof queueDeedBanner==='function')queueDeedBanner(d,side);return true;}
function lootersOnCharge(u,targets){if(!lootersActive()||u.dead||u.down)return;const enemies=new Set(targets.filter(t=>!t.dead&&t.side!==u.side&&edge(u,t)<=1.000001).map(t=>t.id));if(enemies.size>=2)completeLooterDeed('bravery',u.side);}
function lootersOnKill(att,t,w,o){
  if(!lootersActive()||G.phase!=='play'||att.side===t.side)return;
  G.looterKills=G.looterKills||{};const kills=G.looterKills[`${G.turn}:${att.side}`]||(G.looterKills[`${G.turn}:${att.side}`]=[]);kills.push({att:att.id,tgt:t.id,melee:!!o.melee});
  G.looterTotalKills=G.looterTotalKills||{};G.looterTotalKills[att.side]=(G.looterTotalKills[att.side]||0)+1;if(G.looterTotalKills[att.side]>=3)completeLooterDeed('reaper',att.side);
  if(o.melee&&kills.filter(k=>k.att===att.id&&k.melee).length>=2)completeLooterDeed('lord',att.side);
  if(!o.melee&&['r','g'].includes(w.t)&&t.kw.has('elite')&&o.long&&o.cover)completeLooterDeed('sniper',att.side);
  if(t.carryingCrate||(G.crates||[]).some(c=>c.state==='ground'&&Math.hypot(c.x-t.x,c.y-t.y)-t.r<=1))completeLooterDeed('protect',att.side);
}
async function lootersAIAction(u){
  if(!lootersActive()||!isAI(u.side)||u.dead||u.down)return false;
  if(u.carryingCrate){const z=lootersZone(u.side),inside=u.x-u.r>=z.x0&&u.x+u.r<=z.x1&&u.y-u.r>=z.y0&&u.y+u.r<=z.y1;if(inside){await lootersEndActivation(u);return true;}const R=reachOf(u,unitMove(u),'move');let best=-1,bd=Infinity;for(let k=0;k<GN*GN;k++){if(!cellOK(u,R,k,unitMove(u),'move'))continue;const [x,y]=cellXY(k),d=Math.hypot(x-(z.x0+z.x1)/2,y-(z.y0+z.y1)/2);if(d<bd){bd=d;best=k;}}if(best>=0){await doMoveTo(u,best,R,'move');await lootersEndActivation(u);}return true;}
  const c=(G.crates||[]).find(c=>c.state==='ground'&&Math.hypot(u.x-c.x,u.y-c.y)-u.r<=1);if(!c)return false;
  u.used.looterCrate=true;const result=await successRoll(u,{label:'Piller les fournitures'});if(result!=='fail'){c.state='supplied';c.points=1;u.looterScore=(u.looterScore||0)+1;log(`${ulabel(u)} pille les fournitures (+1 VP).`);}G.vp=lootersScore();endAct();return true;
}
function lootersCrateAt(x,y){return (G.crates||[]).find(c=>c.state==='ground'&&Math.hypot(x-c.x,y-c.y)<1.1);}
function lootersScore(final=false){return SETUP.map((_,side)=>G.units.filter(u=>u.side===side).reduce((n,u)=>n+(u.looterScore||0),0)+(final?Object.keys(LOOTER_DEEDS).filter(k=>G.deeds[`looters:${side}:${k}`]).length:0));}
function lootersGoal(u){if(!lootersActive()||!isAI(u.side)||u.carryingCrate)return null;const c=(G.crates||[]).filter(c=>c.state==='ground').sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];return c?{cx:c.x,cy:c.y}:null;}

// La surcouche est également projetée sur le sol de la vue 3D.
function lootersDrawPlacement(){
  const m=G.markerPlace;if(!m?.looter)return;
  if(!m.areaPath){
    const path=new Path2D(),step=.25;
    for(let y=12;y<36;y+=step)for(let x=12;x<36;x+=step){
      if(validLooterCrate(x+step/2,y+step/2,m.side,m.n))path.rect(px(x),px(y),px(step),px(step));
    }
    m.areaPath=path;m.areaScale=px(1);
  }
  if(m.areaScale!==px(1)){delete m.areaPath;return lootersDrawPlacement();}
  ctx.save();ctx.fillStyle='rgba(70,220,135,.32)';ctx.fill(m.areaPath);
  ctx.strokeStyle='#63efa4';ctx.lineWidth=2;ctx.setLineDash([7,5]);ctx.beginPath();ctx.arc(px(24),px(24),px(12),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  if(G.hover){const {x,y}=G.hover;ctx.strokeStyle=validLooterCrate(x,y,m.side,m.n)?'#63efa4':'#ff635d';ctx.lineWidth=3;ctx.strokeRect(px(x-.45),px(y-.35),px(.9),px(.7));}
  ctx.restore();
}

function lootersRenderCards(){
  const panel=document.getElementById('looter-initiative');if(!panel)return;
  const cards=G.looterShownCards||[];
  panel.hidden=!multiActive()||!cards.length||G.phase==='terrain';if(panel.hidden)return;
  const key=`${G.looterCardStage}:${G.turn}:`+cards.map(x=>`${x.side}:${x.card.value}`).join(',');
  if(panel.dataset.cards!==key){
    panel.dataset.cards=key;panel.replaceChildren();
    const title=document.createElement('strong');title.textContent=G.looterCardStage==='deployment'?'Initiative · Déploiement':`Initiative · Tour ${G.turn}`;panel.appendChild(title);
    const row=document.createElement('div');row.className='initiative-row';panel.appendChild(row);
    for(const {side,card} of cards){
      const item=document.createElement('div');item.className='initiative-item';item.dataset.side=side;
      item.style.setProperty('--band-color',OWNER_COL[side]);
      const cardEl=document.createElement('div');cardEl.className='initiative-card';
      const front=document.createElement('div');front.className='initiative-front';front.textContent=lootersCardName(card);front.classList.toggle('red',card.suit==='hearts'||card.suit==='diamonds');
      const back=document.createElement('div');back.className='initiative-back';back.textContent='✦';
      cardEl.append(front,back);const name=document.createElement('span');name.textContent=SETUP[side].name;item.append(cardEl,name);row.appendChild(item);
    }
  }
  for(const el of panel.querySelectorAll('.initiative-item')){
    const side=Number(el.dataset.side),down=G.looterCardsDown?.has(side)||false,active=G.looterActiveSide===side;
    el.classList.toggle('face-down',down);el.classList.toggle('active',active);
    el.setAttribute('aria-label',`${SETUP[side].name} : ${lootersCardName(cards.find(x=>x.side===side).card)}${G.looterCardStage==='deployment'?(down?', carte non révélée':', carte révélée'):(down?', activation effectuée':active?', activation en cours':'')}`);
  }
}
async function lootersFlipCards(sides,down){
  G.looterCardsDown=G.looterCardsDown||new Set();
  // Commit the previous pose before changing it, including the first reveal.
  lootersRenderCards();const panel=document.getElementById('looter-initiative');if(panel)void panel.offsetWidth;
  for(const side of sides)if(down)G.looterCardsDown.add(side);else G.looterCardsDown.delete(side);
  lootersRenderCards();await sleep(G.fast?120:420);
}
