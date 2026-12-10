'use strict';
// ===== Scénario Armoured Train : train blindé déraillé sur un plateau de 48" × 48" =====
// Le train occupe une colonne centrale : remblai (12"×19"), pont (12"×10"), remblai ; trois wagons ; une batterie (Sultanate Grand Cannon) sur le toit du wagon central.

const isTrain = () => !!(G && G.scn && G.scn.id === 'train');
const TRAIN_SIZE = 48, TRAIN_X0 = 18, TRAIN_COLW = 12;
const WAGON_X = 22, WAGON_W = 4;                           // wagons de 4″ × 8″ posés sur les remblais et le pont
const EMB_H = 5, WAGON_H = 1.73, SLOPE_W = 6;   // plateau de 12″ à 5″ de haut ; talus de 6″ de chaque côté, en dehors de l'empreinte (terrain difficile)                           // remblai et tablier à 5″ de haut ; hauteur de la caisse des wagons
const crateId = (() => { let n = 0; return () => ++n; })();

const TRAIN_DEEDS = {
  stone:{name:'No Stone Left Unturned', description:'Un modèle ami déverrouille deux wagons différents.'},
  run:{name:'Supply Run', description:'Deux modèles amis s’échappent avec une caisse (le second est crédité).'},
  koth:{name:'King of the Hill', description:'Un modèle ami termine 3 tours consécutifs sur un remblai ou le pont, à 3″ d’un wagon.'},
  line:{name:'Over the Enemy Line', description:'Un modèle ami s’échappe avec une caisse alors qu’il est entièrement dans la zone de déploiement ennemie.'},
  meat:{name:'Meat Grinder', description:'Un modèle ami met 3 ennemis hors de combat avec des tirs de la batterie.'},
  hold:{name:'Hold Your Ground', description:'Être la première bande de la partie à réussir un test de moral.', exclusive:true},
};
const trainDeedKey = (key, side) => `train:${side}:${key}`;
const trainDeedCompleted = (key, side) => !!(G.deeds && G.deeds[trainDeedKey(key, side)]);
function completeTrainDeed(key, side){
  const deed = TRAIN_DEEDS[key];
  if(!isTrain() || !deed || ![0, 1].includes(side)) return false;
  G.deeds = G.deeds || {};
  if(trainDeedCompleted(key, side) || (deed.exclusive && G.deeds['train:holdWinner'] !== undefined)) return false;
  G.deeds[trainDeedKey(key, side)] = {turn:G.turn}; if(deed.exclusive) G.deeds['train:holdWinner'] = side;
  log(`<b class="crit">★ Haut Fait — ${deed.name}</b> : ${SETUP[side].name} +1 VP. <small>${deed.description}</small>`);
  if(typeof queueDeedBanner === 'function') queueDeedBanner(deed, side);
  G.vp = trainVP(); refresh(); return true;
}
// 1 VP par Haut Fait, 1 par caisse pillée, 2 par caisse détruite, 3 par caisse emportée hors du plateau
function trainVP(){
  const T = G.train || {drawn:[0, 0], destroyed:[0, 0], escaped:[0, 0]}, deeds = s => Object.keys(TRAIN_DEEDS).filter(k => trainDeedCompleted(k, s)).length;
  return [0, 1].map(s => deeds(s) + T.drawn[s] + 2*T.destroyed[s] + 3*T.escaped[s]);
}

// ---------- Terrain ----------
function trainTerrain(){
  const T = [], pieces = []; let pid = 0;
  const addPiece = (parts, meta) => { parts.forEach(p => T.push(Object.assign({pieceId:pid}, p))); const x = Math.min(...parts.map(t => t.x)), y = Math.min(...parts.map(t => t.y));
    pieces[pid] = Object.assign({x, y, w:Math.max(...parts.map(t => t.x + t.w)) - x, h:Math.max(...parts.map(t => t.y + t.h)) - y, turn:0}, meta); pid++; };
  // remblais, pont, wagons (le train ne peut pas être modifié)
  [[0, 'Remblai 1'], [29, 'Remblai 2']].forEach(([y0, name]) => {
    addPiece([{k:'embank', x:TRAIN_X0, y:y0, w:TRAIN_COLW, h:19}], {kind:'train', name});
    addPiece([{k:'slope', x:TRAIN_X0 - SLOPE_W, y:y0, w:SLOPE_W, h:19, diff:true, dir:-1}, {k:'slope', x:TRAIN_X0 + TRAIN_COLW, y:y0, w:SLOPE_W, h:19, diff:true, dir:1}], {kind:'train', name:'Talus'});   // pente douce : terrain difficile
  });
  addPiece([{k:'bridge', x:TRAIN_X0, y:19, w:TRAIN_COLW, h:10}], {kind:'train', name:'Pont'});
  const wagons = [{id:0, y:4, h:8}, {id:1, y:20, h:8}, {id:2, y:36, h:8}].map(w => ({id:w.id, x:WAGON_X, y:w.y, w:WAGON_W, h:w.h, crates:null, doors:[{open:false, x:WAGON_X, y:w.y + w.h/2}, {open:false, x:WAGON_X + WAGON_W, y:w.y + w.h/2}], unlockedBy:null}));
  wagons.forEach(w => addPiece([{k:'wagon', x:w.x, y:w.y, w:w.w, h:w.h, open:true, cover:true, wid:w.id}], {kind:'train', name:'Wagon'}));
  addPiece([{k:'battery', x:23, y:23, w:2, h:2, block:true, nolos:true}], {kind:'train', name:'Gun Battery'});   // socle de 50 mm : terrain infranchissable, ne masque pas la vue
  // décor « No Man's Land » de part et d'autre du train (zones de déploiement de 6″ à gauche et à droite)
  const free = (r, m = 1.5) => r.x > 7 && r.x + r.w < TRAIN_SIZE - 7 && r.y > 2 && r.y + r.h < TRAIN_SIZE - 2 && !(r.x + r.w > TRAIN_X0 - SLOPE_W - 1 && r.x < TRAIN_X0 + TRAIN_COLW + SLOPE_W + 1) && !T.some(o => rectsOverlap(o, r, m));
  const tryAdd = (mk, tries = 80) => { for(let i = 0; i < tries; i++){ const parts = mk(); if(parts.every(p => free(p, 0.2))){ addPiece(parts, {kind:parts.some(p => p.k === 'wall') ? 'corner' : ({low:'linear', wire:'dangerous', crater:'difficult'}[parts[0].k]), variant:parts[0].k === 'crater' ? 'crater' : undefined}); return true; } } return false; };
  const sideX = left => left ? rnd(6.5, 10.5) : rnd(36.5, 40.5);
  for(const left of [true, false]){
    for(let i = 0; i < 2; i++) tryAdd(() => { const x = sideX(left), y = rnd(5, 38), w = rnd(4, 6), h = rnd(4, 6), fx = Math.random() < .5 ? 1 : 0, fy = Math.random() < .5 ? 1 : 0;
      return [{k:'wall', x, y:fy ? y : y + h - 0.5, w, h:0.5, block:true, cover:true}, {k:'wall', x:fx ? x : x + w - 0.5, y, w:0.5, h, block:true, cover:true}, {k:'rubble', x:fx ? x + 0.5 : x + w - 3.5, y:fy ? y + 0.5 : y + h - 3.5, w:3, h:3, diff:true, cover:true}]; });
    for(let i = 0; i < 3; i++) tryAdd(() => { const horiz = Math.random() < .5, l = rnd(3, 5); return [{k:'low', x:sideX(left), y:rnd(4, 40), w:horiz ? l : 0.7, h:horiz ? 0.7 : l, cover:true}]; });
    tryAdd(() => [{k:'wire', x:sideX(left), y:rnd(5, 40), w:1.6, h:6, danger:true}]);
    for(let i = 0; i < 2; i++) tryAdd(() => { const size = [2, 3, 5][Math.floor(Math.random()*3)]; return [{k:'crater', x:sideX(left), y:rnd(4, 40), w:size, h:size, diff:true, cover:true}]; });
  }
  return {T, pieces, wagons};
}
function trainSetup(wagons){
  G.train = {wagons, loose:[], drawn:[0, 0], destroyed:[0, 0], escaped:[0, 0], unlocked:[new Set(), new Set()], battery:{x:24, y:24, r:1}, batteryTurn:-1, batteryKills:{}, koth:{}};
}

// ---------- Géométrie ----------
const doorPoints = () => (G.train.wagons || []).flatMap(w => w.doors.map((d, i) => Object.assign(d, {wagon:w, side:i})));
const nearPoint = (u, p, d = 1) => Math.hypot(u.x - p.x, u.y - p.y) - u.r <= d;
function doorsNear(u, pred){ return doorPoints().filter(d => nearPoint(u, d) && (d.wagon.id !== 1 || trainLevel(u)) && (!pred || pred(d))); }   // wagon central : sur le pont, donc accessible seulement depuis le tablier
const looseNear = u => (G.train.loose || []).filter(c => nearPoint(u, c));
const onEmbankOrBridge = u => trainLevel(u) && G.terrain.some(t => (t.k === 'embank' || t.k === 'bridge') && inRect(u.x, u.y, t));
const nearWagon = (u, d = 3) => G.train.wagons.some(w => rectDist(u.x, u.y, w) - u.r <= d);
const touchesEdge = u => u.x - u.r <= 0.6 || BW - u.x - u.r <= 0.6 || u.y - u.r <= 0.6 || BH - u.y - u.r <= 0.6;
const whollyInZone = (u, s) => { const z = zoneOf(s); return u.x - u.r >= z.x0 - 0.01 && u.x + u.r <= z.x1 + 0.01 && u.y - u.r >= z.y0 - 0.01 && u.y + u.r <= z.y1 + 0.01; };
// batterie : se trouve sur le toit du wagon central, utilisable par tout modèle à 1″
const nearBattery = u => G.train && trainLevel(u) && Math.hypot(u.x - G.train.battery.x, u.y - G.train.battery.y) - u.r - G.train.battery.r <= 1;

// ---------- Actions ----------
function trainSpecials(u){
  const o = []; if(!isTrain() || !G.train) return o; const eng = touching(u).length;
  if(u.carry){ if(touchesEdge(u)) o.push({key:'ex:tr:escape', n:'S’échapper avec la caisse', tip:'Le modèle est au contact d’un bord : il quitte le plateau avec la caisse.', used:false, coded:true});
    o.push({key:'ex:tr:drop', n:'Lâcher la caisse', tip:'La caisse est posée à 1″ du modèle.', used:false, coded:true});
    if(friends(u).some(f => edge(u, f) <= 1 && !f.carry && !f.down)) o.push({key:'ex:tr:hand', n:'Passer la caisse à un allié', tip:'À un ami à 1″.', used:false, coded:true});
    o.push({key:'ex:tr:cdestroy', n:'Détruire la caisse (jet)', tip:'Jet de réussite : la caisse est détruite.', used:!!u.used['ex:tr:cdestroy'], coded:true}, {key:'ex:tr:cdraw', n:'Piller la caisse (jet)', tip:'Jet de réussite : bénédiction et caisse vidée.', used:!!u.used['ex:tr:cdraw'], coded:true});
    return o; }
  if(!eng && doorsNear(u, d => !d.open).length) o.push({key:'ex:tr:unlock', n:'Unlock Wagon', tip:'Un modèle à 1″ d’une porte verrouillée : jet de réussite ; D3 caisses derrière la première porte ouverte.', used:!!u.used['ex:tr:unlock'], coded:true});
  if(!eng && (doorsNear(u, d => d.open && d.wagon.crates > 0).length || looseNear(u).length)) o.push({key:'ex:tr:open', n:'Open Crate', tip:'Porter la caisse, la détruire ou la piller (sans jet pour ouvrir).', used:!!u.used['ex:tr:open'], coded:true});
  if(trainBatteryReady(u)) o.push({key:'ex:tr:battery', n:'Tirer avec la batterie (Grand Cannon)', tip:'Gun Battery : Sultanate Grand Cannon (portée 48″, +2 dés de blessure, Ignore Armour, Heavy). Une fois par tour, par un modèle à 1″ qui n’a pas bougé, ni lui ni le canon au contact d’un ennemi. Portée, vue et couvert sont mesurés depuis le canon. Un modèle touché mais pas hors de combat est projeté de D6″.', used:false, coded:true});
  return o;
}
async function trainRun(u, key){
  const T = G.train;
  if(key === 'ex:tr:unlock'){
    const ds = doorsNear(u, d => !d.open); if(!ds.length) return; u.used[key] = true; note(u, 'Unlock Wagon');
    const res = await successRoll(u, {label:'Unlock Wagon'}); if(res === 'fail') return;
    const d = ds[0]; d.open = true; const w = d.wagon;
    if(w.crates === null){ w.crates = d3(); log(`<b>🔓 ${ulabel(u)} déverrouille le wagon ${w.id + 1} : ${w.crates} caisse(s) à l'intérieur.</b>`); } else log(`<b>🔓 ${ulabel(u)} ouvre la seconde porte du wagon ${w.id + 1}.</b>`);
    fx(d.x, d.y, '🔓', '#9f9'); T.unlocked[u.side].add(w.id); if(T.unlocked[u.side].size >= 2) completeTrainDeed('stone', u.side);
    return;
  }
  if(key === 'ex:tr:open') return trainOpenCrate(u);
  if(key === 'ex:tr:battery'){ const real = trainBatteryTargets(u); if(!real.length){ log('<small>Batterie : aucune cible en vue.</small>'); return; }
    G.mode = {type:'shoot', wid:'gunbattery', targets:real, battery:true}; G.hint = 'Cliquez sur la cible de la batterie.'; return; }
  if(key === 'ex:tr:drop'){ trainDrop(u); return; }
  if(key === 'ex:tr:escape') return trainEscape(u);
  if(key === 'ex:tr:hand'){ const fr = friends(u).filter(f => edge(u, f) <= 1 && !f.carry && !f.down); if(!fr.length) return; const go = async t => { trainHand(u, t); };
    if(isAI(u.side) || fr.length === 1) return go(fr[0]); G.mode = {type:'pick', hint:'Cliquez sur l’allié qui reçoit la caisse (1″).', targets:fr, cb:go}; return; }
  if(key === 'ex:tr:cdestroy'){ u.used[key] = true; const res = await successRoll(u, {label:'Détruire la caisse'}); if(res !== 'fail'){ T.destroyed[u.side]++; log(`<b>💥 ${ulabel(u)} détruit la caisse (+2 VP).</b>`); u.carry = null; G.vp = trainVP(); refresh(); } return; }
  if(key === 'ex:tr:cdraw'){ u.used[key] = true; const res = await successRoll(u, {label:'Piller la caisse'}); if(res !== 'fail'){ T.drawn[u.side]++; gainBless(u); fx(u.x, u.y, '+✨', '#ffd'); log(`<b>✨ ${ulabel(u)} pille la caisse : bénédiction (+1 VP).</b>`); u.carry = null; G.vp = trainVP(); refresh(); } return; }
}
async function trainOpenCrate(u){
  const T = G.train, ds = doorsNear(u, d => d.open && d.wagon.crates > 0), lc = looseNear(u); if(!ds.length && !lc.length) return;
  u.used['ex:tr:open'] = true; note(u, 'Open Crate');
  const choice = isAI(u.side) ? (typeof aiTrainCrateChoice === 'function' ? aiTrainCrateChoice(u) : 'carry') : await askFor(u.side,'Open Crate', [{label:'Porter la caisse', value:'carry'}, {label:'Détruire (jet)', value:'destroy'}, {label:'Piller (jet)', value:'draw'}], 'Aucun jet n’est requis pour ouvrir. Un modèle qui porte une caisse ne peut plus que Bouger ou battre en retraite.');
  const take = () => { if(lc.length){ const c = lc[0]; T.loose = T.loose.filter(x => x !== c); return c; } ds[0].wagon.crates--; return {id:crateId()}; };
  if(choice === 'carry'){ const c = take(); u.carry = c; log(`${ulabel(u)} ramasse une caisse de ravitaillement.`); fx(u.x, u.y, '📦', '#fc6'); return; }
  const res = await successRoll(u, {label:choice === 'destroy' ? 'Détruire la caisse' : 'Piller la caisse'});
  if(res === 'fail') return; take();
  if(choice === 'destroy'){ T.destroyed[u.side]++; log(`<b>💥 ${ulabel(u)} détruit une caisse (+2 VP).</b>`); fx(u.x, u.y, 'Détruite !', '#f94'); }
  else { T.drawn[u.side]++; gainBless(u); fx(u.x, u.y, '+✨', '#ffd'); log(`<b>✨ ${ulabel(u)} pille une caisse : bénédiction (+1 VP).</b>`); }
  G.vp = trainVP(); refresh();
}
// pose la caisse à 1″ du modèle, sans contact avec un autre modèle
function trainDrop(u, silent){
  if(!u.carry) return; const c = u.carry; u.carry = null; let placed = false;
  for(let r = 0; r < 12 && !placed; r++) for(let a = 0; a < 16 && !placed; a++){
    const ang = a/16*Math.PI*2, d = u.r + 0.5 + r*0.15, x = clamp(u.x + Math.cos(ang)*d, 0.3, BW - 0.3), y = clamp(u.y + Math.sin(ang)*d, 0.3, BH - 0.3);
    if(alive().some(m => m !== u && Math.hypot(m.x - x, m.y - y) < m.r + 0.4)) continue; c.x = x; c.y = y; placed = true;
  }
  if(!placed){ c.x = u.x + u.r + 0.5; c.y = u.y; }
  G.train.loose.push(c); if(!silent) log(`<small>${u.name} lâche la caisse.</small>`);
}
function trainHand(u, t){ if(!u.carry) return; t.carry = u.carry; u.carry = null; log(`${ulabel(u)} passe la caisse à ${ulabel(t)}.`); }
function trainEscape(u){
  if(!u.carry || !touchesEdge(u)) return; const T = G.train, enemy = 1 - u.side, over = whollyInZone(u, enemy);
  u.carry = null; u.escaped = true; T.escaped[u.side]++; fx(u.x, u.y, '📦 Évadé !', '#9f9'); log(`<b>🏃 ${ulabel(u)} s'échappe avec une caisse (+3 VP).</b>`);
  T.runners = T.runners || [0, 0]; T.runners[u.side]++; if(T.runners[u.side] >= 2) completeTrainDeed('run', u.side);
  if(over) completeTrainDeed('line', u.side);
  G.vp = trainVP(); refresh();
}
// Fin d'activation d'un modèle qui porte une caisse : lâcher, passer, détruire, piller ou s'échapper
async function trainEndActivation(u){
  if(!isTrain() || !u.carry || u.dead || u.escaped) return;
  if(touchesEdge(u)){ trainEscape(u); return; }                       // au contact d'un bord : il s'échappe
  if(isAI(u.side)){ if(typeof aiTrainEnd==='function')await aiTrainEnd(u); return; }
  const c = await askFor(u.side,`${u.name} porte une caisse`, [{label:'Garder la caisse', value:'keep'}, {label:'Lâcher', value:'drop'}, ...(friends(u).some(f => edge(u, f) <= 1 && !f.carry && !f.down) ? [{label:'Passer à un allié', value:'hand'}] : []), {label:'Détruire (jet)', value:'destroy'}, {label:'Piller (jet)', value:'draw'}], 'Fin d’activation : que fait le porteur de la caisse ?');
  if(c === 'drop') trainDrop(u); else if(c === 'hand'){ const fr = friends(u).filter(f => edge(u, f) <= 1 && !f.carry && !f.down); trainHand(u, fr[0]); }
  else if(c === 'destroy') await trainRun(u, 'ex:tr:cdestroy'); else if(c === 'draw') await trainRun(u, 'ex:tr:cdraw');
}

// ---------- Hauts Faits liés aux combats et aux tours ----------
function trainOnKill(att, t, w){
  if(!isTrain() || att.side === t.side) return;
  if(w && w.battery){ const k = G.train.batteryKills; k[att.id] = (k[att.id] || 0) + 1; if(k[att.id] >= 3) completeTrainDeed('meat', att.side); }
}
function trainScoreTurn(){
  if(!isTrain()) return; const K = G.train.koth;
  alive().forEach(u => { if(onEmbankOrBridge(u) && nearWagon(u, 3)){ K[u.id] = (K[u.id] || 0) + 1; if(K[u.id] >= 3) completeTrainDeed('koth', u.side); } else K[u.id] = 0; });
  G.vp = trainVP(); log(`<b>Points de victoire (projection) — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b>`);
}
// le porteur lâche la caisse quand il tombe, est mis hors de combat ou est la cible d'une attaque de mêlée
const trainDropIfCarrying = (u, silent) => { if(u && u.carry) trainDrop(u, silent); };

// ---------- IA ----------
function trainGoal(u){
  if(!isTrain() || !G.train || u.carry) return null;
  const ds = doorPoints().filter(d => !d.open && !(d.wagon.crates !== null) && (d.wagon.id !== 1 || trainLevel(u))), open = doorPoints().filter(d => d.open && d.wagon.crates > 0 && (d.wagon.id !== 1 || trainLevel(u)));
  const pts = [...open, ...(G.train.loose || []), ...ds].sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y)); const p = pts[0]; if(!p) return null;
  const side = p.x !== undefined && p.wagon ? (p.side === 0 ? -1.2 : 1.2) : 0;
  return {cx:p.x + side, cy:p.y, x:p.x + side - 1.5, y:p.y - 1.5, w:3, h:3};
}
async function trainCarryMove(u){
  if(u.used.move || touching(u).length) return; const mv = unitMove(u), R = reachOf(u, mv, 'move');
  const dist = (x, y) => Math.min(x, BW - x, y, BH - y);
  let best = -1, bd = dist(u.x, u.y);
  for(let k = 0; k < GN*GN; k++){ if(!(R.dist[k] <= mv) || !cellOK(u, R, k, mv, 'move')) continue; const [cx, cy] = cellXY(k), d = dist(cx, cy) - u.r; if(d < bd){ bd = d; best = k; } }
  if(best >= 0) await doMoveTo(u, best, R, 'move');
}
async function aiTrain(u){
  if(!isTrain() || !G.train || u.dead || u.down || u.escaped) return false;
  if(u.carry){ if(typeof aiTrainCarrier==='function')await aiTrainCarrier(u);else await trainCarryMove(u); return 'done'; }
  if(touching(u).length) return false;
  if(doorsNear(u, d => !d.open).length && !u.used['ex:tr:unlock']){ await trainRun(u, 'ex:tr:unlock'); if(G.act.done || u.dead) return 'done'; }
  if(!u.carry && (doorsNear(u, d => d.open && d.wagon.crates > 0).length || looseNear(u).length) && !u.used['ex:tr:open']){ await trainOpenCrate(u); if(u.carry){ if(typeof aiTrainCarrier==='function')await aiTrainCarrier(u);else await trainCarryMove(u); return 'done'; } }
  const batt = trainBatteryReady(u) ? trainBatteryTargets(u).sort((a, b) => b.cost - a.cost)[0] : null;
  if(batt){ await trainBatteryShoot(u, batt); if(G.act.done || u.dead) return 'done'; }
  return false;
}

// ---------- Dessin (surcouche 2D ; en 3D elle est projetée sur le sol à côté des wagons) ----------
function drawTrain(){
  if(!isTrain() || !G.train) return; const T = G.train;
  const crate = (x, y, s = 0.55, col = '#b9893f') => { ctx.fillStyle = col; ctx.fillRect(px(x - s/2), px(y - s/2), px(s), px(s)); ctx.strokeStyle = '#3b2a12'; ctx.lineWidth = 1.5; ctx.strokeRect(px(x - s/2), px(y - s/2), px(s), px(s)); ctx.beginPath(); ctx.moveTo(px(x - s/2), px(y - s/2)); ctx.lineTo(px(x + s/2), px(y + s/2)); ctx.moveTo(px(x + s/2), px(y - s/2)); ctx.lineTo(px(x - s/2), px(y + s/2)); ctx.stroke(); };
  for(const w of T.wagons){
    w.doors.forEach((d, i) => { const dx = d.x + (i === 0 ? -0.35 : 0.35); ctx.fillStyle = d.open ? '#5fd35f' : '#e05555'; ctx.fillRect(px(dx - 0.25), px(d.y - 0.9), px(0.5), px(1.8)); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.strokeRect(px(dx - 0.25), px(d.y - 0.9), px(0.5), px(1.8)); });
  }
  trainCrateList().forEach(c => crate(c.x, c.y));
  alive().filter(u => u.carry).forEach(u => crate(u.x + u.r*0.8, u.y - u.r*0.8, 0.45, '#e0b050'));
  const b = T.battery; ctx.save(); ctx.fillStyle = '#2a2d31'; ctx.strokeStyle = '#d0a040'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px(b.x), px(b.y), px(b.r), 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6a6e75'; ctx.fillRect(px(b.x), px(b.y - 0.3), px(2.4), px(0.6)); ctx.fillStyle = '#d0a040'; ctx.font = 'bold ' + px(1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('G', px(b.x - 0.1), px(b.y)); ctx.restore();
}

// Niveau d'un modèle : « sur le train » (remblai, toit de wagon, tablier) ou au sol. Sous le pont on passe au sol ; on n'est sur le tablier que si l'on y est monté depuis un remblai.
const trInR = (x, y, t) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h;
function trainLevel(u){
  if(!isTrain() || !G.terrain) return false; let up;
  if(G.terrain.some(t => t.k === 'embank' && trInR(u.x, u.y, t))) up = true;
  else if(G.terrain.some(t => t.k === 'bridge' && trInR(u.x, u.y, t))) up = u.up === true;
  else up = false;
  return u.up = up;
}
function trainSyncLevels(){ if(isTrain() && G.train) alive().forEach(trainLevel); }
// Hauteur du sol sous une figurine (3D) : toit des wagons, remblai ou tablier à 5″, sinon 0
function trainElev(x, y, up){
  if(!isTrain() || !G.train) return 0;
  if(up !== false && G.train.wagons.some(w => trInR(x, y, w))) return EMB_H + WAGON_H;
  if(G.terrain.some(t => t.k === 'embank' && trInR(x, y, t))) return EMB_H;
  const sp = G.terrain.find(t => t.k === 'slope' && trInR(x, y, t)); if(sp) return slopeProfile(sp.dir, sp.dir < 0 ? sp.x + sp.w - x : x - sp.x, y);   // talus irrégulier : la hauteur monte progressivement
  if(G.terrain.some(t => t.k === 'bridge' && trInR(x, y, t))) return up ? EMB_H : 0;
  return 0;
}
// Clic en 3D : intersecte les plans du toit des wagons puis du remblai/tablier avant le plan du sol
function trainPickElev(ray){
  if(!isTrain() || !G.train) return null;
  for(let s = 0; s < 140; s += 0.2){   // marche le long du rayon jusqu'à croiser la surface (toit, talus, plateau, tablier)
    const x = ray.origin.x + ray.direction.x * s, y = ray.origin.y + ray.direction.y * s, z = ray.origin.z + ray.direction.z * s;
    if(y <= 0) return null; if(x < 0 || x > BW || z < 0 || z > BH) continue;
    if(y <= trainElev(x, z, true)) return {x, y:z};
  }
  return null;
}

// ---------- Gun Battery : Sultanate Grand Cannon (règles : 1 tir par tour, par un modèle à 1″ qui ne bouge pas) ----------
WEAPONS.gunbattery = {n:'Sultanate Grand Cannon', t:'r', range:48, hands:1, injD:2, kw:['ignoreArmour', 'heavy'], battery:true};
const batteryGhost = () => ({x:G.train.battery.x, y:G.train.battery.y, r:G.train.battery.r});
function trainBatteryReady(u){
  if(!isTrain() || !G.train || u.dead || u.down || u.carry) return false;
  const T = G.train; if(T.batteryTurn === G.turn || !nearBattery(u)) return false;
  if(touching(u).length || foes(u).some(f => edge(f, batteryGhost()) <= 1)) return false;   // ni le modèle ni le canon au contact d'un ennemi
  if(u.used.move || u.used.dash || u.charged || u.used.shoot || u.hevShot) return false;   // le modèle ne bouge pas pendant l'activation ; il doit pouvoir faire une action de tir
  return trainBatteryTargets(u).length > 0;
}
const trainBatteryTargets = u => { const g = batteryGhost(); return foes(u).filter(t => edge(g, t) <= WEAPONS.gunbattery.range && hasLOS(g, t) && !isHidden(t)); };
// Tir : portée, vue, couvert et direction de poussée sont mesurés depuis le canon (le tireur est placé temporairement sur le socle)
async function trainBatteryShoot(u, t){
  const B = G.train.battery, ox = u.x, oy = u.y, or_ = u.r; G.train.batteryTurn = G.turn;
  u.x = B.x; u.y = B.y; u.r = B.r;
  try { await doShoot(u, 'gunbattery', t); u.hevShot=true; } finally { if(!u.dead){ u.x = ox; u.y = oy; } u.r = or_; }
}
// Unstoppable Object : le modèle touché mais pas hors de combat est projeté de D6″ en ligne droite, à l'opposé du canon
async function trainPush(att, tgt){
  if(!tgt || tgt.dead) return; const away = {x:tgt.x + (tgt.x - att.x) * 10, y:tgt.y + (tgt.y - att.y) * 10, r:0};
  if(typeof hungerStep !== 'function') return; const m = hungerStep(tgt, away, d6()); log(`<b>Unstoppable Object :</b> ${ulabel(tgt)} est projeté de ${m.toFixed(1)}″.`);
}

// Caisses visibles sur le plateau : celles encore dans les wagons (rangées le long de la porte) puis celles posées au sol
function trainCrateList(){
  if(!isTrain() || !G.train) return [];
  const l = []; G.train.wagons.forEach(w => { for(let k = 0; k < (w.crates || 0); k++) l.push({x:w.x - 0.6, y:w.y + w.h/2 + 0.9 + k * 0.7}); });
  return l.concat((G.train.loose || []).map(c => ({x:c.x, y:c.y})));
}

// Profil du talus : hauteur à la distance d du plateau (d = 0 → 5″, d = SLOPE_W → 0″), avec bosses et creux irréguliers qui s'annulent en haut et en bas
function slopeProfile(dir, d, z){
  const u = Math.max(0, Math.min(1, d / SLOPE_W)), k = dir < 0 ? 0 : 1.7;
  const A = 0.2 * Math.sin(z * 0.9 + u * 3.1 + k) + 0.15 * Math.sin(z * 2.3 - u * 5.2 + 1.3 + k) + 0.1 * Math.sin(z * 4.1 + u * 9 + k);
  return EMB_H * Math.max(0, Math.min(1, Math.pow(1 - u, 1.45) + A * 5.6 * u * (1 - u) * (1 - u)));   // concave : le pied du talus arrive à plat sur le sol
}
