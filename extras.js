'use strict';
// ===== Correctifs de données et règles diverses : Red Brigade, Trench Moles (New Antioch), Fidai of Alamut =====

const isGhost = side => /trenchghosts/.test(SETUP[side].fid);
const isRB = side => /^fc_newantioch_fv_redbrigade/.test(SETUP[side].fid);
const isNA = fid => /^fc_newantioch/.test(fid) && !/prussia|eirerangers/.test(fid);

(function exPatch(){
  for(const k in FACTIONS){
    const F = FACTIONS[k];
    // Trench Ghosts : Undead Horror (Fear, Negate Difficult Terrain, Negate Gas pour tous) ; Lost Souls (Anointed sans Infernal Brand)
    if(/trenchghosts/.test(k)) (F.units || []).forEach(d => { ['fear', 'negateDifficult', 'negateGas'].forEach(x => { if(!d.kw.includes(x)) d.kw.push(x); }); if(/^Anointed/.test(d.n) && d.fixed) d.fixed = Object.assign({}, d.fixed, {equip:(d.fixed.equip || []).filter(x => !/infernal_brand/.test(x))}); });
    // Dirge of the Great Hegemon : Hegemon's Will (Executor et Plague Knight)
    if(/dirgeofthegreathegemon/.test(k)) (F.units || []).filter(d => /^(Executor|Plague Knight)$/.test(d.n)).forEach(d => { if(!d.abilList.some(a => /Hegemon.s Will/.test(a[0]))) d.abilList.push(['Hegemon\'s Will', 'Command Bereaved ACTION : retire des marqueurs d\'infection d\'ennemis ; pour chacun, un Bereaved à 18\'\' exécute une commande (Move, Shoot, Charge ou Fight).']); });
    // Wretched : Battlekit de 10 ducats maximum
    (F.units || []).filter(d => d.n === 'Wretched' && !d.maxItemCost && /up to 10/i.test(d.bk || '')).forEach(d => { d.maxItemCost = 10; });
    // Trench Moles : jusqu'à 2 Yeomen Infiltrator à +10 (3 si le coût du reste de la bande atteint 1000)
    if(isNA(k)) (F.units || []).filter(d => d.n === 'Yeoman').forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Infiltrator')) d.up.push({n:'Infiltrator', c:10, lim:3, kws:['infiltrator'], eqs:[], text:'Trench Mole : le modèle devient Infiltrator (2 maximum ; un 3e si le coût du reste de la bande atteint 1000 ducats).'}); });
    // Dirge of the Great Hegemon : Infested Carcasses (Hounds)
    if(/dirgeofthegreathegemon/.test(k)) (F.units || []).filter(d => /^Hounds of the Black Grail/.test(d.n)).forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Infested Carcasses')) d.up.push({n:'Infested Carcasses', c:5, lim:0, kws:[], eqs:[], text:'Les attaques de mêlée de ce Hound posent des marqueurs d\'infection.'}); });
    // Red Brigade : Fury of Saint Ernest, le Lieutenant peut avoir Gunslinger (5 ducats)
    if(k === 'fc_newantioch_fv_redbrigade') (F.units || []).filter(d => d.n === 'Lieutenant').forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Gunslinger')) d.up.push({n:'Gunslinger', c:5, lim:1, kws:[], eqs:[], text:'Armé de deux pistolets, le modèle tire avec les deux lors d\'une attaque à distance, sans malus de main faible ; ses pistolets ont Assault.'}); });
    // Fidai of Alamut : le Master Assassin utilise l'entrée Sultanate Assassin (Golden Khanjar, Assassin's Dagger, Bow of Alamut, Cloak…)
    if(k === 'fc_ironsultanate_fv_fidaiofalamut') ['melee', 'ranged', 'gren', 'armour', 'shield', 'equip'].forEach(c => (F.arm[c] || []).forEach(i => { if(i.only && i.only.some(o => /^Sultanate Assassin/.test(o)) && !i.only.includes('Master Assassin')) i.only = [...i.only, 'Master Assassin']; }));
  }
})();

// ---------- Armes : deuxième arme à distance à une main (pistolets) ----------
const oneHandRanged = id => !!id && !!WEAPONS[id] && WEAPONS[id].hands === 1;
function exMakeUnit(u, e){
  u.negDiff = u.kw.has('negateDifficult'); u.ghost = isGhost(u.side); u.mine = u.armourId === 'sarcophagus';
  if(u.armourId === 'tankpal'){ u.r = 50 / 25.4 / 2; u.steadfast = true; u.kw.add('strong'); u.strong = true; }
  u.inf = 0; if((e.ups || []).includes('Infested Carcasses') || hasAb(u, 'Infected Proboscis')) u.infMelee = true;
  if((e.ups || []).includes('Gunslinger')){
    u.gunslinger = true;
    u.ranged = u.ranged.map(id => { const w = WEAPONS[id]; if(!w || w.hands !== 1 || w.kw.includes('assault') || !/pistol/i.test(id + ' ' + w.n)) return id; const nid = id + '_gs'; if(!WEAPONS[nid]) WEAPONS[nid] = Object.assign({}, w, {kw:[...w.kw, 'assault']}); return nid; });
  }
}
// Gunslinger : les deux pistolets tirent lors de la même attaque à distance
async function exAfterShot(u, wid, target){
  if(!u.gunslinger || u._gs || u.dead || u.down || target.dead || u.ranged.length < 2 || !u.ranged.includes(wid)) return;
  const other = u.ranged[u.ranged.indexOf(wid) === 0 ? 1 : 0]; if(!other || !oneHandRanged(other)) return;
  u._gs = true; log(`<small>Gunslinger : ${u.name} tire aussi avec son second pistolet.</small>`);
  try { await resolveAttack(u, target, other, {}); } finally { u._gs = false; }
}

// ---------- Trench Ghosts ----------
function exInjD(att, t, w, o, notes){
  let v = 0;
  if(t.ghost && !o.melee && (w.t === 'r' || w.t === 'g')){ v -= 1; notes.push('Semi-Corporeal -1'); }
  if(alive(1 - t.side).some(h => hasAb(h, 'Death Wail') && edge(h, t) <= 8)){ v += 1; notes.push('Death Wail +1'); }
  return v;
}
function exPostInjury(t, out){
  if(out === 'down' && t.steadfast){ log(`<small>Steadfast : ${t.name} traite À terre comme Touche légère.</small>`); return 'minor'; }
  return out;
}
function exSpecials(u){
  const o = [];
  if(hasAb(u, 'Torturer')) o.push({key:'ex:tort', n:'Torturer (attaquer un allié)', tip:'Attaque de mêlée contre un allié à 1″ qui n’est pas Démoniaque. Le Yoke Fiend ne peut pas attaquer de nouveau pendant cette activation.', used:!!u.used.fight || !!u.used['ex:tort'], coded:true});
  if(hasAb(u, "Hegemon's Will")) o.push({key:'ex:cmd', n:"Command Bereaved (Hegemon's Will)", tip:'Retire des marqueurs d\'infection d\'ennemis ; pour chaque marqueur retiré, un Bereaved à 18\'\' (1 commande par tour et par Bereaved) exécute un Move, un Shoot, une Charge ou un Fight.', used:!!u.used['ex:cmd'], coded:true});
  if(u.mine && !u.mineDone) o.push({key:'ex:mine', n:'Trigger (Sarcophagus Mine)', tip:'Jet risqué +1D. Réussite : le Sarcophagus Mine explose — tous les modèles à 3\'\' en vue (amis et ennemis) subissent une attaque à distance avec Éclats (+1 dé de blessure à 1\'\'), puis le porteur est mis Hors de combat. Détonation automatique si un ennemi finit un mouvement à 3\'\'.', used:!!u.used['ex:mine'], coded:true});
  return o;
}
async function mineDetonate(m){
  m.mineDone = true; log(`<b>💥 ${m.name} fait détoner son Sarcophagus Mine !</b>`); G.blastFx = {x:m.x, y:m.y, r:3, t:0};
  for(const o of alive().filter(o => o !== m && edge(m, o) <= 3 && hasLOS(m, o))){ if(o.dead) continue; await injuryRoll(m, o, {n:'Sarcophagus Mine', t:'r', kw:['shrapnel'], injD:edge(m, o) <= 1 ? 1 : 0, injM:0}, {}); }
  if(!m.dead){ m.dead = true; fx(m.x, m.y, '☠ Mine', '#f44'); log(`<b class="ooa">☠ ${m.name} est mis Hors de combat.</b>`); if(G.act && G.act.set.includes(m)) endAct(); }
}
async function exRun(u, key){
  if(key === 'ex:tort'){
    const tg = friends(u).filter(f => edge(u, f) <= 1 && !f.kw.has('demonic'));
    if(!tg.length){ log('<small>Torturer : aucun allié non Démoniaque à 1″.</small>'); return; }
    const go = async t => { u.used['ex:tort'] = true; u.used.fight = true; u.used.shoot = true; u.fought = true; u.fort = false; note(u, 'Torturer : ' + t.name); log(`${ulabel(u)} torture ${ulabel(t)} (Torturer).`); await resolveAttack(u, t, u.melee[0], {melee:true}); };
    G.mode = {type:'pick', hint:'Cliquez sur l’allié à torturer (1″, non Démoniaque).', targets:tg, cb:go}; return;
  }
  if(key === 'ex:cmd') return exCommand(u);
  if(key === 'ex:mine'){ u.used[key] = true; note(u, 'Sarcophagus Mine : Trigger'); const res = await successRoll(u, {mod:1, risky:true, label:'Trigger Sarcophagus Mine'}); if(res !== 'fail') await mineDetonate(u); }
}
async function exAfterMove(u){   // interruption : un ennemi finit son mouvement à 3" d'un porteur de Sarcophagus Mine
  if(u.dead) return;
  for(const m of foes(u).filter(m => m.mine && !m.mineDone && !m.dead && edge(m, u) <= 3)){
    let go = true;
    if(!isAI(m.side)) go = await ask('Sarcophagus Mine', [{label:'Détoner', value:1}, {label:'Non', value:0}], `${u.name} finit son mouvement à 3'' de ${m.name} : interrompre son activation et détoner ?`);
    else { const en = foes(m).filter(o => edge(m, o) <= 3).length, fr = friends(m).filter(o => edge(m, o) <= 3).length; go = en > 0 && en >= fr; }
    if(go){ await mineDetonate(m); if(u.dead && G.act && G.act.set.includes(u)) endAct(); }
  }
}
async function aiEx(u){
  if(hasAb(u, "Hegemon's Will") && !u.used['ex:cmd'] && !u.down && foes(u).some(e => e.inf > 0)) await exCommand(u);
  if(u.mine && !u.mineDone && !u.used['ex:mine']){ const en = foes(u).filter(o => edge(u, o) <= 3).length, fr = friends(u).filter(o => edge(u, o) <= 3).length; if(en >= 2 && en > fr) await exRun(u, 'ex:mine'); }
}

// ---------- Marqueurs d'infection (Cult of the Black Grail) ----------
async function exActivationStart(x){
  if(x.inf > 0){ x.inf = Math.min(6, x.inf + 1); log(`<small>Infection : ${x.name} reçoit 1 marqueur d'infection supplémentaire (${x.inf}).</small>`); }
  if(foes(x).some(h => hasAb(h, 'Disease Carrier') && !h.dead && edge(h, x) <= 1)){ x.inf = Math.min(6, (x.inf || 0) + 1); log(`<small>Disease Carrier : ${x.name} reçoit 1 marqueur d'infection.</small>`); fx(x.x, x.y, '+🦠', '#9c4'); }
}
async function exAfterInjury(att, t, placed, out, w, o){   // Parasite Host (Corpse Guard), Self Sacrifice (Viscera Cannon)
  if(w && w.n === 'Viscera Cannon' && !o.melee && att && !att.dead && att.blood < 6){
    const maxK = Math.min(3, 6 - att.blood); let k;
    if(isAI(att.side)) k = att.blood <= 2 ? maxK : att.blood <= 4 ? 1 : 0;
    else k = await ask('Viscera Cannon : Self Sacrifice', Array.from({length:maxK + 1}, (_, i) => ({label:String(i), value:i})), `Placer jusqu'à ${maxK} marqueur(s) de sang sur ${att.name} : ${t.name} reçoit autant de marqueurs d'infection.`);
    if(k > 0){ att.blood += k; fx(att.x, att.y, '+🩸', '#e55'); if(!t.dead){ t.inf = Math.min(6, (t.inf || 0) + k); fx(t.x, t.y, '+🦠', '#9c4'); } log(`<small>Self Sacrifice : ${att.name} +${k} sang → ${t.name} +${k} infection.</small>`); }
  }
  if(o.melee && placed > 0 && att && !att.dead && hasAb(att, 'Parasite Host')){
    if(att.inf > 0 && att.inf >= att.blood) att.inf--; else if(att.blood > 0) att.blood--; else return;
    log(`<small>Parasite Host : ${att.name} se débarrasse d'un marqueur.</small>`);
  }
}

// ---------- Hegemon's Will : Command Bereaved ----------
const isBereaved = b => /^(Fly )?Bereaved$/.test(b.def.n);
function waitFor(mode){ return new Promise(res => { G.busy = false; G.mode = Object.assign(mode, {done:res}); refresh(); }).then(v => { G.busy = true; return v; }); }
function cmdOptions(b){
  const eng = touching(b).length > 0, opts = [];
  if(!eng && !b.hevShot) opts.push({k:'move', label:'Move'});
  if(!eng && b.ranged.length && !b.used.shoot){ const wid = b.ranged.find(id => validShootTargets(b, id).length); if(wid) opts.push({k:'shoot', label:`Shoot (${WEAPONS[wid].n})`, wid}); }
  if(canCharge(b) && foes(b).some(t => edge(b, t) <= 12 && hasLOS(b, t) && !isHidden(t))) opts.push({k:'charge', label:'Charge'});
  if(eng && !b.used.fight) opts.push({k:'fight', label:'Fight'});
  return opts;
}
async function runCommand(u, b, op){
  const human = !isAI(u.side);
  if(op.k === 'move'){
    if(!human){ await aiMove(b, false); return; }
    setReach(b, 'move'); await waitFor({type:'cmdmove', unit:b, hint:`Cliquez une case verte : ${b.name} avance (Move Command).`}); return;
  }
  const pickT = async (targets, hint) => human ? await new Promise(res => { G.busy = false; G.mode = {type:'pick', hint, targets, cb:async t => res(t)}; refresh(); }).then(t => { G.busy = true; return t; }) : targets.sort((p, q) => q.cost - p.cost)[0];
  if(op.k === 'shoot'){ const t = await pickT(validShootTargets(b, op.wid), `Cliquez la cible du tir de ${b.name}.`); if(t) await doShoot(b, op.wid, t); }
  else if(op.k === 'charge'){ const t = await pickT(foes(b).filter(t => edge(b, t) <= 12 && hasLOS(b, t) && !isHidden(t)), `Cliquez l'ennemi chargé par ${b.name}.`); if(t) await doCharge(b, t); }
  else if(op.k === 'fight'){ const t = await pickT(touching(b), `Cliquez l'ennemi attaqué par ${b.name}.`); if(t) await doFight(b, t); }
}
async function exCommand(u){
  u.used['ex:cmd'] = true; note(u, "Command Bereaved");
  const avail = () => foes(u).reduce((s, e) => s + (e.inf || 0), 0), bers = () => alive(u.side).filter(b => isBereaved(b) && b !== u && edge(u, b) <= 18 && b.cmdTurn !== G.turn);
  if(!avail()){ log('<small>Hegemon\'s Will : aucun marqueur d\'infection ennemi à retirer.</small>'); return; }
  if(!bers().length){ log('<small>Hegemon\'s Will : aucun Bereaved à portée (18\'\') ou tous déjà commandés ce tour.</small>'); return; }
  const maxN = Math.min(avail(), bers().length); let n;
  if(isAI(u.side)) n = maxN; else n = await ask("Hegemon's Will", Array.from({length:maxN + 1}, (_, i) => ({label:i + ' marqueur(s)', value:i})), `Retirer combien de marqueurs d'infection ennemis ? (${avail()} disponibles) : un Bereaved exécute une commande par marqueur retiré (retrait sur les ennemis les plus infectés).`);
  if(!n) return;
  for(let i = 0; i < n; i++){ const e = foes(u).filter(x => x.inf > 0).sort((a, b) => b.inf - a.inf)[0]; if(e) e.inf--; }
  log(`<b>Hegemon's Will :</b> ${ulabel(u)} retire ${n} marqueur(s) d'infection ennemis.`);
  for(let i = 0; i < n && !u.dead; i++){
    const list = bers(); if(!list.length) break;
    let b;
    if(isAI(u.side)) b = list.sort((p, q) => Math.min(...foes(u).map(e => edge(p, e))) - Math.min(...foes(u).map(e => edge(q, e))))[0];
    else { const k = await ask('Command Bereaved', list.map((x, j) => ({label:`${x.name} (${edge(u, x).toFixed(0)}'')`, value:j})), `Commande ${i + 1}/${n} : quel Bereaved ?`); b = list[k]; }
    b.cmdTurn = G.turn;
    // la commande est indépendante de l'activation du Bereaved (déjà activé ou non) : repartir d'un état d'action vierge
    b.used = {}; b.charged = false; b.fought = false; b.shotNonAssault = false; b.hevShot = false; b.aim = 0; b.hidden = false;
    const opts = cmdOptions(b); if(!opts.length){ log(`<small>${b.name} ne peut exécuter aucune commande.</small>`); continue; }
    let op;
    if(isAI(u.side)) op = opts.find(o => o.k === 'fight') || opts.find(o => o.k === 'charge') || opts.find(o => o.k === 'shoot') || opts[0];
    else { const k = await ask('Command Bereaved', opts.map((o, j) => ({label:o.label, value:j})), `Commande pour ${b.name}.`); op = opts[k]; }
    log(`${ulabel(b)} reçoit la commande <b>${op.label}</b>.`); note(u, `Commande ${op.k} → ${b.name}`);
    await runCommand(u, b, op);
    if(G.act && G.act.done) break;
  }
}

// ---------- Règles de bande ----------
const exCanRetreat = u => !isRB(u.side);   // No Retreat (Red Brigade)
function exValidate(S, errs){
  const fid = S.fid, defs = S.roster.map(e => unitDef(fid, e.t)).filter(Boolean), count = rx => defs.filter(d => rx.test(d.n)).length;
  if(isNA(fid)){
    const moles = S.roster.filter(e => { const d = unitDef(fid, e.t); return d && d.n === 'Yeoman' && (e.ups || []).includes('Infiltrator'); }).length;
    if(moles){ let rest = 0; S.roster.forEach(e => { rest += entryCost(fid, e); }); const max = rest >= 1000 ? 3 : 2; if(moles > max) errs.push(`Trench Moles : ${max} Yeomen Infiltrator maximum`); }
  }
  if(/trenchghosts/.test(fid)){
    const ch = count(/^Heretic Chorister$/) + count(/^Barbed Wire Banshee$/); if(ch > 1) errs.push('Barbed Wire Banshee : remplace le Chorister (1 seul des deux)');
    S.roster.forEach(e => { const d = unitDef(fid, e.t); if(!d) return;
      if(e.armour && /sarcophagus/.test(e.armour) && (e.ranged || e.melee1 || e.melee2 || e.gren || (e.shield && e.shield !== 'none') || (e.eq || []).length)) errs.push('Sarcophagus Mine : aucun autre Battlekit possible');
      if(e.armour && /tankpal/.test(e.armour) && e.shield && e.shield !== 'none') errs.push('Tank Palanquin : pas de bouclier'); });
  }
  S.roster.forEach(e => { const d = unitDef(fid, e.t); if(d && d.n === 'Wretched' && !e.ranged && !e.melee1 && !e.melee2) errs.push('Wretched : au moins 1 arme'); });
  if(fid === 'fc_newantioch_fv_redbrigade'){
    const cl = count(/^Trench Cleric$/), sp = count(/^Sniper Priest$/);
    if(!((cl <= 1 && sp <= 1) || (cl === 0 && sp <= 2))) errs.push('Displeasure of the Church : 1 Trench Cleric + 1 Sniper Priest, ou 2 Sniper Priests sans Trench Cleric');
    const dogs = count(/Dog$/), others = S.roster.length - dogs;
    if(dogs > others) errs.push(`Glory Hounds : pas plus de chiens (${dogs}) que d'autres modèles (${others})`);
  }
}
// Wear and Tear : 1 marqueur de sang par tranche de 200 ducats, répartis par l'adversaire après le déploiement
async function exGameStart(){
  for(const s of [0, 1]){
    if(!isRB(s)) continue;
    const total = validate(s).total, n = Math.floor(total / 200); if(!n) continue;
    log(`<b>Wear and Tear :</b> ${SETUP[s].name} (${total} d.) commence avec ${n} marqueur(s) de sang, répartis par ${SETUP[1 - s].name}.`);
    for(let i = 0; i < n; i++){
      const us = alive(s), mn = Math.min(...us.map(u => u.blood)), el = us.filter(u => u.blood === mn); if(!el.length) break;
      let t;
      if(isAI(1 - s)) t = el.slice().sort((a, b) => b.cost - a.cost)[0];
      else { const k = await ask(`Wear and Tear (${i + 1}/${n})`, el.map((u, j) => ({label:`${u.name} (${u.cost} d., 🩸${u.blood})`, value:j})), `${SETUP[1 - s].name} : placez 1 marqueur de sang sur un modèle de ${SETUP[s].name} (pas de 2e marqueur tant qu'un modèle n'en a aucun).`); t = el[k]; }
      t.blood = Math.min(6, t.blood + 1); fx(t.x, t.y, '+🩸', '#e55'); log(`${ulabel(t)} reçoit 1 marqueur de sang (Wear and Tear).`);
    }
  }
}
if(typeof PIL_CODED !== 'undefined') PIL_CODED.add(normName("Hegemon's Will"));
if(typeof PIL_CODED !== 'undefined') PIL_CODED.add(normName('Torturer'));
