'use strict';
// ===== Actions, IA, déroulement de la partie =====

const cellIdx = (x, y) => clamp(Math.floor(y/CS), 0, GN-1)*GN + clamp(Math.floor(x/CS), 0, GN-1);
const cellXY = k => [((k%GN)+.5)*CS, (Math.floor(k/GN)+.5)*CS];
const allWeapons = u => [...new Set([...u.ranged, ...u.gren])];
const touching = u => engagedWith(u);
const fightable = u => engagedWith(u).filter(t => mayAttack(u, t));   // au contact et que l'on a le droit d'attaquer
// Cibles de charge : en vue (sauf Papillal Hide), à 12'' au plus
// Charge : la cible doit être à 12″ et en vue AU DÉBUT de l'activation (liste figée par runActivation).
// Une cible qui n'apparaît qu'après un Dash ou un autre déplacement n'est pas éligible.
const chargeReachNow = u => foes(u).filter(t => edge(u, t) <= 12 && (u.noLOSCharge || hasLOS(u, t)) && !isHidden(t));
const chargeCandidates = u => (G.act && !G.act.done && G.act.set.includes(u) && u.chargeIds) ? foes(u).filter(t => u.chargeIds.includes(t.id) && !isHidden(t)) : chargeReachNow(u);

// HEAVY : STRONG et Negate Heavy ignorent le mot-clé
const heavyNegated = u => u.kw.has('strong') || (u.neg && u.neg.has('heavy'));
function rangedState(u, wid){
  const w = WEAPONS[wid];
  if(touching(u).length) return 'Au contact';
  if(w.kw.includes('heavy') && !heavyNegated(u) && (u.used.move || u.used.dash || u.charged)) return 'Arme Lourde : pas après un Move / Dash / Charge / Retraite';   // HEAVY : tir et déplacement s'excluent dans les deux sens
  const burst = w.quickBursts && u.used.smgShots === 1;   // Quick Bursts (Submachine Gun) : un second Shoot si les deux utilisent le SMG
  if(w.t === 'g' ? u.used.throw : (u.used.shoot && !burst)) return w.t === 'g' ? 'Grenade déjà lancée' : 'Déjà tiré';
  if(!w.kw.includes('assault') && (u.charged || u.fought)) return 'Pas après Charge/Combat';
  if(u.shotNonAssault && false) return '';
  return '';
}
function canCharge(u){ return !u.used.move && !touching(u).length && !u.shotNonAssault && !u.hevShot; }

const isHidden = t => { if(!t.hidden) return false; if(foes(t).some(e => edge(e, t) <= 1.5)){ if(!(typeof onlineGuest==='function'&&onlineGuest()))t.hidden = false; return false; } return true; };
function validShootTargets(u, wid){
  const w = WEAPONS[wid];
  return foes(u).filter(t => edge(u, t) <= w.range + 1e-6 && hasLOS(u, t) && !isHidden(t));
}

// ---- Déplacements ----
// Terrain dangereux (v1.1) : jet risqué quand le modèle y entre ou y est activé ; échec = jet de blessure, puis fin de l'activation
const inDanger = u => !!getStatic(u.r, u.fly, u.negDiff).danger[cellIdx(u.x, u.y)];
async function dangerousTerrain(u){
  const res = await successRoll(u, {risky:true, label:'Terrain dangereux', noEnd:true});
  if(res !== 'fail') return false;
  fx(u.x, u.y, 'Empêtré !', '#fa4');
  await injuryRoll(u, u, {n:'Terrain dangereux', t:'terrain', kw:[], injD:0, injM:0}, {noBlood:true});
  endAct(); return true;
}
async function execMove(u, path){
  u.fort = false; u.dugIn = false;   // Dug In : le couvert du Shovel se perd dès que le modèle quitte sa position de départ
  if(typeof courtLHP === 'function' && await courtLHP(u, path)) return;   // Left-Hand Path : le sort peut interrompre et téléporter le mouvement
  const st = getStatic(u.r, u.fly, u.negDiff);
  const di = path.findIndex(p => st.danger[cellIdx(p[0], p[1])]);
  if(di > 0){
    await animatePath(u, path.slice(0, di+1));
    if(u.dead || u.down)return;
    log(`${ulabel(u)} entre dans un terrain dangereux…`);
    if(await dangerousTerrain(u)) return;
    await animatePath(u, path.slice(di));
  } else await animatePath(u, path);
  if(typeof exAfterMove === 'function') await exAfterMove(u);
}
async function doMoveTo(u, k, R, mode){
  u.hidden = false;
  const budget = moveBudget(u, mode);
  if(mode==='retreat' && !canRetreat(u))return false;
  if(!cellOK(u, R, k, budget, mode === 'retreat' ? 'retreat' : 'move')) return false;
  const travelled = R.dist[k];
  const path = pathTo(R, k);
  if(mode === 'retreat'){
    note(u, 'Retraite'); u.retreatedFrom = engagedWith(u).map(e => e.id);
    if(typeof hungerOnRetreat === 'function') await hungerOnRetreat(u);
    let skipHits = false; if(typeof offerSpell === 'function' && hasP(u, 'Shadow Walker')) skipHits = !!await offerSpell(u, 'Shadow Walker', 'les ennemis ne peuvent pas frapper pendant sa retraite.');
    if(typeof itemsOnRetreat === 'function' && !(await itemsOnRetreat(u))) return false;   // Takwin Anqā Bird
    const adj = (skipHits || u.grandAnchorite) ? [] : engagedWith(u).filter(e => !(u.amalgam && e.r * 2 * 25.4 <= 32.5) && !(u.def.n === 'Witchburner' && !e.kw.has('elite')));   /* Elitist (Witchburner) : seuls les ELITE frappent */   // Unstoppable (Amalgam) : pas de frappe gratuite des socles de 32 mm ou moins   // Grand Anchorite : pas d'attaque de mêlée sur sa retraite ; v1.1 : un ennemi à terre frappe aussi (-1D)
    for(const e of adj){
      if(u.dead || u.down) break;
      log(`${ulabel(e)} frappe ${ulabel(u)} pendant la retraite !`);
      await freeStrike(e, u, {bonus:(e.ghost ? -1 : 0) + (/eirerangers/.test(SETUP[u.side].fid) ? -1 : 0)});   // Hit-and-Run Tactics : -1D contre un Éire qui bat en retraite
    }
    u.used.move = true;
    if(u.dead || u.down){ return true; }
  }
  note(u, mode === 'dash' ? 'Dash' : 'Déplacement');
  if(mode === 'move'){ u.used.move = true; u.moveLeft = Math.max(0, budget - travelled); }
  if(mode === 'dash'){ u.used.dash = true; u.dashLeft = Math.max(0, budget - travelled); }
  const beforeMove={x:u.x,y:u.y};
  u._lhpBudget = budget;
  u._mm = mode; u._mt = null; u._cf = false; u.lhpRemain = null;
  await execMove(u, path);
  if(u.lhpRemain != null){ if(mode === 'move' || mode === 'retreat') u.moveLeft = u.lhpRemain; if(mode === 'dash') u.dashLeft = u.lhpRemain; u.lhpRemain = null; }   // Left-Hand Path : seule la part restante du déplacement reste disponible
  if(mode==='retreat' && Math.hypot(u.x-beforeMove.x,u.y-beforeMove.y)>.001 && typeof prideBurningShame==='function')await prideBurningShame(u);
  if(typeof prideCheckLaurels==='function')prideCheckLaurels(u);
  if(mode !== 'dash' || u.dashLeft < 0.5) u.slowDash = false;
  return true;
}
async function doDashRoll(u){
  if(u.used.dash || u.hevShot) return false;
  if(u.shroud){ log(`<small>${u.name} porte le Shroud of Balak : aucun Dash possible.</small>`); return false; }
  const angelic = alive(u.side).some(f => f.angelic && !f.dead && edge(u, f) <= 8) ? 1 : 0;   // Angelic Fanfare
  let serenade = 0; if(typeof courtVar === 'function' && typeof isCourt === 'function' && isCourt(u.side) && courtVar(u.side) === 'fleshdivanoflust' && (u.sin || 0) > 0 && alive(u.side).some(f => f.horn)){ const go = isAI(u.side) ? true : await askFor(u.side,'Black Serenade', [{label:'Dépenser 1 Péché (+1D)', value:1}, {label:'Non', value:0}], 'Horn of Luxuria : +1D au jet de Dash.'); if(go){ u.sin--; serenade = 1; } }
  const fanfare0 = alive(u.side).some(f => (f === u || edge(u, f) <= 4) && (f.items || []).some(i => /^(Musical Instrument|Carnyx|Bagpipes)$/.test(i))) ? 1 : 0;
  const beastDash = typeof courtBeast === 'function' ? await courtBeast(u, 'dash') : 0;   // Spirit of the Beast
  const fanfare = Math.max(fanfare0, angelic) + serenade + (u.cup ? 1 : 0) + beastDash + (typeof mehteranDash === 'function' ? mehteranDash(u) : 0);   // Fanfare (instrument 4'' / Angelic Instrument 8''), Black Serenade, Cup of Filth
  const mod = fanfare + (u.thunder ? 1 : 0) + ((u.ups || []).includes('Rapid Assault') ? 1 : 0) + (/hereticnaval/.test(SETUP[u.side].fid) ? 1 : 0) + (typeof hasP === 'function' && hasP(u, 'Blind Rage') ? 1 : 0) + (typeof isCourt === 'function' && isCourt(u.side) && courtVar(u.side) === 'hungeringthroneofgluttony' && !u.kw.has('elite') ? 1 : 0);
  const pb = typeof pilDashBonus === 'function' ? pilDashBonus(u) : 0;
  let hd = 0; if(hasIt(u, /^Holy Diesel Engine$/)){ const go = isAI(u.side) ? u.blood < 3 : await askFor(u.side,'Holy Diesel Engine', [{label:'+2D (1 marqueur de sang)', value:1}, {label:'Non', value:0}], 'Advanced Design : +2D au jet de Dash, mais 1 marqueur de sang sur le modèle.'); if(go){ hd = 2; await giveBlood(null, u, 1); } }
  note(u, 'Dash (jet)'); const res = await successRoll(u, {mod:mod + pb + hd, risky:true, label:'Dash' + (pb ? ` (+${pb}D pèlerin)` : ''), noEnd:false});
  u.used.dash = true;
  if(res !== 'fail' && typeof hasAb === 'function' && (hasAb(u, 'Slow') || u.ghost)) u.slowDash = true;
  return res !== 'fail';
}
// SKIRMISHER (v1.1) : la cible d'une charge peut esquiver de D3″ avant le mouvement de charge (ici en ligne droite, à l'opposé du chargeur)
async function skirmishDodge(t, u){
  if(!t.kw.has('skirmisher') || t.down || t.dead) return;
  if(!isAI(t.side) && !await askFor(t.side, `${esc(t.name)} : esquiver ?`, [{label:'Esquiver de D3″', value:1}, {label:'Rester', value:0}], `SKIRMISHER : ${esc(t.name)} est la cible d'une charge de ${esc(u.name)}.`)) return;
  const d = 1 + Math.floor(Math.random() * 3), ang = Math.atan2(t.y - u.y, t.x - u.x), st = getStatic(t.r, t.fly, t.negDiff);
  let moved = 0;
  for(let s2 = 0.25; s2 <= d + 1e-6; s2 += 0.25){
    const nx = t.x + Math.cos(ang) * 0.25, ny = t.y + Math.sin(ang) * 0.25;
    if(nx - t.r < 0 || ny - t.r < 0 || nx + t.r > BW || ny + t.r > BH || st.blocked[cellIdx(nx, ny)] || alive().some(o => o !== t && Math.hypot(nx - o.x, ny - o.y) < t.r + o.r) || foes(t).some(e => e !== u && Math.hypot(nx - e.x, ny - e.y) - t.r - e.r <= 1)) break;
    t.x = nx; t.y = ny; moved += 0.25;
  }
  log(`${ulabel(t)} esquive la charge (Skirmisher, D3 = ${d}) : ${moved}'' parcourus.`); fx(t.x, t.y, 'Esquive', '#9cf');
}
async function doCharge(u, t){
  u.hidden = false; note(u, 'Charge sur ' + t.name); await aiAnnounce(u, 'charge', '', t);
  await skirmishDodge(t, u);
  let bonus = 0, nt = '', fixed12 = false, chargeDice = [], chargeKept = [], chargeSides = 6;
  if(typeof hasP === 'function' && hasP(u, 'Charge of Hatred')){
    fixed12 = true; nt = 'Charge of Hatred (Mvt 12)';
    const closest = foes(u).filter(e => hasLOS(u, e)).sort((a, b) => edge(u, a) - edge(u, b))[0];
    if(closest && closest !== t){ const r = await successRoll(u, {risky:true, opp:t, label:'Charge of Hatred'}); if(r === 'fail'){ u.used.move = true; return false; } }
  } else if(!u.heavy){
    if(u.bulky || (typeof isCourt === 'function' && isCourt(u.side) && courtVar(u.side) === 'hungeringthroneofgluttony' && u.kw.has('elite'))){ bonus = 1 + Math.floor(Math.random()*3); chargeSides = 3; chargeDice = chargeKept = [bonus]; nt = 'D3'; }
    else if(u.abil.has('shockCharge')){ const a = d6(), b = d6(); bonus = Math.max(a, b); chargeDice = [a,b]; chargeKept = [bonus]; nt = `2D6 (${a},${b}) garde le meilleur`; }
    else { bonus = d6(); chargeDice = chargeKept = [bonus]; nt = 'D6'; }
  } else nt = 'Lourd : aucun bonus';
  if(u.standing) bonus = bonus/2;   // v1.1 : les fractions de distance sont conservées
  const total = fixed12 ? 12 : Math.min(12, unitMove(u) + bonus);
  log(`${ulabel(u)} charge ${ulabel(t)} : ${unitMove(u)}'' + bonus ${nt} = <b>${total}''</b>`);
  const chargeNotes = [`Mouvement : ${unitMove(u)}″`, nt];
  if(u.standing) chargeNotes.push('Relèvement : bonus de charge divisé par 2');
  chargeNotes.push(fixed12 ? 'Portée fixe : 12″' : `Bonus appliqué : +${bonus}″ ; portée plafonnée à 12″`);
  const chargeCard = showDice('Charge', {dice:chargeDice, kept:chargeKept, total:chargeKept[0] || 0}, 'Déplacement en cours', '', {actor:u, target:t, sides:chargeSides, notes:chargeNotes, calculation:`Portée : ${total}″`, effect:'Recherche du chemin vers la cible…'});
  const chargeResult = (ok, effect) => {
    if(!chargeCard) return;
    const result = chargeCard.querySelector('.dout'); result.textContent = ok ? 'Charge réussie' : 'Charge ratée'; result.className = `dout ${ok ? 'success' : 'fail'}`;
    chargeCard.querySelector('.dice-effect').textContent = effect;
  };
  fx(u.x, u.y - 1.5, `Charge ${total}''`, '#ffd');
  let R = reachOf(u, 99, 'charge', t),chargeTargets=[t];
  let best = -1, bd = Infinity;
  for(let k = 0; k < GN*GN; k++){
    if(!(R.dist[k] < bd)) continue; if(R.blockedCell(k) && k !== R.s) continue;
    const [cx, cy] = cellXY(k); const e = Math.hypot(cx-t.x, cy-t.y) - u.r - t.r;
    if(e > 1.0 || e < 0.02) continue;
    if(friends(u).some(f => Math.hypot(cx-f.x, cy-f.y) < u.r+f.r-0.05)) continue;
    best = k; bd = R.dist[k];
  }
  // Chercher un point d'arrivée légal au contact de deux cibles visibles.
  let multiDistance=Infinity;
  for(const other of chargeCandidates(u).filter(e=>e!==t && edge(e,t)<=2+2*u.r)){
    const reach=reachOf(u,total,'charge',new Set([t,other]));
    for(let k=0;k<GN*GN;k++){
      if(reach.dist[k]>total || reach.dist[k]>=multiDistance || reach.blockedCell(k))continue;
      const [x,y]=cellXY(k),ghost={x,y,r:u.r};
      if([t,other].some(e=>edge(ghost,e)>1 || edge(ghost,e)<.02))continue;
      if(friends(u).some(f=>Math.hypot(x-f.x,y-f.y)<u.r+f.r-.05))continue;
      best=k;multiDistance=reach.dist[k];R=reach;bd=multiDistance;chargeTargets=[t,other];
    }
  }
  u.used.move = true; u.charged = true; u.fort = false;
  if(best < 0){ chargeResult(false, 'Aucun chemin de charge légal'); log('<small>Aucun chemin de charge.</small>'); return false; }
  let path = pathTo(R, best), ok = bd <= total;
  if(!ok){
    // charge ratée : avance aussi loin que possible
    let k = best; while(k >= 0 && (R.dist[k] > total || friends(u).some(f => { const [cx, cy] = cellXY(k); return Math.hypot(cx-f.x, cy-f.y) < u.r+f.r-0.05; }))) k = R.prev[k];
    path = k >= 0 ? pathTo(R, k) : [[u.x, u.y]];
    log(`<b class="fail">Charge ratée</b> : ${bd.toFixed(1)}'' nécessaires.`);
  }
  u._lhpBudget = total;
  u._mm = 'charge'; u._mt = chargeTargets.length === 1 ? t : null; u._cf = !ok; u._lhpDone = false;
  await execMove(u, path);
  ok=(ok || u._lhpDone) && !u.dead && !u.down && chargeTargets.every(e=>!e.dead && edge(u,e)<=1.000001);
  if(ok && typeof itemsAfterCharge === 'function') await itemsAfterCharge(u);
  if(ok && typeof ironAfterCharge === 'function') await ironAfterCharge(u);
  if(ok){u.trenchChargeTargets=chargeTargets.filter(inTrench).map(e=>e.id);log(`<b class="success">Charge réussie</b>${chargeTargets.length>1?' — '+chargeTargets.map(e=>ulabel(e)).join(' et '):''}`);claimOnCharge(u,chargeTargets);if(lootersActive())lootersOnCharge(u,chargeTargets);if(betrayalActive())btOnCharge(u,chargeTargets);}
  chargeResult(ok, `${bd.toFixed(1)}″ nécessaires · ${ok ? 'Au contact de ' + chargeTargets.map(e=>e.name).join(' et ') : u.dead ? 'Charge interrompue : hors de combat' : u.down ? 'Charge interrompue : à terre' : 'La cible n’est pas atteinte'}`);
  return ok;
}
// Après une charge réussie, on enchaîne directement sur l'action Combattre si elle est possible
async function chainFight(u){
  const eng = fightable(u); if(!eng.length || u.used.fight || u.shotNonAssault || u.noAtk || u.down || u.dead) return;
  if(eng.length === 1) await doFight(u, eng[0]);
  else { G.mode = {type:'fight', targets:eng}; G.reachCells = []; log('<small>Charge réussie : choisissez la cible du combat.</small>'); }
}
async function doShoot(u, wid, t){
  const w = WEAPONS[wid];
  if(w.t !== 'g') u.used.smgShots = w.quickBursts && (!u.used.shoot || u.used.smgShots === 1) ? (u.used.smgShots || 0) + 1 : 2;
  (w.t === 'g' ? u.used.throw = true : u.used.shoot = true); u.hidden = false; note(u, (w.t === 'g' ? 'Lancer ' : 'Tir ') + w.n + ' → ' + t.name);
  await aiAnnounce(u, w.t === 'g' ? 'lance' : 'tire avec', w.n, t);
  if(!w.kw.includes('assault')) u.shotNonAssault = true;
  let target = t;
  const swid = (typeof itemsShootWid === 'function') ? await itemsShootWid(u, wid) : wid, w2 = WEAPONS[swid], results = [];
  const n = w2.auto || 1;
  // AUTOMATIC (X) : chaque attaque refait le choix de cible (ennemi à 6″ de la première cible) et le test de tir dans une mêlée
  for(let i = 0, aim = t; i < n && !u.dead; i++){
    if(i > 0){ await sleep(G.fast ? 0 : 120); aim = await nextAutoTarget(u, swid, t, aim, i); if(!aim) break; }
    const tg = await meleeShotTarget(u, w2, aim);
    if(!tg){ results.push('miss'); continue; }
    target = tg; results.push(await resolveAttack(u, tg, swid, {}));
    if(u.down || u.dead) break;
  }
  if(typeof exAfterShot === 'function') await exAfterShot(u, wid, target);
  if(typeof itemsAfterShot === 'function') await itemsAfterShot(u, wid, target, results);
  if(w.kw.includes('consumable')){ u.gren = u.gren.filter(g => g !== wid); u.ranged = u.ranged.filter(g => g !== wid); }
  if(w.kw.includes('heavy') && !heavyNegated(u)) u.hevShot = true;
  if(w2.kw.includes('reload') && !u.dead){ log('<small>Rechargement : fin de l\'activation.</small>'); endAct(); }
  u.aim = u.aim; // la visée dure toute l'activation
}
// Tir dans une mêlée (v1.1) : si un ami du tireur est à 1″ de la cible, D6 ; sur 1-3 le tireur doit viser un de ces amis, en vue et à portée ; s'il n'y en a aucun, l'attaque échoue
async function meleeShotTarget(u, w, t){
  const engaged = friends(u).filter(f => f.side === u.side && edge(f, t) <= 1.0);
  if(!engaged.length) return t;
  const r = d6();
  if(r >= 4){ log(`Tir dans une mêlée : D6 = ${r} → cible ennemie autorisée`); return t; }
  const ok = engaged.filter(f => edge(u, f) <= w.range + 1e-6 && hasLOS(u, f));
  if(!ok.length){ log(`Tir dans une mêlée : D6 = ${r} → <b class="fail">aucun allié visable : l'attaque échoue</b>`); fx(t.x, t.y, 'Raté', '#aaa'); return null; }
  const f = (ok.length === 1 || isAI(u.side)) ? [...ok].sort((a, b) => (a.cost || 0) - (b.cost || 0))[0] : await askFor(u.side, 'Tir dans une mêlée', ok.map(x => ({label:x.name, value:x})), `D6 = ${r} : le tir doit viser un allié au contact de ${esc(t.name)}.`);
  log(`Tir dans une mêlée : D6 = ${r} → <b class="fail">doit viser ${esc(f.name)}</b>`);
  return f;
}
// Cible de l'attaque AUTOMATIC suivante : la même ou un autre ennemi visible et à portée, à 6″ de la première cible
async function nextAutoTarget(u, wid, first, cur, i){
  const cands = validShootTargets(u, wid).filter(e => e === first || edge(e, first) <= 6);
  if(!cands.length) return null;
  const keep = cands.includes(cur) ? cur : null;
  if(isAI(u.side) || cands.length === 1) return keep || [...cands].sort((a, b) => edge(a, first) - edge(b, first))[0];
  return askFor(u.side, `Tir ${i + 1} de ${esc(u.name)}`, cands.map(e => ({label:`${e.name}${e === keep ? ' (même cible)' : ''}${e.down ? ' — à terre' : ''}`, value:e})), 'AUTOMATIC : chaque tir peut viser un ennemi différent à 6″ de la première cible.');
}
// Free strike (v1.1) : quand un modèle quitte le contact (1″) d'un ennemi, celui-ci l'attaque avec l'arme de mêlée de son choix ; CLEAVE (X) donne X attaques
const meleeScore = id => { const w = WEAPONS[id] || {}; return 2 * (w.dice || 0) + 2 * (w.injD || 0) + (w.injM || 0) + 1.5 * ((w.cleave || 1) - 1) + (w.kw || []).filter(k => /critical|deadly|ignoreArmour/.test(k)).length; };
const pistolsOf = u => (u.ranged || []).filter(id => (WEAPONS[id]?.kw || []).includes('pistol'));
async function freeStrike(e, u, o = {}){
  if(e.noAtk || !e.melee || !e.melee.length || !mayAttack(e, u)) return;
  const opts = [...e.melee, ...pistolsOf(e)];
  let wid = e.melee[0];
  if(opts.length > 1) wid = isAI(e.side) ? (e.melee[0] === 'unarmed' && pistolsOf(e).length ? pistolsOf(e)[0] : [...e.melee].sort((a, b) => meleeScore(b) - meleeScore(a))[0]) : await askFor(e.side, `Frappe gratuite de ${esc(e.name)}`, opts.map(id => ({label:WEAPONS[id].n + (WEAPONS[id].t === 'r' ? ' (tir à 1″)' : ''), value:id})), `${esc(u.name)} quitte le contact : une attaque avec l'arme choisie (un pistolet tire une fois).`);
  if(WEAPONS[wid].t === 'r'){ if(!u.dead && !u.down) await resolveAttack(e, u, wid, Object.assign({}, o, {pistolMelee:true})); return; }
  const w = WEAPONS[wid], n = w.sweep ? 1 : Math.max(w.cleave || 1, e.cleaveMelee || 0);
  for(let i = 0; i < n; i++){ if(u.dead || u.down || e.dead) break; await resolveAttack(e, u, wid, Object.assign({melee:true}, o)); }
}
// Cible de l'attaque suivante (Cleave) : l'humain choisit parmi les ennemis au contact, l'IA garde sa cible tant qu'elle est debout
async function nextMeleeTarget(u, t, cands, i){
  if(!cands.length) return null;
  const keep = (!t.dead && edge(u, t) <= 1.0) ? t : null;
  if(i === 0 || cands.length < 2 || isAI(u.side)) return keep || pick(cands);
  return askFor(u.side, `Attaque ${i + 1} de ${esc(u.name)}`, cands.map(e => ({label:`${e.name}${e === keep ? ' (même cible)' : ''}${e.down ? ' — à terre' : ''}`, value:e})), 'CLEAVE : chaque attaque peut viser un ennemi différent au contact.');
}
async function doFight(u, t){
  if(u.noAtk){ log(`<small>${u.name} n'a aucune arme et ne peut pas attaquer.</small>`); return; }
  if(lootersActive()&&t.carryingCrate)lootersDropCarrier(t);
  note(u, 'Combat : ' + t.name); await aiAnnounce(u, 'attaque', '', t);
  u.used.fight = true; u.fought = true; u.fort = false;
  let ws = u.melee;
  if(u.chooseMelee && ws.length > 1){
    const wid = isAI(u.side) ? ws[0] : await askFor(u.side,'Arme de mêlée', ws.map(id => ({label:WEAPONS[id].n, value:id})), 'Choisissez une arme ; les autres restent en réserve pendant ce combat.');
    ws = [wid];
  }
  const nearby = () => fightable(u);
  const attackWith = async (wid, off) => {
    const w = WEAPONS[wid];
    if(w.sweep){   // Tenderiser Maul (Mulch) : Swinging Blow (1 attaque par ennemi à 1″) ou Crushing Blow (+2 au modificateur de blessure)
      const en = nearby(); let crush = en.length === 1;
      if(en.length > 1 && !isAI(u.side)) crush = await askFor(u.side, 'Mulch', [{label:'Swinging Blow', value:false}, {label:'Crushing Blow', value:true}], 'Swinging Blow : une attaque contre chaque ennemi à 1″. Crushing Blow : une attaque à +2 au modificateur de blessure.');
      if(crush){ let t = en[0]; if(en.length > 1 && !isAI(u.side)){ const id = await askFor(u.side, 'Crushing Blow', en.map(e => ({label:e.name, value:e.id})), 'Cible du Crushing Blow'); t = en.find(e => e.id === id) || t; } if(t) await resolveAttack(u, t, 'x_crushing', {melee:true, offhand:off}); return; }
      for(const e of en){ if(u.dead || u.down) return; await resolveAttack(u, e, wid, {melee:true, offhand:off}); } return; }
    const n = Math.max(w.cleave || 1, u.cleaveMelee || 0); let allHit = true, first = null;
    for(let i = 0; i < n; i++){
      if(u.dead || u.down) return;
      const tg = await nextMeleeTarget(u, t, nearby(), i);
      if(!tg) break;
      if(i === 0) first = tg;
      const ik = wid === 'x_fly_limbs' && i === 3 && allHit && tg === first && tg.r*2*25.4 <= 32.5;   // Beelzebub's Embrace : 4 touches sur une cible de 32 mm ou moins
      const rr = await resolveAttack(u, tg, wid, {melee:true, offhand:off || (w.cleaveOff && i > 0), instaKill:ik});
      allHit = allHit && rr === 'hit' && tg === first;
    }
  };
  if(u.def.abilList.some(x => /Annihilator/i.test(x[0]))){ for(const wid of ws){ if(u.dead || u.down) return; await attackWith(wid, false); } return; }
  // PISTOL (v1.1) : une attaque à distance unique contre un ennemi au contact, à la place d'une attaque de mêlée
  const pistols = pistolsOf(u); let first = ws[0];
  if(pistols.length) first = isAI(u.side) ? (ws[0] === 'unarmed' ? pistols[0] : ws[0]) : await askFor(u.side, `Attaque de ${esc(u.name)}`, [{label:WEAPONS[ws[0]].n, value:ws[0]}, ...pistols.map(id => ({label:`${WEAPONS[id].n} (tir à 1″)`, value:id}))], 'PISTOL : un pistolet peut tirer une fois sur un ennemi au contact à la place d\'une attaque de mêlée.');
  if(pistols.includes(first)){ const tg = (!t.dead && edge(u, t) <= 1.0) ? t : nearby()[0]; if(tg) await resolveAttack(u, tg, first, {pistolMelee:true}); }
  else await attackWith(ws[0], false);
  if(ws[1] && !u.dead && !u.down) await attackWith(ws[1], true);
  // Sucked Dry (Armour of the Fly) : attaque de mêlée supplémentaire à +1 dé ; si elle touche, 1 marqueur de sang au lieu du jet de blessure
  if(u.armourId === 'fly' && !u.dead && !u.down){ const tg = (!t.dead && edge(u, t) <= 1.0) ? t : nearby()[0];
    if(tg){ const res = await successRoll(u, {mod:(u.mD || 0) + 1, label:'Sucked Dry', attack:true, opp:tg}); if(res !== 'fail'){ await giveBlood(u, tg, 1); log(`${ulabel(u)} draine ${ulabel(tg)} (Sucked Dry) : +1 marqueur de sang.`); } } }
}

// ---- Actions spéciales ----
const SPECIALS = {
  aim:      {n:'Aim (+2D)', abil:'aim', tip:'Jet risqué avec +2D. Si réussi : +2D à toutes les attaques à distance du modèle jusqu\'à la fin de son activation.'},
  godWith:  {n:'God is With Us!', abil:'godWith', tip:'Jet risqué. Si réussi : place 1 marqueur de bénédiction sur le modèle ou sur un allié à 6\'\'.'},
  fortify:  {n:'Fortify (couvert)', abil:'fortify', tip:'Jet risqué. Si réussi : le modèle bénéficie du couvert tant qu\'il ne bouge pas.'},
  puppet:   {n:'Puppet Master', abil:'puppet', tip:'Jet risqué. Si réussi : choisissez un modèle à 12\'\' en vue ; il est déplacé de D6\'\' dans la direction indiquée.'},
  holdFire: {n:'Hold Your Fire!', abil:'holdFire', tip:'Désigne un ennemi en vue : l\'activation du Lieutenant s\'arrête et l\'adversaire doit activer ce modèle ensuite.'},
  sacrament:{n:'Ammunition Sacrament', abil:'sacrament', tip:'Jet risqué. Si réussi : un allié à 1\'\' en vue reçoit un sacrement jusqu\'à la fin de sa prochaine activation — Guided Path : +1D à ses tirs ; His Wrath : tirs avec Blast 2\'\' et Éclats ; His Word : +1 dé de blessure à ses tirs.'},
  hide:     {n:'Hide', abil:'hide', tip:'Jet risqué avec +1D. Si réussi : le modèle ne peut plus être ciblé par un tir ou une charge tant qu\'il n\'agit pas (déplacement, charge, tir) ou qu\'un ennemi n\'arrive pas à 1,5\'\'.'},
  gaze:     {n:'Necrotic Gaze', abil:'gaze', tip:'Jet de réussite. Si réussi : double les marqueurs de sang d\'un ennemi à 24\'\' en vue (max 6), ou 1 s\'il n\'en a aucun.'},
  portal:   {n:'Goetic Portal', abil:'portal', tip:'Jet risqué +1D. Si réussi : le Warlock se redéploie n\'importe où à 6\'\' (même à terre ou au contact).'},
  vengeful: {n:'Vengeful Scripture', abil:'vengeful', tip:'Tir +2D sur un ennemi à 18\'\' en vue (ASSAULT, IGNORE COVER). Réussite : blessure avec +1 modificateur par marqueur de sang de la cible ; critique : ignore l\'armure, +1 dé de blessure, et le bonus par sang compte deux fois.'},
  treat:    {n:'Soigner (Medi-Kit)', eqs:'medi', tip:'Jet risqué (+2D pour un Combat Medic). Si réussi : retire 1 marqueur de sang d\'un modèle à 1\'\' (ou le vôtre), ou relève un allié à terre à 1\'\'.'},
};
// Liste des actions disponibles pour un modèle : codées + « manuelles » (effet à appliquer par le joueur)
function specialsFor(u){
  const out = [], coded = new Set();
  for(const k in SPECIALS){ const S = SPECIALS[k]; if((S.abil && u.abil.has(S.abil)) || (S.eqs && u.eq.has(S.eqs))){ coded.add(k); out.push({key:k, n:S.n, tip:SPECIALS[k].tip, used:!!u.used[k] || (k === 'vengeful' && !!u.used.shoot), coded:true}); } }
  castableSpells(u).forEach(sp => out.push({key:'cast:' + sp.key, n:'✦ ' + sp.n + ' (' + sp.costs.join('/') + ')', tip:sp.txt, used:!!(u.cast && u.cast[sp.key]), coded:sp.impl, spell:true}));
  (u.items || []).forEach(it => { const info = EQ_INFO[it]; if(!info) return; info.abs.filter(x => x.kind === 'A' && !(typeof PIL_PASSIVE_EQ !== 'undefined' && PIL_PASSIVE_EQ.has(it))).forEach(x => { const key = 'man:eq:' + it + ':' + x.n; out.push({key, n:it + ' — ' + x.n, tip:x.desc, used:!!u.used[key], coded:/Break Vessel/i.test(x.n)}); }); });
  if(typeof pilSpecials === 'function') out.push(...pilSpecials(u));
  if(typeof exSpecials === 'function') out.push(...exSpecials(u));
  if(typeof breatheSpecials==='function')out.push(...breatheSpecials(u));
  actionAbilities(u.def).forEach(a => { if(a.code && SPECIALS[a.code]) return; if(typeof PIL_CODED !== 'undefined' && PIL_CODED.has(normName(a.n))) return; if(u.powers && u.powers.has(pn(a.n))) return; if(!/ACTION/.test(a.desc)) return; const key = 'man:' + a.n; out.push({key, n:a.n, tip:a.desc, used:!!u.used[key], coded:false}); });
  return out;
}
async function specialRoll(u, key, mod = 0){
  if(key === 'treat' && hasIt(u, /^Holy Water of Lalibela$/)) mod += 1;   // Healing Waters
  u.used[key] = true; note(u, SPECIALS[key].n); const res = await successRoll(u, {mod, risky:true, label:SPECIALS[key].n});
  return res !== 'fail';
}
async function applyGod(u, t){ gainBless(t); timedFx('blessing', t.x, t.y); fx(t.x, t.y, '+✨', '#ffd'); log(`${ulabel(t)} reçoit une bénédiction.`); }
async function applyTreat(u, t){
  if(t.down){ t.down = false; timedFx('heal', t.x, t.y); log(`${ulabel(t)} est relevé par ${ulabel(u)}.`); fx(t.x, t.y, 'Debout', '#8f8'); }
  else if(t.blood > 0){ t.blood--; timedFx('heal', t.x, t.y); log(`${ulabel(u)} soigne ${ulabel(t)} : -1 sang.`); fx(t.x, t.y, '-🩸', '#8f8'); if(typeof itemsOnRemoved === 'function') itemsOnRemoved(u.side); }
  else log('<small>Rien à soigner.</small>');
}
async function applyPuppet(u, t, px, py){
  if(t.noForce){ log(`<small>${t.name} ne peut pas être déplacé de force.</small>`); return; }
  const dist = Math.min(d6(), Math.hypot(px-t.x, py-t.y)); const a = Math.atan2(py-t.y, px-t.x);
  const st = getStatic(t.r),origin={x:t.x,y:t.y}; let x = t.x, y = t.y;
  timedFx('puppet', u.x, u.y, {uid:t.id}, Math.max(650, G.fast ? 250 : dist*90));
  for(let s = 0.25; s <= dist; s += 0.25){
    const nx = origin.x + Math.cos(a)*s, ny = origin.y + Math.sin(a)*s;
    if(st.blocked[cellIdx(nx, ny)] || alive().some(o => o !== t && Math.hypot(nx-o.x, ny-o.y) < t.r+o.r)) break; x = nx; y = ny; t.x=x; t.y=y; if(G.scn.id==='breathe'){await breatheMineStep(t,false,u);if(t.dead||t.down)return;} await sleep(G.fast ? 2 : 18);
  }
  log(`${ulabel(u)} manipule ${ulabel(t)} sur ${dist.toFixed(1)}''.`); t.x = x; t.y = y;
  if(typeof breatheMineStep==='function')await breatheMineStep(t,true,u);
}
async function applySacrament(u, t, k){ t.sac = {k, started:false}; timedFx('sacrament', t.x, t.y); log(`${ulabel(u)} bénit les munitions de ${ulabel(t)} (${{guided:'Guided Path +1D', wrath:'His Wrath : Blast 2 + Éclats', word:'His Word : +1 dé de blessure'}[k]}).`); fx(t.x, t.y, 'Sacrement', '#ffd'); }
// Action « manuelle » : le moteur lance le jet décrit (risqué ou non) ; l'effet est ensuite à appliquer par les joueurs
async function runManual(u, key){
  let n = key.slice(4), d = ACTION_DESC[n] || '';
  if(n.startsWith('eq:')){ const q = n.slice(3).split(':'); const info = EQ_INFO[q[0]]; const ab = info && info.abs.find(x => x.n === q.slice(1).join(':')); n = q.slice(1).join(':'); d = ab ? ab.desc : ''; if(/Break Vessel/i.test(n)){ u.used[key] = true; note(u, n); if(typeof gainSin === 'function') gainSin(u, 2, 'Break Vessel'); return; } } u.used[key] = true; note(u, n);
  log(`${ulabel(u)} : action <b>${n}</b> <small>${d}</small>`);
  const risky = /Risky Success/i.test(d), roll = risky || /Success Roll/i.test(d);
  if(!roll){ log('<small>Aucun jet : appliquez l\'effet décrit.</small>'); return; }
  const res = await successRoll(u, {risky, label:n, mod:/\+1 DICE/i.test(d) && /add \+1 DICE to the roll/i.test(d) ? 1 : /\+2 DICE/i.test(d) && /add \+2 DICE/i.test(d) ? 2 : 0});
  if(res !== 'fail') log(`<b class="success">${n} réussie</b> — appliquez l'effet décrit ci-dessus.`);
}
// Journal des activations
function note(u, txt){ const h = G.hist && G.hist[0]; if(h && G.act) h.notes.push(txt); }
async function runSpecial(u, key){ // actions sans cible
  if(key === 'aim'){ if(await specialRoll(u, key, 2)){ u.aim += 2; abilityFx('aim',u); log(`${ulabel(u)} vise : +2D à ses tirs.`); } }
  else if(key === 'hide'){ if(await specialRoll(u, key, 1)){ u.hidden = true; timedFx('conceal', u.x, u.y); log(`${ulabel(u)} se dissimule.`); fx(u.x, u.y, 'Caché', '#9cf'); } }
  else if(key === 'fortify'){ if(await specialRoll(u, key)){ u.fort = true; timedFx('fortify', u.x, u.y); log(`${ulabel(u)} se retranche (couvert).`); } }
}

// ================= ACTIVATION =================
async function runActivation(u){
  const set = [u];
  if(u.ft){ const p = alive(u.side).find(f => f !== u && f.ft === u.ft && !f.acted); if(p) set.push(p); }
  if(typeof pilFollowers === 'function') await pilFollowers(u, set);
  G.act = {unit:u, set, beganDown:new Set(set.filter(x=>x.down).map(x=>x.id)), done:false, hits:{}, resolve:null, cancelled:false};
  G.hist = G.hist || []; G.hist.unshift({turn:G.turn, side:u.side, uid:u.id, name:u.name, notes:[]}); if(G.hist.length > 40) G.hist.pop();
  set.forEach(x => { x.snap = {down:x.down, blood:x.blood, inf:x.inf || 0, sin:x.sin || 0}; x.used = {}; x.charged = false; x.retreatedFrom = []; x.trenchChargeTargets = []; x.fought = false; x.aim = 0; x.shotNonAssault = false; x.hevShot = false; x.standing = false; x.moveLeft = null; x.dashLeft = null; x.windBonus = 0; x.jawsTarget = null; x.frenzy = false; x.meleeSeq = undefined; x.shroudUsed = false;
    const rgv = Math.max(x.regen || 0, (x.jawed && touching(x).length) ? 3 : 0);   // Jawed Bascinet : Regenerate 3 au contact
    if(rgv && x.blood){ const rg = Math.min(x.blood, rgv); x.blood -= rg; log(`${ulabel(x)} régénère ${rg} marqueur(s) de sang.`); if(typeof pilRegen === 'function') pilRegen(x, rg); }
    if(x.sac) x.sac.started = true;
    if(x.down && typeof standBlocked === 'function' && standBlocked(x)) log(`<small>Standard of Mammon : ${x.name} ne peut pas se relever.</small>`);
    else if(x.down){ x.down = false; x.standing = true; log(`${ulabel(x)} se relève (mouvement divisé par 2).`); } });
  set.forEach(x => { x.chargeIds = chargeReachNow(x).map(t => t.id); });   // cibles de charge éligibles : figées au début de l'activation
  if(typeof breatheActivationStart==='function')for(const x of set)await breatheActivationStart(x);
  if(typeof courtActivationStart === 'function') for(const x of set) await courtActivationStart(x);
  if(typeof pilActivationStart === 'function') for(const x of set) await pilActivationStart(x);
  if(typeof exActivationStart === 'function') for(const x of set) await exActivationStart(x);
  G.cur = u; G.mode = null; G.reach = null; refresh();
  if(isAI(u.side) && typeof focusCamera === 'function') focusCamera(u);   // l'adversaire joue : la caméra le suit
  log(`<hr>▶ Activation de ${ulabel(u)}${set.length > 1 ? ' + ' + ulabel(set[1]) + ' (Fireteam)' : ''}`);
  if(typeof hatefulTarget === 'function'){ for(const x of set){ const ht = hatefulTarget(x); if(ht){ log(`${ulabel(x)} est <b>Hateful</b> : il doit charger ${ulabel(ht)}.`); await doCharge(x, ht); const e = touching(x); if(e.length && !x.used.fight && !x.shotNonAssault && !x.dead) await doFight(x, e[0]); } } }
  for(const x of set){ if(G.act.done) break; if(!x.dead && inDanger(x)){ x.used.danger = true; log(`${ulabel(x)} est activé dans un terrain dangereux…`); await dangerousTerrain(x); } }
  if(G.act.done) return completeActivation();
  if(isAI(u.side)){ await sleep(G.fast ? 0 : 1000); await aiRun(set); }   // une seconde de pause : la caméra se cale et on voit qui va jouer
  else await new Promise(res => { G.act.resolve = res; refresh(); });
  return completeActivation();
}
async function completeActivation(){
  const act=G.act;if(!act)return;
  const {unit:u,set}=act;
  if(act.cancelled){
    set.forEach(x => { x.down = x.snap.down; x.blood = x.snap.blood; x.inf = x.snap.inf; x.sin = x.snap.sin; x.standing = false; x.used = {}; if(x.sac) x.sac.started = false; });
    G.hist.shift(); log('<small>Sélection annulée.</small>');
    G.act = null; G.mode = null; G.reach = null; G.cur = null; G.losUnit = null; refresh(); return 'cancel';
  }
  if(typeof trainEndActivation === 'function') for(const x of set) await trainEndActivation(x);
  if(lootersActive())for(const x of set)await lootersEndActivation(x);
  if(typeof courtActivationEnd === 'function') for(const x of set) await courtActivationEnd(x);
  if(betrayalActive())btEndActivation(set);
  set.forEach(x => { x.acted = true; x.aim = 0; if(x.sac && x.sac.started) delete x.sac; });
  G.act = null; G.mode = null; G.reach = null; G.cur = null; G.losUnit = null; refresh();
  if(typeof recordReplayFrame==='function')recordReplayFrame(`Tour ${G.turn} · ${u.name}`);
}
const canCancel = () => !!(G && G.act && !G.act.done && !isAI(G.act.unit.side) && G.act.set.every(x => !Object.keys(x.used).length && !x.charged && !x.fought && !x.tripped));
function cancelActivation(){ if(!canCancel() || G.busy) return; G.act.cancelled = true; G.mode = null; G.reachCells = []; endAct(); }

function ready(s){ return alive(s).filter(u => !u.acted); }
function selectUnit(side){
  return new Promise(res => { G.waitSelect = {side, res}; G.hint = `${SETUP[side].name} : cliquez sur un modèle à activer`; refresh(); });
}
async function activationPhase(){
  if(multiActive()){
    const order=G.initiativeCards.map(x=>x.side);let cursor=G.looterCursor||0;
    while(SETUP.some((_,s)=>ready(s).length)){
      let side=-1;for(let tries=0;tries<order.length;tries++){
        if(cursor>=order.length){cursor=0;await lootersFlipCards(order.filter(s=>ready(s).length),false);}
        const candidate=order[cursor++];if(ready(candidate).length){side=candidate;break;}
      }
      if(side<0)break;
      G.looterActiveSide=side;lootersRenderCards();
      G.looterCursor=cursor-1;   // tant que la figurine n'est pas choisie, une reprise doit rendre la main à ce joueur
      let u;if(G.forced&&!G.forced.dead&&!G.forced.acted){side=G.forced.side;u=G.forced;log(`${ulabel(u)} doit être activé (Hold Your Fire!).`);}else if(isAI(side))u=aiChoose(side);else u=await selectUnit(side);
      G.looterActiveSide=side;G.looterCursor=cursor;lootersRenderCards();
      G.forced=null;G.waitSelect=null;const result=await runActivation(u);G.looterActiveSide=null;
      if(result==='cancel'){cursor--;lootersRenderCards();continue;}
      await lootersFlipCards([side],true);
      G.looterCursor=cursor;const remaining=SETUP.filter((_,s)=>G.units.some(x=>x.side===s&&!x.dead&&!x.escaped)).length;if(remaining<=1)return;
    }
    G.cardDiscard.push(...G.initiativeCards.map(x=>x.card));G.initiativeCards=[];G.looterCursor=0;return;
  }
  let cur = G.nextSide === undefined ? G.init : G.nextSide;
  while(ready(0).length || ready(1).length){
    if(!ready(cur).length) cur = 1 - cur;
    let u;
    if(G.forced && !G.forced.dead && !G.forced.acted){ cur = G.forced.side; u = G.forced; log(`${ulabel(u)} doit être activé (Hold Your Fire!).`); }
    else if(isAI(cur)) u = aiChoose(cur);
    else u = await selectUnit(cur);
    G.forced = null; G.waitSelect = null;
    G.nextSide=cur;
    const res = await runActivation(u);
    if(res === 'cancel') continue;
    if(sideDead(0) || sideDead(1)) return;
    if(ready(1-cur).length) cur = 1 - cur;
    G.nextSide=cur;
  }
}
const sideDead = s => alive(s).length === 0 && !(G.scn.id!=='breathe' && typeof supplyAlive === 'function' && supplyAlive(s));

async function initiativePhase(){
  if(multiActive()){lootersDrawOrder();await lootersFlipCards(G.initiativeCards.map(x=>x.side),false);return;}
  const standing = s => alive(s).filter(u => !u.down).length;   // v1.1 : on ne compte ni les modèles à terre ni les hors de combat
  const a = standing(0), b = standing(1); let first;
  if(a !== b) first = a < b ? 0 : 1;
  else { const ra = d6(), rb = d6(); log(`Égalité : D6 ${ra} vs ${rb}`); first = ra === rb ? Math.floor(Math.random()*2) : ra > rb ? 0 : 1; }
  log(`<b>Initiative : ${SETUP[first].name}</b> (moins de modèles debout : ${a} contre ${b})`);
  if(typeof isCourt === 'function' && isCourt(first) && courtVar(first) === 'silkbedofsloth' && !isAI(first)){ const give = await askFor(first,'Morphean Mind', [{label:'Garder l\'initiative', value:0}, {label:'Donner l\'initiative à l\'adversaire', value:1}], 'Règle de la Silk Bed of Sloth.'); if(give) first = 1 - first; }
  if(isAI(first)) G.init = first;
  else G.init = (await askFor(first,`${SETUP[first].name} a l'initiative`, [{label:'Activer en premier', value:first}, {label:'Activer en second', value:1-first}], 'Choisissez qui active le premier modèle.')) ;
}
function moraleTestBanner(side, summary, net, resolveEffect, forced){
  if(typeof onlineActive==='function'&&onlineActive())return onlineMorale(side,summary,net,resolveEffect,forced);
  const banner=$('#moraleBanner');
  if(!banner){const roll=roll2(net),success=forced?forced==='success':roll.total>=7;return Promise.resolve({success,effect:resolveEffect(success),roll});}
  return new Promise(resolve=>{
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    banner.innerHTML=`<div class="morale-card"><div class="morale-kicker">TEST DE MORAL</div><h1>${esc(SETUP[side].name)}</h1><p>${esc(summary)}</p><button id="moraleRoll" class="morale-roll">Lancer le test</button></div>`;
    banner.classList.remove('hidden');
    if(typeof layoutActiveBanners==='function')layoutActiveBanners();
    $('#moraleRoll').onclick=async event=>{
      event.currentTarget.disabled=true;
      const roll=roll2(net),success=forced?forced==='success':roll.total>=7,wasAlreadyShaken=!!G.players[side]?.shaken&&G.turn>G.players[side].since,effect=resolveEffect(success);
      const result=success?'Réussite — la bande tient bon.':effect.includes('fuit')?'Échec — la bande fuit.':'Échec — la bande est ébranlée.';
      G.moraleDone=G.moraleDone||{};G.moraleDone[side]=true;if(wasAlreadyShaken&&!success)G.pendingFlee=side;
      showDice(`Test de moral — ${SETUP[side].name}`,roll,result,success?'success':'fail',{notes:[summary, `Moral : ${modStr(net)}`, ...(forced ? ['Résultat imposé par le scénario'] : [])],net,threshold:7,effect});
      log(`Test de moral — ${SETUP[side].name} : ${diceHTML(roll)} = ${roll.total} (7 requis) → <b class="${success?'success':'fail'}">${result}</b> <small>${effect}</small>`);
      banner.innerHTML=`<div class="morale-card"><div class="morale-kicker">RÉSULTAT DU TEST</div><h1 class="${success?'success':'fail'}">${success?'Réussite':'Échec'}</h1><div class="morale-dice">${diceHTML(roll)} <b>${roll.total}</b> <small>/ 7</small></div><p>${esc(effect)}</p></div>`;
      refresh();if(typeof layoutActiveBanners==='function')layoutActiveBanners();await sleep(2600);banner.classList.add('hidden');banner.replaceChildren();if(typeof layoutActiveBanners==='function')layoutActiveBanners();resolve({success,effect});
    };
  });
}

async function moralePhase(){
  let firstFlee=-1;
  if(G.pendingFlee!==null&&G.pendingFlee!==undefined){
    const side=G.pendingFlee;if(!multiActive())return side;
    G.units.filter(u=>u.side===side&&!u.dead).forEach(u=>{u.dead=true;u.reserve=false;});G.pendingFlee=null;firstFlee=side;if(betrayalActive())btFled(side);
  }
  for(let s = 0; s < SETUP.length; s++){
    if(G.moraleDone&&G.moraleDone[s])continue;
    if(typeof moraleSkipped === 'function' && moraleSkipped(s)){G.moraleDone=G.moraleDone||{};G.moraleDone[s]=true;continue;}
    const P = G.players[s], total = G.units.filter(u => u.side === s && !u.freed && !u.noMorale && (!u.escaped || G.scn.id === 'train')).length,   // Armoured Train v1.1 : un modèle échappé compte toujours dans la bande
      bad = G.units.filter(u => u.side === s && !u.freed && !u.noMorale && !u.escaped && (u.dead || u.down)).length;
    const needs = bad >= Math.ceil(total/2);
    let roll = false;
    if(P.shaken && G.turn > P.since) roll = true; else if(!P.shaken && needs) roll = true;
    if(!roll){G.moraleDone=G.moraleDone||{};G.moraleDone[s]=true;continue;}
    const leader = alive(s).some(u => (u.kw.has('leader') || u.flagLeader) && !u.down);   // LEADER du profil ou d'un objet (Troop Flag, bannières)
    const wb = (typeof pilMoraleBonus === 'function' ? pilMoraleBonus(s) : 0) + (/kingdomofalba/.test(SETUP[s].fid) ? 1 : 0) + (typeof ironMoraleBonus === 'function' ? ironMoraleBonus(s) : 0) + (typeof itemsMoraleBonus === 'function' ? itemsMoraleBonus(s) : 0) + (SETUP.some((S, o) => o !== s && (SETUP.length < 3 || alive(o).length) && !jointAllies(s, o) && /cultoftheblackgrail/.test(S.fid)) && !/court|cultoftheblackgrail/.test(SETUP[s].fid) ? -1 : 0);
    const wasShaken=P.shaken,net=(leader?1:0)+wb;
    const summary=`${bad}/${total} modèles à terre ou hors de combat. Seuil : 7+. ${leader?'+1 dé (Chef). ':''}${wb?`${wb>0?'+':''}${wb} dé(s) (Whip of God / Terreur du Grail).`:''}`;
    let flee=false;
    const moraleOutcome=success=>{
      if(success){
        const vpBefore=G.vp[s];
        award('hold',s,'Hold Your Ground');
        const deedText=G.vp[s]>vpBefore?' +1 VP : Haut Fait Hold Your Ground accompli.':'';
        if(wasShaken){P.shaken=false;log(`${SETUP[s].name} n'est plus Ébranlée.`);return `La bande n’est plus Ébranlée.${deedText}`;}
        return `La bande tient bon.${deedText}`;
      }
      if(wasShaken){flee=true;log(`<b class="fail">${SETUP[s].name} s'enfuit !</b>`);return 'Déjà Ébranlée : la bande fuit et perd la partie.';}
      P.shaken=true;P.since=G.turn;log(`${SETUP[s].name} est Ébranlée : nouveau test de moral au prochain tour.`);return 'La bande est Ébranlée : elle refera un test de moral au prochain tour.';
    };
    // Great Banner of New Antioch (Rally to the Flag) : si le porteur est sur la table (même À terre), le test peut être une réussite ou une fuite au choix
    const rally=alive(s).some(u=>u.greatBanner)?(isAI(s)?'ok':await askFor(s,'Rally to the Flag',[{label:'Réussite automatique',value:'ok'},{label:'Lancer le test',value:'roll'},{label:'Fuir',value:'flee'}],'Le Great Banner est sur la table : vous pouvez décider du résultat du test de moral.')):'roll';
    if(rally==='ok'){log(`<b>Rally to the Flag :</b> ${SETUP[s].name} réussit son test de moral.`);moraleOutcome(true);}
    else if(rally==='flee'){flee=true;log(`<b class="fail">${SETUP[s].name} choisit de fuir (Rally to the Flag).</b>`);}
    else if(betrayalActive()){
      if(await btFlee(s))moraleOutcome(false);   // Flee! : test raté sans lancer les dés
      else for(const before={shaken:P.shaken,since:P.since};;){
        const r=await moraleTestBanner(s,summary,net,moraleOutcome);
        if(r.success||!await btHoldOn(s))break;   // Hold On! : on efface l'échec et on relance
        Object.assign(P,before);flee=false;G.pendingFlee=null;
      }
    }
    else await moraleTestBanner(s,summary,net,moraleOutcome);
    G.moraleDone=G.moraleDone||{};G.moraleDone[s]=true;
    // Sounding the Retreat (v1.1) : après un test raté, le joueur peut fuir tout de suite (et perdre) au lieu de devenir Ébranlé
    if(!flee&&P.shaken&&P.since===G.turn&&!wasShaken&&!isAI(s)&&await askFor(s,'Sonner la retraite ?',[{label:'Rester Ébranlée',value:0},{label:'Sonner la retraite (fuir et perdre)',value:1}],'Test de moral raté. Sounding the Retreat : la bande peut fuir immédiatement au lieu de devenir Ébranlée.')){flee=true;log(`<b class="fail">${SETUP[s].name} sonne la retraite et quitte le champ de bataille.</b>`);}
    if(flee){if(multiActive()){G.units.filter(u=>u.side===s&&!u.dead).forEach(u=>{u.dead=true;u.reserve=false;});G.pendingFlee=null;if(betrayalActive())btFled(s);if(firstFlee<0)firstFlee=s;continue;}return s;}
  }
  return firstFlee;
}
async function endGame(loser, reason){
  if(typeof clearGameSave==='function')clearGameSave();
  if(typeof SFX !== 'undefined'){ SFX.ambient(false); SFX.end(); }   // petit son de fin de partie
  trenchFinalizeDeeds();
  if(typeof breatheFinalize==='function')breatheFinalize();
  G.phase = 'over'; let msg;
  if(G.scn.id === 'supply' && (G.caches || []).filter(c => c.alive).length >= 3) completeSupplyDeed('save', G.defender);   // Save the Supplies
  if(betrayalActive())btFinalScore();
  if(multiActive()&&loser>=0)msg=`${SETUP[loser].name} remporte ${SCENARIOS[G.scn.id].name} ! (${reason})`;
  else if(loser >= 0) msg = `${SETUP[1-loser].name} remporte la partie ! (${reason})`;
  else if(multiActive()){if(lootersActive())G.vp=lootersScore(true);const inPlay=s=>!(betrayalActive()&&G.betrayal.fled[s]),hi=Math.max(...G.vp.filter((v,s)=>inPlay(s))),winners=G.vp.flatMap((v,s)=>v===hi&&inPlay(s)?[s]:[]);msg=winners.length>1?`Égalité aux points : ${winners.map(s=>SETUP[s].name).join(', ')} (${hi} VP)`:winners.length?`${SETUP[winners[0]].name} gagne ${SCENARIOS[G.scn.id].name} avec ${hi} VP.`:'Aucune bande ne survit — égalité.';}
  else { if(G.scn.id === 'skirmish') G.vp = [casualtyValue(0), casualtyValue(1)]; if(G.scn.id === 'supply') G.vp = supplyVP(); if(G.scn.id === 'train') G.vp = trainVP(); const a = G.vp[0], b = G.vp[1]; msg = a === b ? `Égalité aux points de victoire (${a} – ${b})` : `${SETUP[a > b ? 0 : 1].name} gagne aux points ${G.scn.id !== 'skirmish' ? 'de victoire' : '(ducats ennemis hors de combat)'} : ${a} – ${b}`; }
  log(`<h3>${msg}</h3>`); refresh();
  const choices=[{label:'↻ Recommencer (mêmes bandes)',value:'again'},{label:'Retour à la composition',value:'back'}];
  if(!(typeof onlineActive==='function'&&onlineActive())&&G.replayFrames&&G.replayFrames.length>1)choices.unshift({label:'▶ Voir le replay',value:'replay'});
  let again;
  do{again=await askFor(0,'Fin de la partie',choices,msg+`<br><small>Scénario ${SCENARIOS[G.scn.id].name} — VP : ${SETUP.map((S,s)=>`${S.name} ${G.vp[s]}`).join(' · ')}.</small>`);if(again==='replay')await playGameReplay();}while(again==='replay');
  if(again === 'again'){ G.phase = 'restart'; G.hist = []; await startGame(); return; }
  if(typeof clearGameSave==='function')clearGameSave();location.reload();
}
async function playGame(){
  await deployment();
  return startPostDeployment();
}
async function startPostDeployment(){
  if(typeof ironDeployBatteries === 'function') ironDeployBatteries();
  G.phase = 'play';G.deploymentSaveReady=false;
  G.units.filter(u => u.blessedStart && !u.blessedDone && !u.dead).forEach(u => { u.blessedDone = true; const n = gainBless(u, u.blessedStart); if(n) log(`<small>Blessed : ${u.name} reçoit ${n} bénédiction(s) au déploiement.</small>`); });   // BLESSED (X), Holy Relic
  if(typeof courtGameStart === 'function') await courtGameStart();
  if(typeof pilGameStart === 'function') await pilGameStart();
  if(typeof exGameStart === 'function') await exGameStart();
  if(typeof itemsPostDeploy === 'function') await itemsPostDeploy();
  if(typeof beginReplayRecording==='function')beginReplayRecording();
  return runGameTurns(1, 'start');
}
async function runGameTurns(firstTurn, resumeStage='start'){
  for(let turn=firstTurn;turn<=G.maxTurns;turn++){
    G.turn=turn;
    let stage=turn===firstTurn?resumeStage:'start';
    if(stage==='start'){
      G.resumeStage='turnStart';G.moraleDone={};G.pendingFlee=null;G.endCheckRoll=null;log(`<h3>— Tour ${G.turn} —</h3>`);
      alive().forEach(u=>u.acted=false);refresh();await turnBanner();
      if(['supply','breathe'].includes(G.scn.id))await supplyReinforce();
      if(typeof pilTurnStart==='function')await pilTurnStart();
      if(typeof hungerTurnStart==='function')await hungerTurnStart();
      if(typeof ironTurnStart==='function')await ironTurnStart();
      await initiativePhase();if(lootersActive()&&G.turn>1)await lootersReinforce();
      stage=betrayalActive()?'alliance':'activation';
    }
    if(stage==='alliance'){G.resumeStage='alliance';await btAlliancePhase();stage='activation';}
    if(stage==='activation'){
      G.resumeStage='activation';await activationPhase();
      stage='end';G.resumeStage='end';if(typeof scheduleGameSave==='function')scheduleGameSave();
    }
    if(!['score','finishCheck'].includes(stage)){
      if(multiActive()){
        const survivors=SETUP.map((_,s)=>s).filter(s=>G.units.some(u=>u.side===s&&!u.dead&&!u.escaped));
        if(survivors.length<=1)return endGame(survivors.length?survivors[0]:-1,'toutes les autres bandes ont fui');
      }else for(const s of [0,1])if(sideDead(s))return endGame(s,'plus aucun modèle sur le champ de bataille');
      const flee=await moralePhase();if(flee>=0&&!multiActive())return endGame(flee,'la bande a fui');
      stage='score';G.resumeStage='score';if(typeof scheduleGameSave==='function')scheduleGameSave();
    }
    if(multiActive()){
      const survivors=SETUP.map((_,s)=>s).filter(s=>G.units.some(u=>u.side===s&&!u.dead&&!u.escaped));
      if(survivors.length<=1)return endGame(survivors.length?survivors[0]:-1,'les bandes adverses ont fui');
    }
    if((G.scn.id==='trench'||G.scn.id==='breathe')&&G.turn===5){   // v1.1 : Trench Warfare et Don't Breathe, jet à la fin du tour 5, sinon fin au tour 6
      if(stage!=='finishCheck')scoreTurn();
      G.resumeStage='finishCheck';if(typeof scheduleGameSave==='function')scheduleGameSave();
      if(!Number.isFinite(G.endCheckRoll)){G.endCheckRoll=d6();log(`Fin du tour ${G.turn} : l'attaquant (${SETUP[G.attacker].name}) lance un D6 = <b>${G.endCheckRoll}</b> → ${G.endCheckRoll<=2?'la partie se termine':'la partie continue jusqu’au tour '+G.maxTurns}`);refresh();}
      if(G.endCheckRoll<=2){G.resumeStage='over';break;}
      G.endCheckRoll=null;
    }else if(stage!=='finishCheck'){if(betrayalActive())await btEndTurn();scoreTurn();}
    if(typeof recordReplayFrame==='function')recordReplayFrame(`Fin du tour ${G.turn}`);
    G.resumeStage='nextTurn';refresh();
  }
  G.resumeStage='over';return endGame(-1);
}
async function resumePlayAfterReload(){
  if(!G||G.phase!=='play')return;
  G.busy=false;G.waitSelect=null;
  if(G.act&&!isAI(G.act.unit.side)){
    const side=G.act.unit.side;
    if(multiActive()){
      const order=(G.initiativeCards||[]).map(x=>x.side),cursor=G.looterCursor||0;
      G.looterCursor=cursor;
      if(!G.act.done)await new Promise(resolve=>{G.act.resolve=resolve;});
      await completeActivation();
      await lootersFlipCards([side],true);
      G.looterCursor=cursor;
    }else{
      const next=ready(1-side).length?1-side:side;G.nextSide=next;
      if(!G.act.done)await new Promise(resolve=>{G.act.resolve=resolve;});
      await completeActivation();
    }
  }
  if(G.phase==='play'){
    if(G.resumeStage==='nextTurn')await runGameTurns((G.turn||0)+1,'start');
    else if(betrayalActive()&&G.resumeStage==='turnStart')await runGameTurns(G.turn||1,'start');   // rechargement avant le tirage d'initiative
    else await runGameTurns(G.turn||1,['alliance','end','score','finishCheck'].includes(G.resumeStage)?G.resumeStage:'activation');
  }
}
async function resumeDeploymentAfterReload(){
  if(!G||G.phase!=='deploy'||!G.deploymentSaveReady)return;
  G.busy=false;G.waitSelect=null;G.deploy=null;
  await deployment();await startPostDeployment();
}

// ================= DÉPLOIEMENT =================
const zoneOf = s => { if(multiActive())return lootersZone(s);const z = G.zones[s]; if(G.scn.id==='breathe'){const d=s===G.defender?BREATHE_DEF_DEPTH:BREATHE_ATT_DEPTH;return z==='t'?{x0:0,x1:BW,y0:0,y1:d}:{x0:0,x1:BW,y0:BH-d,y1:BH};} /* v1.1 : défenseur 18″, mines 20″, attaquant 10″ */ return z === 'l' ? {x0:0, x1:6, y0:0, y1:BH} : z === 'r' ? {x0:BW-6, x1:BW, y0:0, y1:BH} : z === 'b' ? {x0:0, x1:BW, y0:BH-6, y1:BH} : {x0:0, x1:BW, y0:0, y1:6}; };
function deploymentTerrainClear(u,x,y){
  const pieces=[...(G.terrainPieces || []),...G.terrain.filter(t=>t.pieceId===undefined)];
  return pieces.every(t=>{
    if(t.k==='trench' || t.kind==='trench' || G.scn.id==='breathe' && t.kind==='bunker')return true;
    if(t.k==='crater' || t.kind==='difficult' && t.variant==='crater')return Math.hypot(x-t.x-t.w/2,y-t.y-t.h/2)>=Math.min(t.w,t.h)/2+u.r+.05;
    return rectDist(x,y,t)>=u.r+.05;
  });
}
function validPlace(u, x, y){
  if(G.secretPaths) return validSecret(u, x, y);
  if(!deploymentTerrainClear(u,x,y))return false;
  if(G.reinforce) return validReinf(u, x, y);
  if(x < u.r || x > BW-u.r || y < u.r || y > BH-u.r) return false;
  if(getStatic(u.r).blocked[cellIdx(x, y)]) return false;
  if(G.units.some(o => o !== u && o.placed && Math.hypot(x-o.x, y-o.y) < u.r+o.r+0.1)) return false;
  if(G.scn.id==='trench' && u.side===G.attacker){const z=zoneOf(u.side);if(Math.hypot(Math.max(z.x0-x+u.r,0,x+u.r-z.x1),Math.max(z.y0-y+u.r,0,y+u.r-z.y1))>12)return false;}
  const zNormal=zoneOf(u.side), normal=x-u.r>=zNormal.x0 && x+u.r<=zNormal.x1 && y-u.r>=zNormal.y0 && y+u.r<=zNormal.y1;
  if(u.infNormal && u.kw.has('infiltrator')) return normal || !betrayalActive() && Math.hypot(Math.max(zNormal.x0-x+u.r,0,x+u.r-zNormal.x1),Math.max(zNormal.y0-y+u.r,0,y+u.r-zNormal.y1)) <= 6;   // « Infiltrators must deploy normally » : zone ou jusqu'à 6″ en dehors
  if(G.scn.id==='breathe' && !normal && (u.kw.has('infiltrator') || u.flanking) && u.side===G.attacker && G.bunkers.some(b=>!b.destroyed && Math.hypot(x-b.x,y-b.y)-u.r<8))return false;
  if(u.kw.has('infiltrator') && !normal){
    const ghost = {x, y, r:u.r};
    const en = G.units.filter(o => o.side !== u.side && o.placed);
    { const z0 = zoneOf(u.side), inOwn = !(y < z0.y0 || y > z0.y1 || x < z0.x0 || x > z0.x1); if(!inOwn && en.some(e => e.binoc && !e.dead && Math.hypot(x-e.x, y-e.y)-u.r-e.r <= 16)) return false; }   // Binoculars : Survey the Land
    if(en.some(e => Math.hypot(x-e.x, y-e.y)-u.r-e.r < 8 || (!u.hallucinogen && hasLOS(e, ghost)))) return false;   // Hallucinogen Disguise : seule la distance de 8'' compte
    if(!u.hallucinogen && G.scn.id === 'trench' && u.side === G.attacker){ const z = zoneOf(u.side); if(y < z.y0 - 12 || y > z.y1 + 12) return false; }
  } else { const z = zoneOf(u.side); const inZone = normal;
    if(!inZone && !(u.flanking && flankEdgeOK(u, x, y))) return false; }   // Vanguard : zone normale ou contact d'un bord à plus de 8'' des ennemis
  return true;
}
function flankEdgeOK(u, x, y){
  if(!(x - u.r <= 0.6 || BW - x - u.r <= 0.6 || y - u.r <= 0.6 || BH - y - u.r <= 0.6)) return false;
  return !G.units.some(o => o.side !== u.side && o.placed && !o.dead && Math.hypot(x - o.x, y - o.y) - u.r - o.r <= 8);
}
function autoPlace(u){
  if(betrayalActive() && !G.secretPaths) return lootersAutoPlace(u);
  if(typeof aiScenarioActive === 'function' && aiScenarioActive() && !G.reinforce){ const placed=aiScenarioPlacement(u); if(placed)return true; }
  if(G.reinforce) return autoReinforce(u);
  if(u.flanking && Math.random() < .5){ for(let i = 0; i < 300; i++){ const e = Math.floor(Math.random()*4), a = Math.random(); const x = e === 0 ? u.r + .3 : e === 1 ? BW - u.r - .3 : a*(BW - 2*u.r) + u.r, y = e === 2 ? u.r + .3 : e === 3 ? BH - u.r - .3 : a*(BH - 2*u.r) + u.r; if(validPlace(u, x, y)){ u.x = x; u.y = y; u.placed = true; return true; } } }
  const z = zoneOf(u.side);
  for(let i = 0; i < 600; i++){
    const x = u.kw.has('infiltrator') ? rnd(1, BW-1) : rnd(Math.max(1, z.x0), Math.min(BW-1, z.x1)), y = u.kw.has('infiltrator') ? rnd(8, BH-8) : rnd(Math.max(1, z.y0), Math.min(BH-1, z.y1));
    if(validPlace(u, x, y)){ u.x = x; u.y = y; u.placed = true; return true; }
  }
  if(u.kw.has('infiltrator')){ u.kw.delete('infiltrator'); return autoPlace(u); }
  return false;
}
async function deployment(){
  if(!G.preDeployDone){
    if(typeof ironPreDeploy === 'function') await ironPreDeploy();
    if(typeof itemsPreDeploy === 'function') await itemsPreDeploy();
    if(G.scn.id === 'supply'){ await supplySetup(); supplyLimits(); }
    if(G.scn.id==='breathe')supplyLimits();
    G.preDeployDone=true;
  }
  if(lootersActive()){
    if(!G.looterSetupDone){await lootersSetupDeployment();G.looterSetupDone=true;}
    G.deploymentSaveReady=true;await lootersDeployment();return;
  }
  if(betrayalActive()){G.deploymentSaveReady=true;await btDeployment();return;}
  G.deploymentSaveReady=true;
  // Déploiement alterné modèle par modèle, l'attaquant en premier (Infiltrateurs ensuite)
  const dphase = u => u.kw.has('infiltrator') ? 2 : u.flanking ? 1 : 0;   // 0 : normaux, 1 : Flanking (Vanguard), 2 : Infiltrators
  const firstPhase=G.deploymentResume?G.deployPhase||0:0;G.deploymentResume=true;
  for(let ph=firstPhase;ph<3;ph++){
    const inf = ph === 2;
    const q = [[], []]; G.units.forEach(u => { if(!u.reserve && !u.placed && dphase(u) === ph) q[u.side].push(u); });
    let cur = ph===firstPhase&&G.deployNextSide!==undefined?G.deployNextSide:G.attacker;
    while(q[0].length || q[1].length){
      if(!q[cur].length){ cur = 1 - cur; continue; }
      const u = q[cur].shift();
      G.deployPhase=ph;G.deployNextSide=cur;
      if(isAI(cur)) autoPlace(u);
      else { G.deploy = {side:cur, queue:[u], rest:q[cur]}; G.hint = `Déploiement — ${SETUP[cur].name}${inf ? ' (Infiltrateurs)' : ''}`; refresh(); await new Promise(res => { G.deploy.done = res; }); G.deploy = null; }
      refresh(); if(q[1-cur].length) cur = 1 - cur;
      G.deployNextSide=cur;
    }
  }
  G.deploymentResume=false;
  refresh();
}
function deployClick(x, y){
  if(G.markerPlace?.looter){const p={x,y};if(!validLooterCrate(x,y,G.markerPlace.side,G.markerPlace.n)){G.hint='Emplacement invalide : la caisse doit être à 12″ du centre, à plus de 1″ des autres et hors terrain infranchissable.';refresh();return;}G.markerPlace.done(p);return;}
  if(G.markerPlace){ supplyClick(x, y); return; }
  const D = G.deploy; if(!D || !D.queue.length) return;
  const u = D.queue[0];
  if(G.reinforce&&!lootersActive()){const p=reinforcementEdgePoint(u,x,y);x=p.x;y=p.y;}
  if(multiActive()&&!G.secretPaths&&!validLooterPlace(u,x,y,G.reinforce)){G.hint='Position invalide : le modèle doit être entièrement dans sa zone de déploiement.';refresh();return;}
  if((!multiActive()||G.secretPaths)&&!validPlace(u, x, y)){ G.hint = "Position invalide (le socle doit rester hors des décors et dans sa zone de déploiement ; règle d'Infiltrateur : hors vue, à plus de 8 pouces des ennemis et, pour l'attaquant, à 12 pouces max de sa zone)"; refresh(); return; }
  if(G.reinforce)u.reserve=false;
  u.x = x; u.y = y; u.placed = true; G.losUnit = null; D.queue.shift(); refresh(); D.done();
}
function deployAuto(){ const D = G.deploy; if(!D) return; D.queue.forEach(autoPlace); D.rest.splice(0).forEach(autoPlace); D.queue = []; refresh(); D.done(); }

// ================= IA =================
function pHit(net){ return {'-3':.17, '-2':.28, '-1':.41, '0':.58, '1':.72, '2':.82, '3':.89}[clamp(net, -3, 3)]; }
function shotScore(u, wid, t){
  const w = WEAPONS[wid]; const {v} = attackMods(u, t, w, false);
  let net = u.rD + v + (w.dice || 0)*0; if(u.down) net--;
  const p = pHit(net) * (w.kw.includes('flamethrower') ? 1.5 : 1);
  let am = (w.kw.includes('ignoreArmour')) ? 0 : Math.max(-3, armTotal(t));
  const leth = clamp(0.45 + 0.12*am + 0.1*((w.injD||0) + (w.ammo ? 2 : 0)) + 0.12*(w.injM||0), 0.1, 0.9);
  let val = t.cost * (t.kw.has('leader') ? 1.3 : 1) * (1 + 0.1*t.blood), mult = w.auto || 1;
  if(w.blast){ mult = 0; const g = {x:t.x, y:t.y, r:0}; alive().forEach(o => { if(Math.hypot(o.x-t.x, o.y-t.y)-o.r <= w.blast && hasLOS(g, o)) mult += o.side === u.side ? -1.5 : 1; }); }
  let s = p * leth * val * mult * (w.t === 'g' ? 1.25 : 1);
  if(friends(u).some(f => f.side === u.side && edge(f, t) <= 1.0)) s *= 0.4;
  if(s>0 && typeof aiScenarioTargetBonus === 'function')s+=aiScenarioTargetBonus(u,t)*p*leth;
  return s;
}
function bestShot(u){
  if(touching(u).length || (u.used.shoot && u.used.throw)) return null; let best = null;
  for(const wid of allWeapons(u)){
    if(rangedState(u, wid)) continue; const w = WEAPONS[wid];
    for(const t of validShootTargets(u, wid)){ const s = shotScore(u, wid, t); if(!best || s > best.s) best = {s, wid, t}; }
  }
  return best && best.s > 8 ? best : null;
}
async function aiShoot(u){
  const b = bestShot(u); if(!b) return false;
  await doShoot(u, b.wid, b.t); return true;
}
function aiChoose(side){
  if(typeof aiScenarioActive === 'function' && aiScenarioActive())return aiScenarioChoose(side);
  const r = ready(side); const eng = r.filter(u => touching(u).length);
  const sh = r.filter(u => bestShot(u)); const pool = eng.length ? eng : sh.length && Math.random() < .6 ? sh : r;
  return pick(pool);
}
const wantsMelee = u => (!u.ranged.length && !u.gren.length) || (u.mD >= u.rD && u.mD >= 1) || u.mD > u.rD;
async function aiMove(u, dash){
  if(typeof aiScenarioActive === 'function' && aiScenarioActive())return aiScenarioMove(u,dash);
  const mv = unitMove(u), R = reachOf(u, mv, 'move');
  const en = foes(u); if(!en.length && !betrayalActive()) return;
  const melee = wantsMelee(u); const maxR = Math.max(0, ...u.ranged.map(w => WEAPONS[w].range));
  let bestK = -1, bs = -Infinity;
  // Claim No Man's Land : viser l'objectif le plus proche non contrôlé
  const tobj = (betrayalActive() && btGoal(u)) || (typeof lootersGoal==='function' && lootersGoal(u)) || (typeof breatheGoal==='function' && G.scn.id==='breathe' && breatheGoal(u)) || (typeof supplyGoal === 'function' && supplyGoal(u)) || (typeof trainGoal === 'function' && u.id % 2 === 0 && trainGoal(u)) || (G.objectives || []).filter(o => claimControl(o) !== u.side).sort((p, q) => Math.hypot(p.cx - u.x, p.cy - u.y) - Math.hypot(q.cx - u.x, q.cy - u.y))[0];
  for(let k = 0; k < GN*GN; k++){ if((k%GN)%2 || ((k/GN)|0)%2) continue;
    if(!(R.dist[k] <= mv) || !cellOK(u, R, k, mv, 'move')) continue;
    const [cx, cy] = cellXY(k); const g = {x:cx, y:cy, r:u.r};
    let dmin = Infinity, shot = false, seen = 0; for(const e of en){ const d = Math.hypot(cx-e.x, cy-e.y)-u.r-e.r; if(d < dmin) dmin = d;
      if(maxR && !melee && d <= maxR*0.75 && (k % 3 === 0 || true) && hasLOS(g, e)) shot = true; }
    if(!en.length) dmin = 0;   // plus aucun ennemi à viser (alliance) : seul l'objectif compte
    let s = 0;
    if(melee){ s = -dmin; }
    else { s = (shot ? 30 : 0) - Math.abs(dmin - maxR*0.4)*0.4; if(!shot) s -= dmin*0.8; }
    if(G.terrain.some(t => t.cover && (t.k === 'trench' ? inRect(cx, cy, t) : rectDist(cx, cy, t) <= u.r+0.3))) s += 4;
    if(tobj) s += (inRect(cx, cy, tobj) ? 10 : 0) - Math.hypot(cx - tobj.cx, cy - tobj.cy)*0.6;
    s += Math.random()*0.5;
    if(s > bs){ bs = s; bestK = k; }
  }
  if(bestK >= 0 && R.dist[bestK] > 0.3){ log(`${ulabel(u)} se déplace.`); await doMoveTo(u, bestK, R, dash ? 'dash' : 'move'); }
}
function aiChargeTarget(u){
  let best = null;
  for(const t of chargeCandidates(u)){
    if(typeof aiScenarioChargeAllowed === 'function' && !aiScenarioChargeAllowed(u,t))continue;
    const R = reachOf(u, unitMove(u)+3.5, 'charge', t); let d = Infinity;
    for(let k = 0; k < GN*GN; k++){ if(!(R.dist[k] < d)) continue; const [cx, cy] = cellXY(k); const e = Math.hypot(cx-t.x, cy-t.y)-u.r-t.r; if(e <= 1.0 && e > 0.02) d = R.dist[k]; }
    if(d <= unitMove(u)+2){ const s = -d + (t.down ? 4 : 0) - armTotal(t)*-1.5 + t.cost/30 + (typeof aiScenarioTargetBonus === 'function' ? aiScenarioTargetBonus(u,t)/10 : 0); if(!best || s > best.s) best = {t, s}; }
  }
  return best && best.t;
}
async function aiUnit(u){
  if(lootersActive()&&await lootersAIAction(u))return;
  if(typeof aiBreathe==='function')await aiBreathe(u);if(u.dead || u.down || G.act?.done)return;
  const en = foes(u); if(!en.length && !betrayalActive() || u.dead) return;
  if(typeof aiTrain === 'function'){ const tr = await aiTrain(u); if(tr === 'done' || G.act.done || u.dead) return; }
  if(typeof aiSupply === 'function' && await aiSupply(u)){ if(G.act.done || u.dead) return; }
  if(typeof aiCourt === 'function'){ await aiCourt(u); if(G.act.done || u.dead) return; }
  if(typeof aiPil === 'function'){ await aiPil(u); if(G.act.done || u.dead) return; }
  if(typeof aiEx === 'function'){ await aiEx(u); if(G.act.done || u.dead) return; }
  // actions spéciales utiles
  if(u.abil.has('aim') && u.ranged.length && !touching(u).length && !u.used.aim && bestShot(u)){ await runSpecial(u, 'aim'); if(G.act.done) return; }
  if(u.abil.has('sacrament') && !u.used.sacrament){ const tg = friends(u).filter(f => edge(u, f) <= 1 && f.ranged.length && hasLOS(u, f))[0]; if(tg && await specialRoll(u, 'sacrament')){ await applySacrament(u, tg, pick(['guided', 'wrath', 'word'])); } if(G.act.done) return; }
  if(u.abil.has('hide') && !u.used.hide && !u.hidden && Math.random() < .35){ await runSpecial(u, 'hide'); if(G.act.done) return; }
  if(u.abil.has('fortify') && !u.used.fortify && Math.random() < .4){ await runSpecial(u, 'fortify'); if(G.act.done) return; }
  if(u.abil.has('godWith') && !u.used.godWith && Math.random() < .6){ if(await specialRoll(u, 'godWith')){ await applyGod(u, pick([u, ...friends(u).filter(f => edge(u, f) <= 6)])); } if(G.act.done) return; }
  if(u.eq.has('medi') && !u.used.treat){
    const c = [u, ...friends(u).filter(f => edge(u, f) <= 1)].filter(f => f.down || f.blood > 1)[0];
    if(c){ if(await specialRoll(u, 'treat', u.abil.has('treat') ? 2 : 0)) await applyTreat(u, c); if(G.act.done) return; }
  }
  if(u.abil.has('puppet') && !u.used.puppet && Math.random() < .5){
    const t = foes(u).filter(e => edge(u, e) <= 12 && hasLOS(u, e))[0];
    if(t && await specialRoll(u, 'puppet')){ const f = pick(friends(u).concat([u])); await applyPuppet(u, t, f.x, f.y > t.y ? t.y + 5 : t.y - 5 ); } if(G.act.done) return;
  }
  if(typeof breatheFlushDetonation==='function')await breatheFlushDetonation();if(u.dead || u.down || G.act?.done)return;
  const eng = touching(u);
  if(eng.length){
    if(u.down) return;
    const t = fightable(u).sort((a, b) => (b.down - a.down) || (armTotal(b) - armTotal(a)))[0];
    // blessé et seul : se replier parfois
    if(u.blood >= 3 && eng.length >= 1 && Math.random() < .35 && !u.used.move && canRetreat(u)){
      if(betrayalActive()) await btTrip(u, 'retreat');
      const R = reachOf(u, unitMove(u), 'retreat'); let bk = -1, bd = -1;
      for(let k = 0; k < GN*GN; k++) if(cellOK(u, R, k, unitMove(u), 'retreat')){ const [cx, cy] = cellXY(k); const d = Math.min(...foes(u).map(e => Math.hypot(cx-e.x, cy-e.y))); if(d > bd){ bd = d; bk = k; } }
      if(bk >= 0){ log(`${ulabel(u)} bat en retraite.`); await doMoveTo(u, bk, R, 'retreat'); return; }
    }
    if(t && !u.used.fight && !u.shotNonAssault) await doFight(u, t);
    return;
  }
  if(await aiShoot(u)){ if(G.act.done) return; }
  if(canCharge(u) && (wantsMelee(u) || (!u.ranged.length && !u.gren.length))){
    const t = aiChargeTarget(u);
    if(t){ await doCharge(u, t); if(G.act.done || u.dead) return; const eng2 = fightable(u); if(eng2.length && !u.used.fight && !u.shotNonAssault) await doFight(u, eng2[0]); return; }
  }
  if(!u.used.move && !u.hevShot){
    await aiMove(u); if(G.act.done || u.dead) return;
    if(typeof aiScenarioActive==='function' && aiScenarioActive()){
      if(typeof aiTrain==='function'){const tr=await aiTrain(u);if(tr==='done'||G.act.done||u.dead)return;}
      if(typeof aiSupply==='function'){await aiSupply(u);if(G.act.done||u.dead)return;}
    }
    // Dépenser d'abord le déplacement sans risque, puis réévaluer le besoin de Dash.
    const near = Math.min(...en.map(e => edge(u, e)));
    if(typeof aiScenarioActive === 'function' && aiScenarioActive() ? aiScenarioDashNeeded(u) : near > 18 || (wantsMelee(u) && near > 14)){ if(await doDashRoll(u)) await aiMove(u, true); if(G.act.done) return; }
  }
  if(typeof aiBreathe==='function')await aiBreathe(u);if(u.dead || u.down || G.act?.done)return;
  // Les interactions deviennent disponibles après Move/Dash, pendant la même activation.
  if(typeof aiTrain === 'function'){ const tr=await aiTrain(u); if(tr==='done'||G.act.done||u.dead)return; }
  if(typeof aiSupply === 'function'){await aiSupply(u);if(G.act.done||u.dead)return;}
  if(!u.used.shoot || !u.used.throw) await aiShoot(u);
}
async function aiRun(set){
  for(const u of set){ if(G.act.done) break; if(!u.dead) await aiUnit(u); await sleep(G.fast ? 0 : 200); }
  endAct();
}

// Bandeau « Tour X » + score de chaque bande, qui disparaît en fondu
async function turnBanner(){
  const b = $('#banner'); if(!b) return;
  if(multiActive()){b.innerHTML=`<h1>Tour ${G.turn}</h1><div class="tsub">${SETUP.map((S,s)=>`<span style="color:${HUD_COL[s]}">${S.name} <b>${G.vp[s]} VP</b></span>`).join(' · ')}</div><div class="tstamp">${G.turn===G.maxTurns?'Dernier tour':'Tour '+G.turn+' / '+G.maxTurns}</div>`;b.className='turn';b.style.animation='none';void b.offsetWidth;b.style.animation='';if(typeof layoutActiveBanners==='function')layoutActiveBanners();if(typeof SFX!=='undefined')SFX.bell();await sleep(G.fast?50:2300);b.classList.add('hidden');b.classList.remove('turn');if(typeof layoutActiveBanners==='function')layoutActiveBanners();return;}
  const sc = G.scn.id !== 'skirmish' ? [G.vp[0] + ' VP', G.vp[1] + ' VP'] : [casualtyValue(0) + ' d.', casualtyValue(1) + ' d.'];
  const fin = G.turn === G.maxTurns ? 'Dernier tour' : 'Tour ' + G.turn + ' / ' + G.maxTurns;
  b.innerHTML = `<h1>Tour ${G.turn}</h1><div class="tsub"><span style="color:${HUD_COL[0]}">${SETUP[0].name} <b>${sc[0]}</b></span> &nbsp;—&nbsp; <span style="color:${HUD_COL[1]}">${SETUP[1].name} <b>${sc[1]}</b></span></div><div class="tstamp">${fin}</div>`;
  b.className = 'turn'; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  if(typeof layoutActiveBanners==='function')layoutActiveBanners();
  if(typeof SFX !== 'undefined') SFX.bell();   // cloche grave au début de chaque tour
  await sleep(G.fast ? 50 : 2300); b.classList.add('hidden'); b.classList.remove('turn');if(typeof layoutActiveBanners==='function')layoutActiveBanners();
}

const canRetreat = u => !u.prideful && (typeof exCanRetreat !== 'function' || exCanRetreat(u)) && (typeof pilCanRetreat !== 'function' || pilCanRetreat(u)) && !engagedWith(u).some(e => e.def.abilList.some(a => /Barbed Embrace/i.test(a[0])) || (e.ranged || []).some(id => WEAPONS[id]?.chain));   // Deadly Embrace (Tormentor Chain)
