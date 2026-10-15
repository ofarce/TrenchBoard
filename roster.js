'use strict';
// ===== Constitution des bandes : entrées, coût, validation, création des modèles, import =====
parseCompendium(COMP_TXT);
const BUDGET = 700;
// Papal States Intervention Force (Specialist Force) : 200 ducats de moins et 11 de gloire ; Supreme Pontiff ’s Crucifix offert
const isPapal = fid => /papalstatesinterventionforce/.test(fid);
const budgetShift = fid => isPapal(fid) ? 200 : 0, GLORY_CAP_PAPAL = 11, CRUCIFIX_ID = 'supreme pontiff s crucifix';
const effBudget = S => (S.budget || BUDGET) - budgetShift(S.fid);
const unitDef = (fkey, name) => FACTIONS[fkey].units.find(u => u.id === name);
const buildable = fkey => FACTIONS[fkey].units.filter(u => !u.merc);
const mercsOf = fkey => FACTIONS[fkey].units.filter(u => u.merc);
function newEntry(t){ return {t, ranged:'', ranged2:'', melee1:'', melee2:'', melee3:'', armour:'', shield:'', gren:'', eq:[], ups:[], gp:[], ft:'', leg:''}; }

function itemAllowed(it, def, cat, fkey){
  if(it.rc && !/^(Executor|Plague Knight)$/.test(def.n)) return false;   // armes d'autres armureries : réservées au Knight of the Rotten Cross
  const isElite = def.kw.includes('elite');
  const sacred=!!(fkey && /processionofthesacredaffliction/.test(fkey));
  const ignoreEliteRestriction=sacred&&cat==='melee'&&/anti.?tank hammer/i.test(it.n);
  if(sacred){
    if(cat==='equip'&&/iron capirote/i.test(it.n))return false;
    if(cat==='ranged'&&/\bmachine gun\b/i.test(it.n))return false;
  }
  if(def.maxItemCost && it.c > def.maxItemCost && !it.glory) return false;
  if(def.maxCostCat && def.maxCostCat[cat] && it.c > def.maxCostCat[cat]) return false;
  if(it.not && it.not.some(n => normName(def.n).startsWith(normName(n)))) return false;
  if(def.allowCat && def.allowCat[cat] && !def.allowCat[cat].has(normName(it.n))) return false;
  if(def.banCat && def.banCat[cat] && def.banCat[cat].has(normName(it.n))) return false;
  if(it.only || it.elite){
    const byName = it.only && it.only.some(n => normName(def.n).startsWith(normName(n)) || normName(n).startsWith(normName(def.n)));
    return !!byName || !!(it.elite && (isElite || ignoreEliteRestriction));
  }
  return true;
}
const findItem = (fkey, cat, id) => (FACTIONS[fkey].arm[cat] || []).find(i => i.id === id);
function upgradeEffects(def, ups){
  const e = {kw:[], armour:null};
  ups.forEach(n => { const u = def.up.find(x => x.n === n); if(!u) return; e.kw.push(...u.kws);
    (u.eqs || []).forEach(nm => { const id = looksLike(ARM_NAME2ID, nm); if(id) e.armour = id; }); if(/machine armour/i.test(u.n)) e.armour = 'machine'; });
  return e;
}
// Équipement résolu d'une entrée
function eff(fkey, e){
  const def = unitDef(fkey, e.t), f = def.fixed || {}, up = upgradeEffects(def, e.ups || []);
  const equip = new Set([...(f.equip || []), ...(e.eq || [])]);
  return {def, ranged:f.ranged || e.ranged, melee1:f.melee || e.melee1 || f.melee0 || '', melee2:f.melee2 || e.melee2, armour:up.armour || f.armour || e.armour || 'none',
          shield:f.shield || e.shield || 'none', gren:f.gren || e.gren, equip, kw:up.kw};
}
function entryCost(fkey, e){
  const x = eff(fkey, e), def = x.def, A = FACTIONS[fkey].arm, f = def.fixed || {};
  if(def.merc) return 0;
  let c = def.cost; const price = (cat, id) => { const it = findItem(fkey, cat, id); return it && !it.glory ? it.c : 0; };
  if(!f.ranged && x.ranged) c += price('ranged', x.ranged);
  if(!f.ranged && e.ranged2) c += price('ranged', e.ranged2);
  if(!f.melee && e.melee1) c += price('melee', e.melee1);
  if(e.melee2) c += price('melee', e.melee2);
  if(e.melee3) c += price('melee', e.melee3);
  (e.gp || []).forEach(n => { const p = (FACTIONS[fkey].goetic || []).find(q => q.n === n); if(p) c += p.c; });
  if(!f.armour && e.armour && e.armour !== 'none') c += price('armour', e.armour);
  if(e.shield && e.shield !== 'none') c += price('shield', e.shield);
  if(!f.gren && e.gren) c += price('gren', e.gren);
  (e.eq || []).forEach(id => { if(!(f.equip || []).includes(id)) c += price('equip', id); });
  (e.ups || []).forEach(n => { const u = def.up.find(u => u.n === n); if(u) c += u.c; });
  return c;
}
function validate(side){
  const S = SETUP[side], F = FACTIONS[S.fid], errs = [], counts = {}, lim = {}, ulim = {}; let total = 0, elite = 0, glory = 0;
  S.roster.forEach(e => {
    const def = unitDef(S.fid, e.t); if(!def){ errs.push(`Modèle inconnu : ${e.t}`); return; }
    const x = eff(S.fid, e), isElite = def.kw.includes('elite') || x.kw.includes('elite'); const f = def.fixed || {};
    total += entryCost(S.fid, e); glory += def.glory || 0;
    ['ranged', 'melee1', 'melee2', 'gren', 'armour', 'shield'].forEach(fld => { const cat = fld.replace(/\d/, ''), id = e[fld]; if(id){ const it = findItem(S.fid, cat === 'melee' ? 'melee' : cat, id); if(it && it.glory) glory += it.c; } });
    (e.eq || []).forEach(id => { const it = findItem(S.fid, 'equip', id); if(it && it.glory && !(isPapal(S.fid) && id === CRUCIFIX_ID)) glory += it.c; }); counts[def.id] = (counts[def.id] || 0) + 1; if(isElite) elite++;
    const chk = (cat, id, locked) => {
      if(!id || locked) return; const it = findItem(S.fid, cat, id);
      if(!it){ errs.push(`${def.n} : ${id} indisponible dans cette bande`); return; }
      if(!itemAllowed(it, def, cat, S.fid)) errs.push(`${def.n} : ${it.n} non autorisé`);
      if(it.lim){ const k = cat + ':' + id; lim[k] = (lim[k] || 0) + 1; if(lim[k] > it.lim) errs.push(`${it.n} : limite ${it.lim}`); }
      if(it.lug && !(WEAPONS[x.ranged] && WEAPONS[x.ranged].lug) && !(typeof pilLugOK === 'function' && pilLugOK(S.fid, x.ranged))) errs.push(`${def.n} : ${it.n} exige une arme à baïonnette`);
    };
    chk('melee', e.melee3, false);
    chk('ranged', e.ranged, !!f.ranged || def.lock.includes('ranged')); chk('ranged', e.ranged2, !!f.ranged || def.lock.includes('ranged'));
    if(e.ranged2 && !(WEAPONS[x.ranged] && WEAPONS[x.ranged].hands === 1 && WEAPONS[e.ranged2] && WEAPONS[e.ranged2].hands === 1)) errs.push(`${def.n} : 2 armes à distance = deux armes à 1 main`); chk('melee', e.melee1, !!f.melee || def.lock.includes('melee')); chk('melee', e.melee2, false);
    chk('gren', e.gren, !!f.gren || def.lock.includes('gren')); chk('armour', e.armour && e.armour !== 'none' ? e.armour : '', !!f.armour || def.lock.includes('armour') || (e.ups || []).includes('Machine Armour'));
    chk('shield', e.shield && e.shield !== 'none' ? e.shield : '', def.lock.includes('shield')); (e.eq || []).forEach(id => chk('equip', id, def.lock.includes('equip')));
    if(def.lock.includes('equip') && (e.eq || []).length) errs.push(`${def.n} : aucun équipement possible`);
    (e.ups || []).forEach(n => { const u = def.up.find(u => u.n === n); if(u && u.lim && !(n === 'Swiss Guard' && def.n === 'Lieutenant')){ ulim[n] = (ulim[n] || 0) + 1; if(ulim[n] > u.lim) errs.push(`${n} : limite ${u.lim}`); } });
    const isSaint = /^Desecrated Saint/.test(def.n);
    const w1 = WEAPONS[x.melee1], w2 = WEAPONS[x.melee2], strong = def.kw.includes('strong') || x.kw.includes('strong');
    if(w2 && !isSaint && !f.melee2 && (!w1 || w1.hands !== 1 || w2.hands !== 1) && !def.kw.includes('ignoreOffhandWeapon')) errs.push(`${def.n} : 2 armes de mêlée = deux armes à 1 main`);
    const sh = x.shield !== 'none' ? x.shield : '';
    if(sh && w1 && w1.hands === 2 && !(w1.kw || []).includes('shieldCombo') && !strong) errs.push(`${def.n} : bouclier impossible avec ${w1.n}`);
    if(sh && w2) errs.push(`${def.n} : bouclier + 2 armes de mêlée impossible`);
    if(!strong){ const heavy = [x.ranged, x.melee1, x.melee2, x.gren].filter(id => id && WEAPONS[id] && (WEAPONS[id].kw || []).includes('heavy')).length; if(heavy > 1) errs.push(`${def.n} : un seul objet Lourd`); }
    if(def.n === 'Wretched' && /court/.test(S.fid)){ if(!x.ranged && !x.melee1) errs.push('Wretched : au moins 1 arme'); }
    if(e.ft) (counts['ft' + e.ft] = (counts['ft' + e.ft] || 0) + 1);
  });
  const demonic = S.roster.filter(e => { const d = unitDef(S.fid, e.t); return d && d.kw.includes('demonic'); }).length;
  buildable(S.fid).forEach(d => { const c = counts[d.id] || 0; const mx = d.maxByDemonic ? demonic : d.max; if(c < d.min) errs.push(`${d.n} : minimum ${d.min}`); if(c > mx) errs.push(`${d.n} : maximum ${mx}${d.maxByDemonic ? ' (pas plus que de modèles Démoniaques)' : ''}`); });
  const gpCount = {}; S.roster.forEach(e => { const d = unitDef(S.fid, e.t); if(!d) return; const extra = (e.eq || []).some(id => /koraktor/.test(id)) ? 1 : 0; const n = (e.gp || []).length;
    if(n > (d.gmax || 0) + extra) errs.push(`${d.n} : ${n} pouvoirs goétiques (max ${(d.gmax || 0) + extra})`);
    (e.gp || []).forEach(g => { const p = (FACTIONS[S.fid].goetic || []).find(q => q.n === g); if(!p){ errs.push(`${d.n} : pouvoir « ${g} » indisponible`); return; } if(!goeticFor(S.fid, d).some(q => q.n === g) && !extra) errs.push(`${d.n} : « ${g} » non autorisé`); gpCount[g] = (gpCount[g] || 0) + 1; if(p.lim && gpCount[g] > p.lim) errs.push(`${g} : limite ${p.lim}`); }); });
  mercsOf(S.fid).forEach(d => { if((counts[d.id] || 0) > d.max) errs.push(`${d.n} (mercenaire) : maximum ${d.max}`); });
  if(/court/.test(S.fid) && !/blackklismos/.test(S.fid) && !S.roster.some(e => /^(Praetor|Sorcerer)$/.test(e.t))) errs.push('Nobles of the Court : la bande doit inclure un Praetor ou un Sorcerer');
  if(typeof pilValidate === 'function') pilValidate(S, errs);
  if(typeof exValidate === 'function') exValidate(S, errs);
  if(typeof hungerValidate === 'function') hungerValidate(S, errs);
  if(typeof ironValidate === 'function') ironValidate(S, errs);
  if(typeof itemsValidate === 'function') itemsValidate(S, errs);
  if(elite > 6) errs.push('Maximum 6 Élites');
  ['A', 'B', 'C'].forEach(k => { const c = counts['ft' + k]; if(c && c !== 2) errs.push(`Fireteam ${k} : doit contenir exactement 2 modèles`); });
  const legion = S.roster.filter(e => e.leg).length, troopers = S.roster.filter(e => /Trooper$/.test(e.t)).length;
  if(legion > Math.floor(troopers/2)) errs.push('Legionnaires : max la moitié des Troopers');
  total -= (typeof coldSteelDiscount === 'function' ? coldSteelDiscount(S) : 0);   // Cold Steel
  const bud = effBudget(S); if(total > bud) errs.push(`Budget dépassé (${total}/${bud})${budgetShift(S.fid) ? ' — Specialist Force : -' + budgetShift(S.fid) + ' ducats' : ''}`);
  if(isPapal(S.fid) && glory > GLORY_CAP_PAPAL) errs.push(`Gloire dépassée (${glory}/${GLORY_CAP_PAPAL}) — Specialist Force`);
  if(S.roster.length < 3) errs.push('Au moins 3 modèles');
  return {total, errs, glory};
}

// ================= Création d'un modèle de jeu =================
function makeUnit(side, e, id, nameCount){
  const fkey = SETUP[side].fid, x = eff(fkey, e), def = x.def;
  const kw = new Set([...def.kw, ...x.kw]); if(e.ft) kw.add('fireteam');
  const abil = new Set(def.abil);
  const ranged = x.ranged ? [x.ranged] : []; if(e.ranged2 && !(def.fixed || {}).ranged) ranged.push(e.ranged2);
  const meleeRaw = [x.melee1, x.melee2, e.melee3].filter(Boolean), movedR = meleeRaw.filter(id => WEAPONS[id] && WEAPONS[id].t === 'r');   // Lance of Asmoday, Desidian Matchlock : armes à distance rangées avec la mêlée
  const melee = meleeRaw.filter(id => !movedR.includes(id)); ranged.push(...movedR);
  const abNames = def.abilList.map(a => a[0]);
  if(!melee.length){ if(abNames.some(n => /Poison Stingers/i.test(n))) melee.push('stingers'); else if(abNames.some(n => /Iron Clawed Hands/i.test(n))) melee.push('ironclaws'); else melee.push('unarmed'); }
  const gren = x.gren ? [x.gren] : [];
  const arm = ARMOURS[x.armour] || ARMOURS.none, sh = SHIELDS[x.shield] || SHIELDS.none;
  const neg = new Set(def.neg || []); (arm.negate || []).forEach(k => neg.add(k)); x.equip.forEach(k => { const q = EQUIP[k]; if(q && q.neg) neg.add(q.neg); });
  const strong = kw.has('strong'); let heavy = false;
  [...ranged, ...melee, ...gren].forEach(w => { if(WEAPONS[w] && WEAPONS[w].kw.includes('heavy') && !strong && !neg.has('heavy')) heavy = true; });
  const items = []; const itName = (cat, id) => { const it = id && findItem(fkey, cat, id); if(it) items.push(it.n); };
  itName('ranged', x.ranged); itName('ranged', e.ranged2); itName('melee', x.melee1); itName('melee', x.melee2); itName('melee', e.melee3); itName('gren', x.gren); itName('armour', x.armour); itName('shield', x.shield === 'none' ? '' : x.shield);
  x.equip.forEach(id => { const it = findItem(fkey, 'equip', id); if(it) items.push(it.n); else items.push(id); });
  const powers = new Set(); abNames.forEach(n => { if(/GOETIC \(/i.test(ABILITY_FULL[n] || '')) powers.add(pn(n)); });
  (e.gp || []).forEach(n => powers.add(pn(n)));
  const u = {
    items, powers, sin:0, fly:def.fly, id, side, def, tid:def.id, name:def.n + (nameCount > 1 ? ' ' + nameCount : ''), cost:def.merc ? (def.glory || 3) * 40 : entryCost(fkey, e),
    x:0, y:0, r:Math.max(def.base, 20)/25.4/2, move:def.move, rD:def.r + (e.leg === 'r' ? 1 : 0), mD:def.m + (e.leg === 'm' ? 1 : 0), arm:def.arm, aMod:arm.mod, sMod:sh.mod,
    armourId:x.armour, kw, abil, ranged, melee, gren, eq:x.equip, neg, bulky:!!arm.bulky, heavy, strong, regen:0,
    blood:0, bless:0, down:false, dead:false, acted:false, toughUsed:false, ft:e.ft || '', fort:false, placed:false,
    used:{}, charged:false, fought:false, aim:0, standing:false, hevShot:false, legion:!!e.leg,
  };
  def.kw.forEach(k => { const m = /^regen(\d+)$/.exec(k); if(m) u.regen = +m[1]; });
  if(typeof pilMakeUnit === 'function') pilMakeUnit(u, e);
  if(typeof exMakeUnit === 'function') exMakeUnit(u, e);
  if(hasP(u, 'Body of Gold')){ u.kw.add('golem'); u.kw.delete('tough'); }
  if(def.arm !== 0 && x.armour !== 'machine') u.aMod = 0;      // armure déjà incluse dans le profil
  else if(x.armour === 'machine') u.arm = 0;
  return u;
}

// ================= Compositions types =================
const PRESET_NAMES = {
  'fc_newantioch':[['Lieutenant', {ranged:'pistol', melee1:'sword', armour:'std'}], ['Sniper Priest', {ranged:'sniper', melee1:'knife'}], ['Trench Cleric', {ranged:'pistol', melee1:'sword', armour:'std'}],
    ['Mechanized Heavy Infantry', {ranged:'mg', melee1:'club'}], ['Shocktrooper', {ranged:'shotgun', melee1:'sword'}], ['Shocktrooper', {ranged:'shotgun', melee1:'sword'}],
    ['Yeoman', {ranged:'bolt', melee1:'knife'}], ['Yeoman', {ranged:'bolt', melee1:'knife'}], ['Yeoman', {ranged:'bolt', melee1:'knife'}], ['Yeoman', {ranged:'bolt', melee1:'knife'}]],
  'fc_cf_hereticnavalraiders':[['Heretic Captain', {ranged:'pistol', melee1:'sword', armour:'std'}], ['Heretic Priest', {ranged:'pistol', melee1:'sword'}], ['Heretic Chorister', {melee1:'club'}],
    ['Death Commando', {ranged:'spistol', melee1:'claws'}], ['Anointed Heavy Infantry', {ranged:'shotgun', melee1:'gsword'}], ['Sea Hag', {}],
    ['Heretic Trooper', {ranged:'bolt', melee1:'knife'}], ['Heretic Trooper', {ranged:'bolt', melee1:'knife'}], ['Heretic Trooper', {ranged:'bolt', melee1:'knife'}], ['Heretic Trooper', {ranged:'bolt', melee1:'knife'}], ['Heretic Trooper', {ranged:'bolt', melee1:'knife'}]],
};
function presetRoster(fkey){
  const list = PRESET_NAMES[fkey];
  let roster = list ? list.map(([n, o]) => Object.assign(newEntry(n), o)) : autoRoster(fkey);
  if(list && !list.every(([n]) => unitDef(fkey, n))) roster = autoRoster(fkey);
  return roster;
}
function cheapest(fkey, def, cat){
  const items = (FACTIONS[fkey].arm[cat] || []).filter(i => itemAllowed(i, def, cat, fkey) && !i.lug && !i.lim && !i.corrupt); items.sort((a, b) => a.c - b.c); return items;
}
function autoRoster(fkey){
  const F = FACTIONS[fkey], roster = [], defs = buildable(fkey);
  const mk = def => {
    const e = newEntry(def.id), f = def.fixed || {};
    if(!def.lock.includes('ranged') && !f.ranged){ const r = cheapest(fkey, def, 'ranged').filter(i => i.c >= 5 && i.c <= 12)[0]; if(r) e.ranged = r.id; }
    if(!def.lock.includes('melee') && !f.melee){ const m = cheapest(fkey, def, 'melee').filter(i => WEAPONS[i.id] && WEAPONS[i.id].hands === 1)[0]; if(m) e.melee1 = m.id; }
    if((/must have a suit of armour/i.test(def.bk || '') || /^Leper Knight/.test(def.n)) && !f.armour && !def.lock.includes('armour')){ const ar = cheapest(fkey, def, 'armour')[0]; if(ar) e.armour = ar.id; }
    return e;
  };
  const count = d => roster.filter(e => e.t === d.id).length;
  const tryAdd = def => { if(count(def) >= def.max) return false; roster.push(mk(def)); if(validate_(fkey, roster).total > BUDGET){ roster.pop(); return false; } return true; };
  defs.filter(d => d.min > 0).forEach(d => { for(let i = 0; i < d.min; i++) roster.push(mk(d)); });
  if(!roster.some(e => unitDef(fkey, e.t).sec === 'Captains') && /court/.test(fkey)){ const cap = defs.filter(d => d.sec === 'Captains').sort((a, b) => a.cost - b.cost)[0]; if(cap) roster.push(mk(cap)); }
  const elites = defs.filter(d => d.kw.includes('elite') && d.min === 0 && d.max > 0 && d.cost <= 90);
  elites.slice(0, 2).forEach(d => tryAdd(d));
  const basics = defs.filter(d => d.max > 3 && d.cost <= 60).sort((a, b) => b.max - a.max || a.cost - b.cost);
  for(let guard = 0; guard < 30 && basics.length; guard++){ const d = basics[guard % Math.min(2, basics.length)]; if(!tryAdd(d)) { basics.splice(guard % Math.min(2, basics.length), 1); } if(roster.length >= 11) break; }
  if(/knightsofavarice/.test(fkey)){   // Mammon's Chosen : 80 ducats minimum (modèle + Battlekit) sauf Wretched
    for(let i = roster.length - 1; i >= 0; i--){ const e = roster[i], d = unitDef(fkey, e.t); if(d.n === 'Wretched' || entryCost(fkey, e) >= 80) continue;
      const ar = !(d.fixed || {}).armour && cheapest(fkey, d, 'armour')[0]; if(ar) e.armour = ar.id;
      if(entryCost(fkey, e) < 80) roster.splice(i, 1); }
  }
  if(isPapal(fkey) && roster.length) roster[0].eq = [...(roster[0].eq || []), CRUCIFIX_ID];   // Supreme Blessing
  while(roster.length > 3 && validate_(fkey, roster).errs.length){ roster.pop(); }
  return roster;
}
function validate_(fkey, roster){ const old = SETUP[0]; const tmp = SETUP[0]; SETUP[0] = {fid:fkey, roster}; try{ return validate(0); } finally { SETUP[0] = old; } }

// ================= Import (export du warband builder de Trench Companion, texte) =================
// Format texte :  "## Nom ##", "Faction: X", "Rating: 777 Ducats | 0 Glory", puis par modèle
//                 "Nom - 97D", "Upgrades & Choices: a, b", "Battlekit: x, y, z"
function bestFactionFor(name, unitNames){
  const nn = normName(name || ''), cands = FACTION_ORDER.map(k => FACTIONS[k]);
  const byName = cands.filter(f => normName(f.name) === nn || normName(f.key) === nn || normName(f.name) === nn.replace(/^the /, ''));
  const pool = byName.length ? byName : cands.filter(f => nn && normName(f.name).includes(nn));
  const score = f => unitNames.filter(u => f.units.some(d => normName(d.n) === normName(u))).length;
  return (pool.length ? pool : cands).sort((a, b) => score(b) - score(a))[0];
}
function findInFaction(F, key){
  for(const cat of ['ranged', 'melee', 'gren', 'armour', 'shield', 'equip']){
    const it = (F.arm[cat] || []).find(i => normName(i.n) === key || singular(normName(i.n)) === singular(key));
    if(it) return {cat, it};
  }
  return null;
}
function matchItem(F, def, text){
  const key = normName(text); if(!key) return null;
  let r = findInFaction(F, key); if(r) return r;
  // objet hors armurerie de la bande (exploration, butin de campagne…) : repris d'une autre bande et ajouté à celle-ci
  for(const k of FACTION_ORDER){ r = findInFaction(FACTIONS[k], key); if(r){ const copy = Object.assign({}, r.it, {extra:true, only:undefined, elite:false, not:undefined, lim:0}); F.arm[r.cat].push(copy); return {cat:r.cat, it:copy}; } }
  return null;
}
function parseWarbandImport(text, side){
  const S = SETUP[side]; text = (text || '').trim(); if(!text) return {ok:false, msg:'Texte vide.'};
  const lines = text.replace(/\r/g, '').split('\n').map(l => l.trim());
  const factionLine = lines.find(l => /^faction\s*:/i.test(l)); const title = (lines.find(l => /^##\s*.+\s*##$/.test(l) && !/^##\s*(elites?|troops?|stash|captains?|mercenaries|infantry)/i.test(l)) || '').replace(/#/g, '').trim();
  const rating = /rating\s*:\s*(\d+)/i.exec(text);
  let blocks = []; let cur = null;
  for(const l of lines){
    const hm = /^(.+?)\s+-\s+(\d+)\s*([DG])\b(?:\s*\|\s*\d+\s*G)?\s*$/.exec(l);
    if(hm && !/^(upgrades|battlekit|injuries)/i.test(l)){ cur = {name:hm[1].trim(), cost:+hm[2], merc:hm[3] === 'G', ups:[], kit:[]}; blocks.push(cur); continue; }
    if(!cur) continue;
    const um = /^upgrades?\s*(?:&|and)?\s*choices?\s*:\s*(.*)$/i.exec(l); if(um){ cur.ups.push(...um[1].split(',').map(s => s.trim()).filter(Boolean)); continue; }
    const bm = /^battlekit\s*:\s*(.*)$/i.exec(l); if(bm){ cur.kit.push(...bm[1].split(',').map(s => s.trim()).filter(Boolean)); continue; }
    if(/^##/.test(l)) cur = null;
  }
  if(!blocks.length) return {ok:false, msg:'Aucun modèle reconnu (format attendu : « Nom - 97D » suivi de « Battlekit: … »).'};
  let F = bestFactionFor(factionLine ? factionLine.replace(/^faction\s*:\s*/i, '') : title, blocks.map(b => b.name));
  const roster = [], warn = [], info = [], ruleUps = new Set();
  const variantLine=lines.find(l=>/^(?:sub[-\s]?faction|sous[-\s]?faction|variant|variante)\s*:/i.test(l));
  if(variantLine){
    const name=variantLine.replace(/^[^:]+:\s*/,''),key=normName(name),parent=F.parent || F.key;
    const family=FACTION_ORDER.map(k=>FACTIONS[k]).filter(f=>f.key===parent || f.parent===parent);
    const exact=family.filter(f=>normName(f.key)===key || normName(f.name)===key);
    const matches=exact.length?exact:family.filter(f=>key && normName(f.name).includes(key));
    if(!key || ['none','aucune','base','bande de base'].includes(key)){F=FACTIONS[parent];}
    else if(matches.length===1){F=matches[0];info.push(`Sous-faction détectée : ${F.name}`);}
    else warn.push(`Sous-faction « ${name} » ${matches.length?'ambiguë':'non reconnue'} : vérifiez la variante sélectionnée.`);
  }
  const declaredFaction=factionLine && factionLine.replace(/^faction\s*:\s*/i,'').trim();
  if(declaredFaction && !FACTION_ORDER.some(k=>{const n=normName(FACTIONS[k].name),d=normName(declaredFaction);return n===d || normName(FACTIONS[k].key)===d || n===d.replace(/^the /,'') || n.includes(d);}))warn.push(`Faction « ${declaredFaction} » non reconnue : faction déduite des modèles (${F.name}).`);
  { // l'export peut ne citer que la faction mère : choisir la variante qui reconnaît le plus d'améliorations
    const ups = blocks.flatMap(b => b.ups.map(normName)), fam = FACTION_ORDER.map(k => FACTIONS[k]).filter(f => f === F || f.key.startsWith(F.key + '_fv_'));
    const sc = f => ups.filter(u => (f.goetic || []).some(p => normName(p.n) === u) || f.units.some(d => (d.up || []).some(x => normName(x.n) === u)) || (f.rules || []).some(r => normName(r).startsWith(u))).length;
    const best = fam.sort((x, y) => sc(y) - sc(x) || (x === F ? -1 : 1))[0];
    if(best && best !== F && sc(best) > sc(F)){ info.push(`Variante détectée : ${best.name}`); F = best; }
  }
  for(const b of blocks){
    let def = F.units.find(d => normName(d.n) === normName(b.name));
    if(!def){ const nb = normName(b.name); def = F.units.filter(d => !d.merc && nb.endsWith(' ' + normName(d.n))).sort((a, c) => c.n.length - a.n.length)[0]; if(def) info.push(`${b.name} importé comme ${def.n}`); }
    if(!def){ warn.push(`Modèle inconnu : ${b.name}`); continue; }
    const e = newEntry(def.id);
    b.ups.forEach(u => { const d = def.up.find(x => normName(x.n) === normName(u)); if(d){ if(/legionnaire/i.test(d.n)) e.leg = 'm'; else e.ups.push(d.n); } else { const gp = (F.goetic || []).find(p => normName(p.n) === normName(u)); if(gp) e.gp.push(gp.n); else ruleUps.add(u); } });
    (def.merc ? [] : b.kit).forEach(k => {
      const fx = def.fixed || {}, kn = normName(k);
      const fixedNames = [fx.ranged, fx.melee, fx.melee2, fx.gren].filter(Boolean).map(id => normName(WEAPONS[id].n)).concat(fx.armour ? [normName((ARMOURS[fx.armour] || {}).n)] : [], (fx.equip || []).map(x => x.replace(/_/g, ' ')));
      if(fixedNames.includes(kn)) return;
      const mi = matchItem(F, def, k);
      if(!mi){ warn.push(`${def.n} : « ${k} » introuvable`); return; }
      const {cat, it} = mi;
      if(def.lock.includes(cat==='melee'?'melee':cat) && !fixedNames.includes(kn)){warn.push(`${def.n} : ${k} non appliqué (équipement verrouillé).`);return;}
      if(it.extra)info.push(`${def.n} : ${k} repris d’une autre armurerie`);
      if(cat === 'ranged'){ if(!fx.ranged && !e.ranged) e.ranged = it.id; else if(!fx.ranged && !e.ranged2 && oneHandRanged(e.ranged) && oneHandRanged(it.id)) e.ranged2 = it.id; else warn.push(`${def.n} : ${k} non appliqué (emplacements de tir occupés ou incompatibles).`); }
      else if(cat === 'melee'){ if(!fx.melee && !e.melee1) e.melee1=it.id; else if(!e.melee2) e.melee2=it.id; else if(/^Desecrated Saint/.test(def.n) && !e.melee3) e.melee3=it.id; else warn.push(`${def.n} : ${k} non appliqué (emplacements de mêlée occupés ou incompatibles).`); }
      else if(cat === 'gren'){ if(!fx.gren && !e.gren)e.gren=it.id;else warn.push(`${def.n} : ${k} non appliqué (grenade déjà équipée).`); }
      else if(cat === 'armour'){ if(!fx.armour && !e.armour)e.armour=it.id;else warn.push(`${def.n} : ${k} non appliqué (armure déjà équipée).`); }
      else if(cat === 'shield'){ if(!e.shield)e.shield=it.id;else warn.push(`${def.n} : ${k} non appliqué (bouclier déjà équipé).`); }
      else if(cat === 'equip'){ if(!(fx.equip || []).includes(it.id) && !e.eq.includes(it.id)) e.eq.push(it.id); }
    });
    roster.push(e);
  }
  if(!roster.length) return {ok:false, msg:'Aucun modèle de la faction « ' + F.name + ' » reconnu. ' + warn.join(' · ')};
  S.fid = F.key; S.roster = roster; S.budget = Math.max(BUDGET, (rating ? +rating[1] : BUDGET) + budgetShift(F.key));
  S.budget = Math.max(S.budget, validate(side).total + budgetShift(F.key));
  const v = validate(side), warnings=[...new Set([...warn,...[...ruleUps].map(u=>`Amélioration non appliquée : ${u}`)])];
  return {ok:true,title,warnings,errors:v.errs, msg:`${roster.length} modèles importés pour « ${F.name} » (${v.total}/${S.budget} ducats).` + (roster.some(e => unitDef(F.key, e.t).merc) ? ` ${roster.filter(e => unitDef(F.key, e.t).merc).length} mercenaire(s) importé(s) (coût en gloire).` : '') + (ruleUps.size ? ` Améliorations de règle de faction non appliquées : ${[...ruleUps].join(', ')}.` : '') + (info.length ? ' ' + info.join(' · ') + '.' : '') + ([...warn, ...v.errs].length ? ' À vérifier : ' + [...warn, ...v.errs].join(' · ') : '')};
}

// Un échec d'import ne doit pas remplacer la bande déjà chargée.
function importWarband(text,side){
  const previous=JSON.parse(JSON.stringify(SETUP[side]));
  try{
    const result=parseWarbandImport(text,side);
    if(!result.ok){SETUP[side]=previous;return result;}
    SETUP[side].rosterSource='import';SETUP[side].favoriteId=null;
    SETUP[side].importWarnings=result.warnings || [];
    SETUP[side].pickMessage=result.msg;SETUP[side].pickMessageError=false;
    return result;
  }catch(error){SETUP[side]=previous;return {ok:false,msg:'Import impossible : '+(error.message || String(error))};}
}
