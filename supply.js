'use strict';
// ===== Scénario Supply Raid : 6 caisses de ravitaillement, déploiement limité, renforts =====

const isSupply = () => G && G.scn && G.scn.id === 'supply';
const CACHE_R = 0.8;
const d3 = () => 1 + Math.floor(Math.random() * 3);

// ---------- Marqueurs ----------
function validCache(x, y, side){
  if(y < 6 || y > BH - 6 || x < 6 || x > BW - 6) return 'à plus de 6\'\' de tous les bords du plateau';   // v1.1 : tous les bords
  if((G.caches || []).some(c => Math.hypot(c.x - x, c.y - y) <= 6)) return 'à plus de 6\'\' des autres marqueurs';
  if(G.terrain.some(t => t.block && rectDist(x, y, t) <= 1 + CACHE_R)) return 'à plus de 1\'\' d\'un terrain infranchissable';
  const za = zoneOf(G.attacker), zd = zoneOf(G.defender);
  if(rectDist(x, y, {x:za.x0, y:za.y0, w:za.x1 - za.x0, h:za.y1 - za.y0}) < 12 || inRect(x, y, {x:za.x0, y:za.y0, w:za.x1 - za.x0, h:za.y1 - za.y0})) return 'à 12\'\' au moins de la zone de l\'attaquant';
  const inDef = inRect(x, y, {x:zd.x0, y:zd.y0, w:zd.x1 - zd.x0, h:zd.y1 - zd.y0});
  if(inDef && (G.caches || []).some(c => inRect(c.x, c.y, {x:zd.x0, y:zd.y0, w:zd.x1 - zd.x0, h:zd.y1 - zd.y0}))) return 'un seul marqueur dans la zone du défenseur';
  return '';
}
// Zones valides pour la pose du marqueur en cours : grille de cellules de 0,5'' testée avec validCache, mise en cache par étape
let markerGrid = null;
function drawMarkerZones(){
  const mp = G.markerPlace; if(!mp){ markerGrid = null; return; }
  const key = (G.caches || []).length + ':' + mp.side + ':' + BW;
  if(!markerGrid || markerGrid.key !== key){ const cs = 0.5, cells = []; for(let x = 0; x < BW; x += cs) for(let y = 0; y < BH; y += cs) if(!validCache(x + cs/2, y + cs/2, mp.side)) cells.push([x, y]); markerGrid = {key, cs, cells}; }
  if(!markerGrid.img || markerGrid.img.width !== cv.width){   // calque hors écran : le canvas principal contient le terrain en 2D, on ne peut pas y « gommer »
    const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const c2 = o.getContext('2d');
    c2.fillStyle = 'rgba(0,0,0,.45)'; c2.fillRect(0, 0, o.width, o.height);   // tout est interdit…
    c2.globalCompositeOperation = 'destination-out'; markerGrid.cells.forEach(([x, y]) => c2.fillRect(px(x), px(y), px(markerGrid.cs) + 0.5, px(markerGrid.cs) + 0.5));   // …sauf les cellules valides
    c2.globalCompositeOperation = 'source-over'; c2.fillStyle = 'rgba(110,255,140,.22)'; markerGrid.cells.forEach(([x, y]) => c2.fillRect(px(x), px(y), px(markerGrid.cs) + 0.5, px(markerGrid.cs) + 0.5));
    markerGrid.img = o;
  }
  ctx.save(); ctx.drawImage(markerGrid.img, 0, 0);
  ctx.strokeStyle = 'rgba(255,200,90,.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
  (G.caches || []).forEach(c => { ctx.beginPath(); ctx.arc(px(c.x), px(c.y), px(6), 0, 7); ctx.stroke(); });   // rayon d'exclusion de 6'' autour des marqueurs déjà posés
  ctx.setLineDash([]); ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  const za = zoneOf(G.attacker); ctx.fillText('zone interdite (12″ de l’attaquant)', px((za.x0 + za.x1)/2), px(BH/2)); ctx.restore();
}
async function supplySetup(){
  G.caches = [];
  if([G.defender, G.attacker].some(s => !isAI(s))) await askFor(0,'Supply Raid — pose des marqueurs de ravitaillement', [{label:'Compris', value:'ok'}], 'Les 6 marqueurs sont posés à tour de rôle, le défenseur en premier. Les zones où le marqueur peut être posé sont éclairées ; le reste est grisé. Règles : à plus de 6″ de tous les bords du plateau, à plus de 6″ des autres marqueurs (cercles en pointillés), à plus de 1″ d’un terrain infranchissable, à 12″ au moins de la zone de l’attaquant, et un seul marqueur dans la zone du défenseur.');
  for(let i = 0; i < 6; i++){
    const side = i % 2 === 0 ? G.defender : G.attacker;
    if(isAI(side)){
      const planned=typeof aiSupplyMarker === 'function' ? aiSupplyMarker(side) : null;
      let ok = !!planned;if(planned)G.caches.push({...planned,alive:true}); for(let k = 0; k < 1500 && !ok; k++){ const x = rnd(1, BW - 1), y = rnd(6, BH - 6); if(!validCache(x, y, side)){ G.caches.push({x, y, alive:true, r:CACHE_R}); ok = true; } }
      if(!ok) G.caches.push({x:BW/2 + (i - 3), y:BH/2, alive:true, r:CACHE_R});
    } else {
      G.markerPlace = {side}; G.phase = 'deploy';
      G.hint = `${SETUP[side].name} : placez le marqueur de ravitaillement ${i + 1}/6 (${side === G.defender ? 'défenseur' : 'attaquant'})`; refresh();
      await new Promise(res => { G.markerPlace.done = res; }); G.markerPlace = null;
    }
    refresh();
  }
  G.phase = 'deploy';
}
function supplyClick(x, y){
  const mp = G.markerPlace; if(!mp) return false;
  const why = validCache(x, y, mp.side);
  if(why){ G.hint = 'Emplacement invalide : ' + why; refresh(); return true; }
  G.caches.push({x, y, alive:true, r:CACHE_R}); mp.done(); return true;
}

// ---------- Attaque d'une caisse ----------
const cacheAt = (x, y) => (G.caches || []).find(c => c.alive && Math.hypot(c.x - x, c.y - y) <= c.r + 0.35);
function cacheTargets(u, kind){
  if(!isSupply()) return [];
  const cs = (G.caches || []).filter(c => c.alive);
  if(kind === 'melee') return touching(u).length ? [] : cs.filter(c => edge(u, c) <= 1.0);
  return cs.filter(c => u.ranged.some(id => WEAPONS[id].kw.includes('heavy') && edge(u, c) <= WEAPONS[id].range && hasLOS(u, {x:c.x, y:c.y, r:c.r})));
}
async function doCacheAttack(u, wid, c, melee){
  const w = WEAPONS[wid]; note(u, 'Caisse de ravitaillement');
  if(melee){ u.used.fight = true; u.fought = true; u.fort = false; }
  else { u.used.shoot = true; u.hidden = false; if(!heavyNegated(u))u.hevShot = true; if(!w.kw.includes('assault')) u.shotNonAssault = true; G.shots.push({ax:u.x, ay:u.y, bx:c.x, by:c.y, t:0}); await sleep(G.fast ? 0 : 300); }
  log(`${ulabel(u)} attaque une caisse de ravitaillement — ${w.n}`);
  const res = await successRoll(u, {mod:(melee ? u.mD : u.rD) + (w.dice || 0), risky:w.kw.includes('risky'), attack:true, label:`Attaque (${w.n}) sur caisse`});
  if(res !== 'fail'){ c.alive = false; c.by = u.side; c.byUnit = u.id; log(`<b>📦 Caisse de ravitaillement détruite par ${u.name} !</b>`); fx(c.x, c.y, 'Détruite !', '#f94');
    if(u.side === G.attacker){
      if(foes(u).some(e => edge(u, e) <= 1)) completeSupplyDeed('daring', u.side);   // Daring Raid : à 1″ d'un ennemi
      if((G.caches || []).filter(x => !x.alive && x.byUnit === u.id).length >= 2) completeSupplyDeed('rampage', u.side);   // Rampage : le même modèle
    } }
  else fx(c.x, c.y, 'Raté', '#aaa');
  if(!melee && w.kw.includes('reload'))endAct();
}
async function aiSupply(u){
  if(!isSupply() || u.side !== G.attacker || u.dead || u.down || u.noAtk) return false;
  if(touching(u).length) return false;
  const melee=cacheTargets(u,'melee').filter(c=>!u.used.fight&&!u.shotNonAssault);
  if(melee.length){await doCacheAttack(u,u.melee[0],melee[0],true);return true;}
  const shots=[];
  for(const c of cacheTargets(u,'ranged'))for(const wid of u.ranged){
    const w=WEAPONS[wid];
    if(w.kw.includes('heavy')&&!rangedState(u,wid)&&edge(u,c)<=w.range&&hasLOS(u,c))shots.push({c,wid});
  }
  if(shots.length){await doCacheAttack(u,shots[0].wid,shots[0].c,false);return true;}
  return false;
}
// objectif de déplacement de l'IA : caisse restante la plus proche
function supplyGoal(u){
  if(!isSupply()) return null;
  const cs = (G.caches || []).filter(c => c.alive); if(!cs.length) return null;
  const c = cs.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
  return {cx:c.x, cy:c.y, x:c.x - 1.5, y:c.y - 1.5, w:3, h:3};
}

// ---------- Hauts Faits (Glorious Deeds) ----------
const SUPPLY_DEEDS = {
  daring:{name:'Daring Raid', description:'L’attaquant : un modèle ami à 1″ d’un ennemi détruit une caisse de ravitaillement.', side:'att'},
  rampage:{name:'Rampage', description:'L’attaquant : un même modèle ami détruit deux caisses de ravitaillement différentes.', side:'att'},
  hold:{name:'Hold Your Ground', description:'Être la première bande de la partie à réussir un test de moral.', exclusive:true},
  stop:{name:'Stop Them!', description:'Le défenseur met hors de combat un ennemi qui se trouve, même en partie, dans sa zone de déploiement.', side:'def'},
  save:{name:'Save the Supplies', description:'Le défenseur a au moins 3 caisses intactes à la fin de la partie.', side:'def'},
};
const supplyDeedKey = (key, side) => `supply:${side}:${key}`;
const supplyDeedCompleted = (key, side) => !!(G.deeds && G.deeds[supplyDeedKey(key, side)]);
function completeSupplyDeed(key, side){
  const deed = SUPPLY_DEEDS[key];
  if(!G || !G.scn || G.scn.id !== 'supply' || !deed || ![0, 1].includes(side)) return false;
  if(deed.side === 'att' && side !== G.attacker) return false;
  if(deed.side === 'def' && side !== G.defender) return false;
  G.deeds = G.deeds || {};
  if(deedTaken('supply', key)) return false;
  G.deeds[supplyDeedKey(key, side)] = {turn:G.turn}; if(deed.exclusive) G.deeds['supply:holdWinner'] = side;
  log(`<b class="crit">★ Haut Fait — ${deed.name}</b> : ${SETUP[side].name} +1 VP. <small>${deed.description}</small>`);
  if(typeof queueDeedBanner === 'function') queueDeedBanner(deed, side);
  G.vp = supplyVP(); refresh(); return true;
}
const inDefenderZone = t => { const z = zoneOf(G.defender); return rectDist(t.x, t.y, {x:z.x0, y:z.y0, w:z.x1 - z.x0, h:z.y1 - z.y0}) <= t.r; };

// ---------- Points de victoire ----------
function supplyVP(){
  const dest = (G.caches || []).filter(c => !c.alive).length, left = (G.caches || []).length - dest, A = G.attacker, D = G.defender;
  const kills = s => G.units.filter(u => u.side === 1 - s && u.dead && !u.freed).length;
  const deeds = s => Object.keys(SUPPLY_DEEDS).filter(k => supplyDeedCompleted(k, s)).length;   // 1 VP par Haut Fait
  const vp = [0, 0]; vp[A] = dest + kills(A) + deeds(A); vp[D] = 2 * left + kills(D) + deeds(D); return vp;
}

// ---------- Déploiement limité et renforts ----------
function supplyLimits(){
  const lim = {[G.defender]:6, [G.attacker]:6 + d3()};
  log(`<b>${G.scn.id==='breathe'?"Don't Breathe":'Supply Raid'} :</b> le défenseur déploie 6 modèles maximum, l'attaquant ${lim[G.attacker]} (6 + D3) ; les autres arrivent en renforts.`);
  [0, 1].forEach(s => { const units=G.units.filter(u=>u.side===s);
    if(isAI(s)&&typeof aiForcePriority==='function')units.sort((a,b)=>aiForcePriority(b)-aiForcePriority(a));
    units.forEach((u,i)=>{if(i>=lim[s])u.reserve=true;});
  });
}
const sideEdgeX = (s, r) => G.zones[s] === 'l' ? r + 0.3 : BW - r - 0.3;   // contre le bord (marge d'une case de la grille)
function validReinf(u, x, y){
  if(!deploymentTerrainClear(u,x,y))return false;
  if(x < u.r || x > BW - u.r || y < u.r || y > BH - u.r) return false;
  if(G.scn.id==='breathe' ? G.terrain.some(t=>t.block && rectDist(x,y,t)<u.r) : getStatic(u.r).blocked[cellIdx(x, y)]) return false;
  if(G.units.some(o => o !== u && o.placed && !o.reserve && !o.dead && Math.hypot(x - o.x, y - o.y) < u.r + o.r + 0.1)) return false;
  if(G.scn.id==='breathe'){const z=zoneOf(u.side);return x-u.r>=z.x0 && x+u.r<=z.x1 && y-u.r>=z.y0 && y+u.r<=z.y1 && Math.min(x-u.r,BW-x-u.r,y-u.r,BH-y-u.r)<.001 && !foes(u).some(e=>edge({x,y,r:u.r},e)<=8);}
  const left = G.zones[u.side] === 'l', touch = left ? (x - u.r <= 0.6) : (BW - x - u.r <= 0.6);
  if(!touch) return false;
  return !foes(u).some(e => Math.hypot(x - e.x, y - e.y) - u.r - e.r <= 8);
}
function reinforcementEdgePoint(u,x,y){
  if(G.scn.id!=='breathe')return {x:sideEdgeX(u.side,u.r),y};
  const z=zoneOf(u.side),points=[{x:u.r,y:clamp(y,z.y0+u.r,z.y1-u.r)},{x:BW-u.r,y:clamp(y,z.y0+u.r,z.y1-u.r)},{x:clamp(x,u.r,BW-u.r),y:G.zones[u.side]==='t'?u.r:BH-u.r}];
  return points.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
}
function autoReinforce(u){
  if(G.scn.id==='breathe'){for(let i=0;i<1000;i++){const p=reinforcementEdgePoint(u,rnd(0,BW),rnd(0,BH));if(validReinf(u,p.x,p.y)){Object.assign(u,p,{placed:true,reserve:false});return true;}}return false;}
  if(typeof aiReinforcementPlacement==='function' && aiReinforcementPlacement(u))return true;
  for(let i = 0; i < 800; i++){ const y = rnd(u.r, BH - u.r), x = sideEdgeX(u.side, u.r); if(validReinf(u, x, y)){ u.x = x; u.y = y; u.placed = true; u.reserve = false; return true; } }
  return false;   // pas de place : reste en réserve ce tour
}
async function supplyReinforce(){
  const res = [0, 1].map(s => G.units.filter(u => u.side === s && u.reserve && !u.dead)); if(!res[0].length && !res[1].length) return;
  let a, b; do { a = d6(); b = d6(); } while(a === b);
  const w = a > b ? 0 : 1, k = d3();
  log(`<b>Renforts :</b> jet d'initiative ${a} – ${b} → ${SETUP[w].name} lance le D3 = <b>${k}</b> renfort(s) par bande.`);
  const left = [k, k]; let cur = w;
  while((left[0] > 0 && res[0].length) || (left[1] > 0 && res[1].length)){
    if(!(left[cur] > 0 && res[cur].length)){ cur = 1 - cur; continue; }
    const u = res[cur].shift(); left[cur]--;
    if(isAI(cur)){ if(!autoReinforce(u)){ log(`<small>${u.name} : aucune place pour entrer en jeu.</small>`); } else log(`${ulabel(u)} arrive en renfort.`); }
    else {
      if(G.scn.id==='breathe' && !breatheCanReinforce(u)){log(`${u.name} : aucun emplacement légal pour les renforts.`);cur=1-cur;continue;}
      G.reinforce = true; G.phase = 'deploy'; G.deploy = {side:cur, queue:[u], rest:[]}; G.hint = `Renfort — ${SETUP[cur].name} : placez ${u.name} contre le bord de votre zone, à plus de 8'' des ennemis`; refresh();
      await new Promise(r => { G.deploy.done = r; }); G.deploy = null; G.reinforce = false; G.phase = 'play'; refresh();
    }
    cur = 1 - cur;
  }
}
const supplyAlive = s => G.units.some(u => u.side === s && u.reserve && !u.dead);

function breatheCanReinforce(u){
  const z=zoneOf(u.side),ys=G.zones[u.side]==='t'?u.r:BH-u.r;
  for(let x=u.r;x<=BW-u.r;x+=.25)if(validReinf(u,x,ys))return true;
  for(let y=z.y0+u.r;y<=z.y1-u.r;y+=.25)if(validReinf(u,u.r,y)||validReinf(u,BW-u.r,y))return true;
  return false;
}
