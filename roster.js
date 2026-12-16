'use strict';
// ===== Constitution des bandes : entrées, coût, validation, création des modèles, import =====
parseCompendium(COMP_TXT);
const BUDGET = 700;
let DUCAT_LIMIT = 700;
// Papal States Intervention Force (Specialist Force) : 200 ducats de moins et 11 de gloire ; Supreme Pontiff ’s Crucifix offert
const isPapal = fid => /papalstatesinterventionforce/.test(fid);
const budgetShift = fid => isPapal(fid) ? 200 : 0, GLORY_CAP_PAPAL = 11, CRUCIFIX_ID = 'supreme pontiff s crucifix';
const effBudget = S => (S.budget || BUDGET) - budgetShift(S.fid);
const unitDef = (fkey, name) => FACTIONS[fkey].units.find(u => u.id === name);
const buildable = fkey => FACTIONS[fkey].units.filter(u => !u.merc);
const mercsOf = fkey => FACTIONS[fkey].units.filter(u => u.merc);
function newEntry(t){ return {t, ranged:'', ranged2:'', melee1:'', melee2:'', melee3:'', armour:'', shield:'', gren:'', eq:[], ups:[], gp:[], ft:'', leg:''}; }

function itemAllowed(it, def, cat, fkey, ups = []){
  if(typeof prideAllowsItem==='function'){const allowed=prideAllowsItem(it,def,cat,fkey);if(allowed!==null)return allowed;}
  if(it.rc && !/^(Executor|Plague Knight)$/.test(def.n)) return false;   // armes d'autres armureries : réservées au Knight of the Rotten Cross
  const isElite = def.kw.includes('elite');
  if(/expeditionaryforc/.test(fkey || '') && ups.includes('Chewa') && ['shotel', 'anfarro warriors crown'].includes(it.id)) return true;
  const sacred=!!(fkey && /processionofthesacredaffliction/.test(fkey));
  const ignoreEliteRestriction=sacred&&cat==='melee'&&/anti.?tank hammer/i.test(it.n);
  if(sacred){
    if(cat==='equip'&&/iron capirote/i.test(it.n))return false;
    if(cat==='ranged'&&/\bmachine gun\b/i.test(it.n))return false;
  }
  if(def.maxItemCost && it.c > def.maxItemCost && !it.glory) return false;
  if(def.maxCostCat && def.maxCostCat[cat] && it.c > def.maxCostCat[cat]) return false;
  if(it.not && it.not.some(n => profileMatches(def, n, 'not'))) return false;
  if(def.allowCat && def.allowCat[cat] && !def.allowCat[cat].has(normName(it.n))) return false;
  if(def.banCat && def.banCat[cat] && def.banCat[cat].has(normName(it.n))) return false;
  if(it.only || it.elite){
    const byProfile = it.only && it.only.some(n => profileMatches(def, n));
    return !!byProfile || !!(it.elite && (isElite || ignoreEliteRestriction));
  }
  return true;
}
// Noms de profil employés dans les restrictions « X only » / « not X » du compendium, qui désignent
// un profil portant un autre nom dans l'outil (profil renommé ou propre à une variante).
// Clé : nom de la restriction (normalisé) ; valeur : noms de profils de l'outil concernés.
const PROFILE_ALIASES = {
  'death commando':['Abyssal Commando'],                      // Heretic Naval Raiders
  'heretic trooper':['Heretic Raider'],
  'anointed heavy infantry':['Anointed Heretic Raiders'],
  'mechanized heavy infantry':['Highland Mechanized Infantry', 'Abyssinian Mechanized Infantry'],   // Alba, Abyssinia
  'lieutenant':['Highland Lieutenant'],
  'trench pilgrim':['Leper-Pilgrims'],                         // Procession of the Sacred Affliction
};
const singularName = s => s.replace(/ies$/, 'y').replace(/(ch|sh|x)es$/, '$1').replace(/s$/, '');
// Un profil correspond-il au nom d'une restriction ? Nom exact (singulier ou pluriel), alias, mot-clé
// (« Demonic only » : le compendium ne distingue pas noms de modèles et mots-clés), puis préfixe (« Artillery Witch » → « Artillery Witches of Mammon »).
function profileMatches(def, name, mode = 'only'){
  const n = normName(name), dn = normName(def.n);
  if(dn === n || singularName(dn) === singularName(n)) return true;
  if((PROFILE_ALIASES[n] || PROFILE_ALIASES[singularName(n)] || []).some(a => normName(a) === dn)) return true;
  const compact = n.replace(/ /g, '');
  if((def.kw || []).some(k => normName(k).replace(/ /g, '') === compact)) return true;
  return mode === 'not' ? dn.startsWith(n) : dn.startsWith(n) || n.startsWith(dn);
}
// Profils d'une faction visés par une restriction (contrôle des données : une restriction sans profil est signalée).
const restrictionProfiles = (fkey, name, mode) => (FACTIONS[fkey].units || []).filter(def => profileMatches(def, name, mode)).map(def => def.n);
const findItem = (fkey, cat, id) => (FACTIONS[fkey].arm[cat] || []).find(i => i.id === id);
function upgradeEffects(def, ups){
  const e = {kw:[], armour:null};
  ups.forEach(n => { const u = def.up.find(x => x.n === n); if(!u) return; e.kw.push(...u.kws);
    (u.eqs || []).forEach(nm => { const id = looksLike(ARM_NAME2ID, nm); if(id) e.armour = id; }); if(/^machine armour$/i.test(u.n)) e.armour = 'machine'; });
  return e;
}
// Équipement résolu d'une entrée
function eff(fkey, e){
  const def = unitDef(fkey, e.t), f = def.fixed || {}, up = upgradeEffects(def, e.ups || []);
  const equip = new Set([...(f.equip || []), ...(e.eq || [])]);
  return {def, ranged:f.ranged || (def.lock && def.lock.includes('ranged') ? '' : e.ranged), melee1:f.melee || e.melee1 || f.melee0 || '', melee2:(/warpilgimageofsaintmethodius/.test(fkey) && /^Anchorite Shrine/.test(def.n) && e.ranged ? '' : f.melee2 || e.melee2), armour:(typeof prideCloakChoice==='function'&&prideCloakChoice(fkey,def,e)?e.armour:up.armour || f.armour || e.armour || 'none'),
          shield:f.shield || e.shield || 'none', gren:f.gren || e.gren, equip, kw:up.kw};
}
// Ces armes sont portées comme alternatives, sans attaque de main faible.
const alternativeMelee = x => !!x.melee2 && ((x.shield && x.shield !== 'none' && WEAPONS[x.melee1]?.hands === 1 && WEAPONS[x.melee2]?.hands === 1) || (!(x.def.fixed || {}).melee2 && !x.def.kw.includes('ignoreOffhandWeapon') && x.def.fixed?.melee !== 'atonebell' && (WEAPONS[x.melee1]?.hands === 2 || WEAPONS[x.melee2]?.hands === 2)));
const meleeDrill = def => (def.abilList || []).some(a => /^(Assault Drill|Reiver Legacy)/i.test(a[0]));
const reiverLegacy = def => (def.abilList || []).some(a => /^Reiver Legacy/i.test(a[0]));
function entryCost(fkey, e){
  const x = eff(fkey, e), def = x.def, A = FACTIONS[fkey].arm, f = def.fixed || {};
  if(def.merc) return 0;
  let c = def.cost; const price = (cat, id) => { const it = findItem(fkey, cat, id), costs = (def.itemCosts || {})[cat] || {}; return it && !it.glory ? (costs[id] ?? it.c) : 0; };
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
  if(e.leg){ const u = def.up.find(u => /legionnaire/i.test(u.n)); if(u && !(e.ups || []).includes(u.n)) c += u.c; }
  if(e.ft && !isDogEntry(e) && typeof isHoundTeam === 'function' && isHoundTeam(fkey, (SETUP.find(S => S.fid === fkey && S.roster.includes(e)) || {roster:[]}).roster, e.ft)) c += 5;   // Loyal Hound : le binôme non-chien paie aussi 5
  return c;
}
function validate(side){
  const S = SETUP[side], F = FACTIONS[S.fid], errs = [], counts = {}, lim = {}, ulim = {}; let total = 0, elite = 0, glory = 0;
  S.roster.forEach(e => {
    const def = unitDef(S.fid, e.t); if(!def){ errs.push(`Modèle inconnu : ${e.t}`); return; }
    const x = eff(S.fid, e), isElite = def.kw.includes('elite') || x.kw.includes('elite'); const f = def.fixed || {};
    total += entryCost(S.fid, e); glory += def.glory || 0;
    (e.ups || []).forEach(n => { const u = def.up.find(u => u.n === n); if(u && u.g) glory += u.g; });   // améliorations payées en gloire (Devouring Jaws)
    ['ranged', 'melee1', 'melee2', 'gren', 'armour', 'shield'].forEach(fld => { const cat = fld.replace(/\d/, ''), id = e[fld]; if(id){ const it = findItem(S.fid, cat === 'melee' ? 'melee' : cat, id); if(it && it.glory) glory += it.c; } });
    (e.eq || []).forEach(id => { const it = findItem(S.fid, 'equip', id); if(it && it.glory && !(isPapal(S.fid) && id === CRUCIFIX_ID)) glory += it.c; }); counts[def.id] = (counts[def.id] || 0) + 1; if(isElite) elite++;
    const chk = (cat, id, locked) => {
      if(!id || locked) return; const it = findItem(S.fid, cat, id);
      if(!it){ errs.push(`${def.n} : ${id} indisponible dans cette bande`); return; }
      if(!itemAllowed(it, def, cat, S.fid, e.ups)) errs.push(`${def.n} : ${it.n} non autorisé`);
      if(it.lim){ const k = cat + ':' + id; lim[k] = (lim[k] || 0) + 1; if(lim[k] > it.lim) errs.push(`${it.n} : limite ${it.lim}`); }
      if(it.lug && !(WEAPONS[x.ranged] && WEAPONS[x.ranged].lug) && !(typeof pilLugOK === 'function' && pilLugOK(S.fid, x.ranged))) errs.push(`${def.n} : ${it.n} exige une arme à baïonnette`);
    };
    chk('melee', e.melee3, false);
    chk('ranged', e.ranged, !!f.ranged || def.lock.includes('ranged')); chk('ranged', e.ranged2, !!f.ranged || def.lock.includes('ranged'));
    if(e.ranged2 && !(WEAPONS[x.ranged] && WEAPONS[x.ranged].hands === 1 && WEAPONS[e.ranged2] && WEAPONS[e.ranged2].hands === 1)) errs.push(`${def.n} : 2 armes à distance = deux armes à 1 main`); chk('melee', e.melee1, !!f.melee || def.lock.includes('melee')); chk('melee', e.melee2, false);
    chk('gren', e.gren, !!f.gren || def.lock.includes('gren')); chk('armour', e.armour && e.armour !== 'none' ? e.armour : '', (typeof prideCloakChoice==='function'&&prideCloakChoice(S.fid,def,e))?false:!!f.armour || def.lock.includes('armour') || (e.ups || []).includes('Machine Armour'));
    chk('shield', e.shield && e.shield !== 'none' ? e.shield : '', def.lock.includes('shield')); (e.eq || []).forEach(id => chk('equip', id, def.lock.includes('equip')));
    if(def.lock.includes('equip') && (e.eq || []).length) errs.push(`${def.n} : aucun équipement possible`);
    (e.ups || []).forEach(n => { const u = def.up.find(u => u.n === n); if(u && u.lim && !(n === 'Swiss Guard' && def.n === 'Lieutenant')){ ulim[n] = (ulim[n] || 0) + 1; if(ulim[n] > u.lim) errs.push(`${n} : limite ${u.lim}`); } });
    const isSaint = /^Desecrated Saint/.test(def.n);
    const w1 = WEAPONS[x.melee1], w2 = WEAPONS[x.melee2], strong = def.kw.includes('strong') || x.kw.includes('strong');
    // Assault Drill (Shock Troopers) : ignore HEAVY pour 1 arme de mêlée ; Reiver Legacy (Alba) : idem, et une arme de mêlée à 2 mains se manie à 1 main
    const drill = meleeDrill(def), reiver = reiverLegacy(def), oneHand = w => !!w && (w.hands === 1 || (reiver && w.hands === 2 && !(w.kw || []).includes('cumbersome')));
    if(w2 && !alternativeMelee(x) && !isSaint && !f.melee2 && f.melee !== 'atonebell' && (!oneHand(w1) || !oneHand(w2)) && !def.kw.includes('ignoreOffhandWeapon')) errs.push(`${def.n} : 2 armes de mêlée = deux armes à 1 main`);
    const sh = x.shield !== 'none' ? x.shield : '';
    // Mains (v1.1, p. 33-36) : STRONG manie une arme de mêlée à 2 mains comme à 1 main, sauf CUMBERSOME ; la baïonnette ne compte pas parmi les armes de mêlée
    const kwOf = w => w ? (w.kw || []) : [], isBayonet = id => /bayonet/i.test(id || '') || /baïonnette|bayonet/i.test(WEAPONS[id]?.n || '');
    const twoHanded = w => !!w && w.hands === 2 && !((strong || reiver) && !kwOf(w).includes('cumbersome'));
    const wr = WEAPONS[x.ranged], wr2 = WEAPONS[e.ranged2], freeMelee = isSaint || f.melee2 || f.melee === 'atonebell' || def.kw.includes('ignoreOffhandWeapon');
    if(sh && twoHanded(w1) && !kwOf(w1).includes('shieldCombo')) errs.push(`${def.n} : bouclier impossible avec ${w1.n}`);
    if(sh && wr && wr.hands === 2 && !kwOf(wr).includes('shieldCombo') && !f.ranged && !f.shield) errs.push(`${def.n} : bouclier impossible avec ${wr.n} (arme à 2 mains sans Shield Combo)`);
    if(sh === 'heavyballistic' && !['machine', 'celtic'].includes(x.armour)) errs.push(`${def.n} : Heavy Ballistic Shield réservé aux modèles en Machine Armour`);
    if(sh && wr2) errs.push(`${def.n} : bouclier + 2 armes à distance impossible`);
    if(sh && w2 && !freeMelee && !isBayonet(x.melee1) && !isBayonet(x.melee2)) errs.push(`${def.n} : bouclier + 2 armes de mêlée impossible`);
    if(w1 && w2 && !freeMelee && !isBayonet(x.melee1) && !isBayonet(x.melee2) && (twoHanded(w1) || twoHanded(w2))) errs.push(`${def.n} : une arme de mêlée à 2 mains exclut une autre arme de mêlée`);
    if(!strong){ const hv = [x.ranged, e.ranged2, x.melee1, x.melee2, e.melee3, x.gren].filter(id => id && WEAPONS[id] && (WEAPONS[id].kw || []).includes('heavy')); const heavy = hv.length - (drill && hv.some(id => WEAPONS[id].t === 'm') ? 1 : 0); if(heavy > 1) errs.push(`${def.n} : un seul objet Lourd`); }
    // HELD (v1.1, p. 26) : chaque objet tenu occupe une main ; le reste ne peut être qu'une arme à 1 main ou un bouclier, jamais d'arme à 2 mains (grenades permises)
    const held = [...x.equip].filter(id => (findItem(S.fid, 'equip', id)?.kw || []).includes('held')).length;
    if(held){
      const inHand = [x.ranged, e.ranged2, x.melee1, x.melee2].filter(id => id && id !== 'unarmed' && WEAPONS[id] && !isBayonet(id));
      if(inHand.some(id => WEAPONS[id].hands === 2)) errs.push(`${def.n} : objet tenu (HELD) incompatible avec une arme à 2 mains`);
      else if(inHand.length + (sh ? 1 : 0) > (held >= 2 ? 0 : 1)) errs.push(`${def.n} : objet tenu (HELD) : une seule arme à 1 main ou un bouclier`);
    }
    if((e.eq || []).some(id => /martyrdom pills/i.test(findItem(S.fid, 'equip', id)?.n || '')) && def.base > 32) errs.push(`${def.n} : Martyrdom Pills réservées aux socles de 32 mm au plus`);
    if(e.ft) (counts['ft' + e.ft] = (counts['ft' + e.ft] || 0) + 1);
  });
  const demonic = S.roster.filter(e => { const d = unitDef(S.fid, e.t); return d && d.kw.includes('demonic'); }).length;
  buildable(S.fid).forEach(d => { const c = counts[d.id] || 0; const mx = d.maxByDemonic ? Math.max(0,demonic-(S.fid==='fc_courtofthesevenheadedserpent_fv_cathedraofpride'?1:0)) : (d.n === 'Artillery Witch' && (S.budget || BUDGET) >= 1000 ? Math.max(d.max, 2) : d.max); if(c < d.min) errs.push(`${d.n} : minimum ${d.min}`); if(c > mx) errs.push(`${d.n} : maximum ${mx}${d.maxByDemonic ? ' (pas plus que de modèles Démoniaques)' : ''}`); });
  const gpCount = {}; S.roster.forEach(e => { const d = unitDef(S.fid, e.t); if(!d) return; const extra = (e.eq || []).some(id => /koraktor/.test(id)) ? 1 : 0; const n = (e.gp || []).filter(g => !(g === 'Burning Inferno' && d.n === 'Sorcerer')).length;   /* Burning Inferno inné : hors quota */
    const baseMax = (d.gmax || 0) + extra, blackHeartSlot = !baseMax && !extra && (e.gp || []).some(g => normName(g) === normName('Black Heart')), maxPowers = baseMax + (blackHeartSlot ? 1 : 0);
    if(n > maxPowers) errs.push(`${d.n} : ${n} pouvoirs goétiques (max ${maxPowers})`);
    (e.gp || []).forEach(g => { const p = (FACTIONS[S.fid].goetic || []).find(q => q.n === g); if(!p){ errs.push(`${d.n} : pouvoir « ${g} » indisponible`); return; } if(!goeticFor(S.fid, d).some(q => q.n === g) && !extra) errs.push(`${d.n} : « ${g} » non autorisé`); gpCount[g] = (gpCount[g] || 0) + 1; if(p.lim && gpCount[g] > p.lim) errs.push(`${g} : limite ${p.lim}`); }); });
  mercsOf(S.fid).forEach(d => { if((counts[d.id] || 0) > d.max) errs.push(`${d.n} (mercenaire) : maximum ${d.max}`); });
  if(/hungeringthroneofgluttony/.test(S.fid)){ const n = S.roster.filter(e => /^(Hell Knight|Sin Eater of Gluttony)$/.test((unitDef(S.fid, e.t) || {}).n)).length; if(n > 3) errs.push(`Hell Knights et Sin Eaters of Gluttony : 3 au total (${n})`); }   // v1.1 : limite 0-3 partagée
  if(/court/.test(S.fid) && !/blackklismos/.test(S.fid) && !S.roster.some(e => /^(Praetor|Sorcerer)$/.test(e.t))) errs.push('Nobles of the Court : la bande doit inclure un Praetor ou un Sorcerer');
  if(typeof pilValidate === 'function') pilValidate(S, errs);
  if(typeof exValidate === 'function') exValidate(S, errs);
  if(typeof hungerValidate === 'function') hungerValidate(S, errs);
  if(typeof ironValidate === 'function') ironValidate(S, errs);
  if(typeof itemsValidate === 'function') itemsValidate(S, errs);
  if(typeof prideValidate==='function')prideValidate(S,errs);
  if(elite > 6) errs.push('Maximum 6 Élites');
  [...FT_LETTERS].forEach(k => { const c = counts['ft' + k]; if(c && c !== 2) errs.push(`Fireteam ${k} : doit contenir exactement 2 modèles`); });
  // Les Legionnaires restent dans le total des modèles pouvant recevoir l'amélioration (Raiders compris).
  const legion = S.roster.filter(e => e.leg).length, troopers = S.roster.filter(e => {
    const def = unitDef(S.fid, e.t);
    return def && def.up.some(u => /legionnaire/i.test(u.n));
  }).length;
  if(legion > Math.floor(troopers/2)) errs.push('Legionnaires : max la moitié des Troopers');
  total -= (typeof coldSteelDiscount === 'function' ? coldSteelDiscount(S) : 0);   // Cold Steel
  const bud = effBudget(S); if(total > bud) errs.push(`Budget dépassé (${total}/${bud})${budgetShift(S.fid) ? ' — Specialist Force : -' + budgetShift(S.fid) + ' ducats' : ''}`);
  if(MULTIPLAYER && SCN_CFG.id === 'looters' && S.roster.length < 2) errs.push('The Looters nécessite au moins 2 modèles pour partager avant-garde et réserve.');
  const gloryCap = (Number(GLORY_LIMIT) || 0) + (isPapal(S.fid) ? GLORY_CAP_PAPAL : 0);
  if(gloryCap > 0 && glory > gloryCap) errs.push(`Gloire dépassée (${glory}/${gloryCap})${isPapal(S.fid) ? ' — Specialist Force' : ''}`);
  if(!CAMPAIGN && !isPapal(S.fid)){   // v1.1 : objets de gloire de campagne réservés aux parties de campagne (les mercenaires restent permis)
    const camp = new Set(); S.roster.forEach(e => {
      ['ranged', 'ranged2', 'melee1', 'melee2', 'melee3', 'gren', 'armour', 'shield'].forEach(fld => { const id = e[fld]; if(!id) return; const it = findItem(S.fid, fld.replace(/\d/, ''), id); if(it && it.glory) camp.add(it.n); });
      (e.eq || []).forEach(id => { const it = findItem(S.fid, 'equip', id); if(it && it.glory) camp.add(it.n); });
    });
    if(camp.size) errs.push(`Objets de gloire de campagne (${[...camp].join(', ')}) : cochez « Partie de campagne »`);
  }
  S.roster.forEach(e => {   // Ducal Winged Armour (v1.1) : seulement pour un modèle qui a déjà Battlefield Title ou Knighthood
    const a = e.armour && findItem(S.fid, 'armour', e.armour); if(!a || a.n !== 'Ducal Winged Armour') return;
    if(!(e.eq || []).some(id => { const it = findItem(S.fid, 'equip', id); return it && /^(Battlefield Title|Knighthood)$/.test(it.n); })) errs.push(`${(unitDef(S.fid, e.t) || {}).n} : Ducal Winged Armour exige Battlefield Title ou Knighthood`);
  });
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
  const strong = kw.has('strong'); let heavy = false, drillFree = meleeDrill(def);
  [...ranged, ...melee, ...gren].forEach(w => { if(WEAPONS[w] && WEAPONS[w].kw.includes('heavy') && !strong && !neg.has('heavy')){ if(drillFree && WEAPONS[w].t === 'm'){ drillFree = false; return; } heavy = true; } });   // Assault Drill / Reiver Legacy : 1 arme de mêlée HEAVY ignorée
  const items = []; const itName = (cat, id) => { const it = id && findItem(fkey, cat, id); if(it) items.push(it.n); };
  itName('ranged', x.ranged); itName('ranged', e.ranged2); itName('melee', x.melee1); itName('melee', x.melee2); itName('melee', e.melee3); itName('gren', x.gren); itName('armour', x.armour); itName('shield', x.shield === 'none' ? '' : x.shield);
  x.equip.forEach(id => { const it = findItem(fkey, 'equip', id); if(it) items.push(it.n); else items.push(id); });
  const powers = new Set(); abNames.forEach(n => { if(/GOETIC \(/i.test(ABILITY_FULL[n] || '')) powers.add(pn(n)); });
  (e.gp || []).forEach(n => powers.add(pn(n)));
  if(def.n === 'Sorcerer' && /courtofthesevenheadedserpent/.test(fkey)) powers.add(pn('Burning Inferno'));   // v1.1 : inné
  const u = {
    items, powers, chooseMelee:alternativeMelee(x), sin:0, fly:def.fly, id, side, def, tid:def.id, name:def.n + (nameCount > 1 ? ' ' + nameCount : ''), cost:def.merc ? (def.glory || 3) * 40 : entryCost(fkey, e) + (def.glory || 0) * 40,
    x:0, y:0, r:Math.max(def.base, 20)/25.4/2, move:def.move, rD:def.r + (e.leg === 'r' ? 1 : 0), mD:def.m + (e.leg === 'm' ? 1 : 0), arm:def.arm, aMod:arm.mod, sMod:sh.mod,
    armourId:x.armour, kw, abil, ranged, melee, gren, eq:x.equip, neg, bulky:!!arm.bulky, heavy, strong, regen:0,
    blood:0, bless:0, down:false, dead:false, acted:false, toughUsed:false, ft:e.ft || '', fort:false, placed:false,
    used:{}, charged:false, fought:false, aim:0, standing:false, hevShot:false, legion:!!e.leg,
  };
  def.kw.forEach(k => { const m = /^regen(\d+)$/.exec(k); if(m) u.regen = +m[1]; });
  // Mots-clés portés par les objets (v1.1) : IMPERVIOUS (malus conservé contre Ignore Armour), BLOCK, LEADER (Troop Flag, bannières), BLESSED (X)
  const itemOf = (cat, id) => id && id !== 'none' ? findItem(fkey, cat, id) : null;
  const carried = [itemOf('armour', x.armour), itemOf('shield', x.shield), ...[...x.equip].map(id => itemOf('equip', id))].filter(Boolean);
  u.impervious = (itemOf('armour', x.armour)?.kw?.includes('impervious') ? arm.mod : 0) + (itemOf('shield', x.shield)?.kw?.includes('impervious') ? sh.mod : 0);
  if(carried.some(it => (it.kw || []).includes('block'))) u.blockItem = true;
  if(carried.some(it => (it.kw || []).includes('cover'))) u.coverKw = true;   // COVER (Heavy Ballistic Shield) : le modèle a toujours les modificateurs de couvert
  if(carried.some(it => (it.kw || []).includes('leader'))) u.flagLeader = true;
  u.blessedStart = carried.reduce((n, it) => n + ((it.kw || []).map(k => /^blessed(\d+)$/.exec(k)).find(Boolean)?.[1] | 0) + (/^holy relic$/i.test(it.n) ? 1 : 0), 0);
  if(typeof pilMakeUnit === 'function') pilMakeUnit(u, e);
  if(typeof exMakeUnit === 'function') exMakeUnit(u, e);
  if(hasP(u, 'Body of Gold')){ u.kw.add('golem'); u.kw.delete('tough'); }
  if(def.arm !== 0 && x.armour !== 'machine' && !ARMOURS[x.armour]?.replacesInnate) u.aMod = 0;      // armure déjà incluse dans le profil
  else if(x.armour === 'machine' || ARMOURS[x.armour]?.replacesInnate) u.arm = 0;
  if(typeof prideMakeUnit==='function')prideMakeUnit(u);
  return u;
}

// ================= Compositions types =================
const PRESET_NAMES = {
  "fc_cf_hereticnavalraiders_fv_drownedchoir":[
    ["Leviathal Chorus Chorister",{"melee1":"sblade","armour":"std"}],
    ["Drowned Chorister",{"ups":["Leviathan Bell"],"melee1":"sblade","shield":"trench"}],
    ["Drowned Chorister",{"melee1":"baxe","shield":"trench","armour":"std"}],
    ["Choir Wretched",{"melee1":"baxe"}],
    ["Choir Wretched",{"melee1":"baxe"}],
    ["Choir Wretched",{"melee1":"polearm","shield":"trench"}],
    ["Choir Wretched",{"melee1":"hammer"}],
    ["Choir Wretched",{"melee1":"knife"}],
    ["Heretic Raider",{"ups":["Heretic Legionnaire"],"ranged":"smg"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"ranged":"shotgun"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"gren":"gasg","ranged":"pistol"}]],
  "fc_courtofthesevenheadedserpent":[
    ["Praetor",{"melee1":"malebranche","gp":["Slavemaster","Raining Blood"]}],
    ["Sorcerer",{"gp":["Raining Blood"]}],
    ["Hell Knight",{"melee1":"torture"}],
    ["Hell Knight",{"ups":["Corpse Candles"],"melee1":"gsword"}],
    ["Yoke Fiend",{"ranged":"x_fiendbound_gattling_gun"}],
    ["Yoke Fiend",{"ranged":"x_fiendbound_gattling_gun"}],
    ["Yoke Fiend",{"melee1":"hammer","gren":"x_jaws_of_iron"}],
    ["Wretched",{"melee1":"polearm","ranged":"pistol"}]],
  "fc_hereticlegion_fv_knightsofavarice":[
    ["Heretic Priest of Mammon",{"ranged":"ashotgun","melee1":"sblade","armour":"machine"}],
    ["Heretic Chorister",{"melee1":"club","eq":["mountaineer kit","standard of mammon"],"armour":"tarnished"}],
    ["Anointed Heavy Infantry",{"ranged":"siegejez","melee1":"polearm"}],
    ["Anointed Heavy Infantry",{"ranged":"gasgl","melee1":"club"}],
    ["Artillery Witches of Mammon",{"armour":"std","shield":"trench"}]],
  "fc_cultoftheblackgrail_fv_dirgeofthegreathegemon":[
    ["Executor",{"armour":"std","melee1":"plague","ranged":"putrid"}],
    ["Plague Knight",{"armour":"std","ranged":"viscera"}],
    ["Bereaved",{"ranged":"viscera"}],
    ["Bereaved",{"ranged":"putrid"}],
    ["Bereaved",{"ranged":"putrid"}],
    ["Bereaved",{"ranged":"infested","gren":"gasg"}],
    ["Bereaved",{"ranged":"infested"}],
    ["Corpse Guard",{"shield":"trench","melee1":"club"}],
    ["Herald of Beelzebub",{"ranged":"infested"}]],
  "fc_cultoftheblackgrail_fv_thegreathunger":[
    ["Matagot Hag",{"ups":["Devouring Jaws"]}],
    ["Butcher Knight",{"ups":["Knight of Twin Cleavers"],"armour":"std","melee1":"sword","melee2":"sword"}],
    ["Dessicated Husk",{"melee1":"hammer"}],
    ["Gregori Gula",{}],
    ["Ravenous",{"ups":["Rotten Cutters"]}],
    ["Ravenous",{"ups":["Unending Starvation"]}],
    ["Ravenous",{"ups":["Papillal Hide"]}],
    ["Ravenous",{"ups":["Papillal Hide"]}],
    ["Ravenous",{"ups":["Papillal Hide"]}],
    ["Hounds of the Black Grail",{"ups":["Infested Carcasses"]}]],
  "fc_cf_hereticnavalraiders_fv_leviathanshoal":[
    ["Heretic Captain",{"melee1":"gsword","ranged":"pistol","gren":"gasg"}],
    ["Anointed Heretic Raiders",{"ups":["Elite"],"melee1":"sblade"}],
    ["Anointed Heretic Raiders",{"melee1":"baxe","shield":"trench"}],
    ["Anointed Heretic Raiders",{"melee1":"hammer"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"melee1":"baxe"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"melee1":"baxe"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"melee1":"sword"}],
    ["Heretic Raider",{"ups":["Heretic Legionnaire"],"melee1":"baxe","ranged":"pistol"}],
    ["Heretic Raider",{"melee1":"baxe","ranged":"shotgun","melee2":"sword"}]],
  "fc_cf_processionofthesacredaffliction_fv_theknightsofsaintlazarus":[
    ["Lazarist Prophet",{"melee1":"gsword","armour":"holyicon","eq":["medi kit"]}],
    ["Leper Knight",{"ups":["Zealot Strength"],"melee1":"sword","shield":"holyicon","armour":"std"}],
    ["Leper Knight",{"melee1":"gflail","armour":"std"}],
    ["Stigmatic Nun",{"melee1":"sword","ranged":"apistol"}],
    ["Stigmatic Nun",{"melee1":"gsword","gren":"warcross"}],
    ["Leper-Pilgrims",{"ups":["Wrath of God"],"melee1":"atank"}],
    ["Leper-Pilgrims",{"ups":["Zealot Strength"],"melee1":"hammer","melee2":"club","eq":["blessed millstone"]}],
    ["Leper-Pilgrims",{"ranged":"shotgun","melee1":"x_bayonet","armour":"ragged","melee2":"club"}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device","minenhelm"]}]],
  "fc_cf_processionofthesacredaffliction_fv_processionoftheblessedflock":[
    ["Lazarist Prophet",{"armour":"holyicon","melee1":"sword"}],
    ["Lazarist Castigator",{"melee1":"flail","armour":"std"}],
    ["Lazarist Castigator",{"melee1":"gflail"}],
    ["Lazarist Communicant of the Flock",{"melee1":"hammer"}],
    ["Lazarist Communicant of the Flock",{"melee1":"atank"}],
    ["Ecclesiastic Prisoner",{"ranged":"blunderbuss","shield":"trench"}],
    ["Ecclesiastic Prisoner",{"ranged":"musket","melee1":"flail"}],
    ["Ecclesiastic Prisoner",{"gren":"warcross","melee1":"flail"}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device"]}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device","minenhelm"]}]],
  "fc_trenchpilgrim_fv_warpilgimageofsaintmethodius":[
    ["War Prophet",{"ranged":"smg","armour":"std","eq":["iron capirote"]}],
    ["Anchorite Shrine (War Pilgrimage of Saint Methodius)",{"ranged":"autocannon","eq":["holy diesel engine"]}],
    ["Castigator",{"melee1":"flail","ranged":"pistol","eq":["iron capirote","medi kit"]}],
    ["Stigmatic Nun (War Pilgrimage of Saint Methodius)",{"armour":"std","melee1":"sword","gren":"warcross"}],
    ["Trench Pilgrim",{"ups":["Zealot Strength"],"ranged":"mg","melee1":"club","eq":["iron capirote"]}],
    ["Trench Pilgrim",{"ranged":"bolt","melee1":"x_bayonet","melee2":"club","eq":["iron capirote"]}],
    ["Trench Pilgrim",{"ranged":"shotgun","melee1":"x_bayonet","eq":["iron capirote"]}]],
  "fc_trenchpilgrim_fv_cavalcadeofthetenthplague":[
    ["War Prophet (Cavalcade of the Tenth Plague)",{"melee1":"hammer","armour":"std","eq":["iron capirote","sacrificial lamb"]}],
    ["Castigator",{"ups":["Zealot Strength"],"melee1":"hammer","ranged":"pistol","eq":["iron capirote","sacrificial lamb"]}],
    ["Anchorite Shrine",{}],
    ["Stigmatic Nun",{"melee1":"sword","ranged":"pistol","eq":["sacrificial lamb"]}],
    ["Stigmatic Nun",{"melee1":"sword","gren":"warcross"}],
    ["Trench Pilgrim",{"ups":["Zealot Strength"],"ranged":"punt","eq":["iron capirote"]}],
    ["Trench Pilgrim",{"ranged":"shotgun","eq":["iron capirote","sacrificial lamb"]}],
    ["Trench Pilgrim",{"ranged":"bolt","eq":["iron capirote"]}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device"]}]],
  "fc_ironsultanate":[
    ["Yüzbaşı Captain",{"melee1":"halberdgun","armour":"reinf"}],
    ["Jabirean Alchemist",{"ranged":"jezzail","gren":"inc","armour":"std"}],
    ["Janissary",{"ranged":"siegejez","melee1":"sword","eq":["combat helmet"]}],
    ["Janissary",{"melee1":"hammer","gren":"frag","eq":["combat helmet"]}],
    ["Lion of Jabir",{"ups":["Fierce and Brave"]}],
    ["Sultanate Sapper",{"ranged":"alaybozan"}],
    ["Azeb",{"ups":["Skirmisher"],"ranged":"jezzail","eq":["alchemical ammunition"]}],
    ["Azeb",{"ups":["Skirmisher"],"ranged":"jezzail","eq":["alchemical ammunition"]}],
    ["Azeb",{"ranged":"jezzail","eq":["alchemical ammunition"]}],
    ["Azeb",{"ranged":"flame"}]],
  "fc_ironsultanate_fv_fidaiofalamut":[
    ["Master Assassin",{"ups":["Thunderbolt of Alamut"],"melee1":"khanjar","armour":"std"}],
    ["Sultanate Assassin",{"ups":["Mirage of Time"],"ranged":"bowalamut"}],
    ["Sultanate Assassin",{"ups":["Secret Paths"],"melee1":"assdagger"}],
    ["Dervish",{"melee1":"sword","melee2":"sword"}],
    ["Dervish",{"melee1":"sword","ranged":"pistol"}],
    ["Assassin Acolyte",{"ups":["Infiltrator"],"ranged":"jezzail"}],
    ["Assassin Acolyte",{"ups":["Infiltrator"],"ranged":"jezzail"}],
    ["Assassin Acolyte",{"ups":["Infiltrator"],"ranged":"shotgun"}],
    ["Assassin Acolyte",{"ranged":"jezzail","melee1":"knife"}]],
  "fc_ironsultanate_fv_houseofwisdom":[
    ["Jabirean Alchemist",{"ups":["Philosophy Poetry and Theology"],"ranged":"jezzail","gren":"inc","armour":"std","eq":["elixer of al khidr"]}],
    ["Jabirean Alchemist",{"ups":["Medicine"],"ranged":"pistol","melee1":"sword","armour":"std"}],
    ["Takwin Homunculus",{"ups":["Inhuman Strength","Human Hands"],"melee1":"hammer"}],
    ["Takwin Homunculus",{"ups":["Wings"]}],
    ["Lion of Jabir",{"ups":["Fierce and Brave"]}],
    ["Lion of Jabir",{}],
    ["Fāris",{"melee1":"halberdgun"}],
    ["Azeb",{"ups":["Kavass"],"melee1":"polearm","eq":["combat helmet"]}],
    ["Azeb",{"ups":["Kavass"],"melee1":"sword","shield":"trench","eq":["combat helmet"]}],
    ["Azeb",{"ranged":"ashotgun"}]],
  "fc_ironsultanate_fv_defendersoftheironwall":[
    ["Silahdar",{"ranged":"siegejez","armour":"std"}],
    ["Janissary Officer",{"ranged":"siegejez"}],
    ["Janissary Officer",{"ranged":"siegejez"}],
    ["Sultanate Grand Cannon",{}],
    ["Sultanate Sapper",{"ranged":"alaybozan"}],
    ["Sultanate Sapper",{"ranged":"alaybozan"}],
    ["Sultanate Sapper",{}],
    ["Azeb",{"ranged":"jezzail","eq":["alchemical ammunition"]}],
    ["Azeb",{"ranged":"jezzail","eq":["alchemical ammunition"]}],
    ["Sipahi Automaton Cavalry",{}]],
  "fc_hereticlegion":[
    ["Heretic Priest",{"ranged":"pistol","melee1":"sword","armour":"std"}],
    ["Heretic Chorister",{"melee1":"gsword"}],
    ["Death Commando",{"melee1":"claws","ranged":"spistol","gren":"gasg"}],
    ["Anointed Heavy Infantry",{"ranged":"hflame"}],
    ["Heretic Trooper",{"ups":["Heretic Legionnaire"],"ranged":"semi"}],
    ["Heretic Trooper",{"ranged":"bolt","melee1":"x_bayonet"}],
    ["Heretic Trooper",{"ranged":"shotgun","gren":"frag"}],
    ["Heretic Trooper",{"ranged":"bolt"}],
    ["Wretched",{"melee1":"club"}],
    ["Wretched",{"melee1":"knife"}]],
  "fc_hereticlegion_fv_trenchghosts":[
    ["Heretic Priest",{"armour":"tankpal","ranged":"gl"}],
    ["Barbed Wire Banshee",{"melee1":"hammer"}],
    ["Anointed Heavy Infantry (Trench Ghost)",{"melee1":"hammer"}],
    ["Heretic Trooper",{"armour":"sarcophagus"}],
    ["Heretic Trooper",{"armour":"sarcophagus"}],
    ["Heretic Trooper",{"ups":["Heretic Legionnaire"],"ranged":"bolt"}],
    ["Heretic Trooper",{"ranged":"shotgun"}],
    ["Heretic Trooper",{"ranged":"bolt"}],
    ["Death Commando",{"melee1":"sword","melee2":"knife","eq":["combat helmet"]}]],
  "fc_cf_hereticnavalraiders":[
    ["Heretic Captain",{"ranged":"smg","melee1":"baxe"}],
    ["Abyssal Commando",{"melee1":"claws","gren":"gasg"}],
    ["Sea Hag",{}],
    ["Anointed Heretic Raiders",{"melee1":"baxe","ranged":"shotgun"}],
    ["Heretic Raider",{"ups":["Heretic Legionnaire","Infiltrator"],"ranged":"smg"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"ranged":"shotgun","melee1":"baxe"}],
    ["Heretic Raider",{"ups":["Infiltrator"],"gren":"gasg","ranged":"pistol"}],
    ["Heretic Raider",{"ranged":"pistol"}],
    ["Raider's Wretched",{"melee1":"club"}]],
  "fc_cultoftheblackgrail":[
    ["Lord of Tumors",{"melee1":"beelzaxe"}],
    ["Plague Knight",{"ups":["Knight Companion of the Fly"],"armour":"std","melee1":"plague","shield":"blackgrail"}],
    ["Corpse Guard",{"ranged":"putrid"}],
    ["Corpse Guard",{"melee1":"plague","shield":"trench"}],
    ["Herald of Beelzebub",{"ups":["Maddening Buzz"],"ranged":"infested"}],
    ["Hounds of the Black Grail",{"ups":["Infested Carcasses"]}],
    ["Grail Thrall",{}],
    ["Grail Thrall",{}],
    ["Grail Thrall",{}],
    ["Grail Thrall",{}],
    ["Fly Thrall",{}],
    ["Fly Thrall",{}]],
  "fc_newantioch_fc_eirerangers":[
    ["Eire Lieutenant",{"ranged":"semi","melee1":"sword","armour":"std","eq":["combat helmet"]}],
    ["Eire Warrior Priest",{"ranged":"pistol","melee1":"club"}],
    ["Eire Warrior Priest",{"ranged":"shotgun"}],
    ["Shocktrooper",{"melee1":"gsword","ups":["Fianna","Berserker"]}],
    ["Shocktrooper",{"ranged":"shotgun","shield":"trench","melee1":"club","ups":["Fianna"]}],
    ["Combat Engineer",{"ranged":"shotgun","gren":"satchel","eq":["combat helmet"]}],
    ["Yeoman",{"ranged":"bolt","eq":["armour piercing bullets"],"gren":"frag"}],
    ["Yeoman",{"ranged":"bolt","eq":["armour piercing bullets"],"gren":"frag"}],
    ["Yeoman",{"ranged":"pistol","eq":["carnyx"]}],
    ["Yeoman",{"ranged":"bolt","melee1":"x_bayonet"}]],
  "fc_newantioch_fv_kingdomofalbaassaultdetatchment":[
    ["Highland Mechanized Infantry",{"ups":["Celtic Machine Armour"],"melee1":"lochaber","eq":["combat helmet"]}],
    ["Highland Lieutenant",{"armour":"reinf","melee1":"gsword","ranged":"pistol"}],
    ["Highland Shocktrooper",{"melee1":"gsword","ranged":"pistol"}],
    ["Highland Shocktrooper",{"melee1":"gsword","ranged":"pistol"}],
    ["Highland Shocktrooper",{"melee1":"gsword","ranged":"pistol"}],
    ["Highland Shocktrooper",{"melee1":"gsword","gren":"frag"}],
    ["Trench Cleric",{"melee1":"club"}],
    ["Yeoman",{"ranged":"pistol","eq":["bagpipes"]}],
    ["Yeoman",{"ranged":"bolt","eq":["dum dum bullets"]}],
    ["Yeoman",{"ranged":"bolt","eq":["dum dum bullets"]}],
    ["Yeoman",{"ranged":"bolt","eq":["dum dum bullets"]}]],
  "fc_newantioch_fc_stortruppenofthefreestateofprussia":[
    ["Lieutenant",{"ups":["Rapid Assault"],"ranged":"smg","armour":"std"}],
    ["Trench Cleric",{"ranged":"pistol","eq":["holy smoke"]}],
    ["Shocktrooper",{"ups":["Infiltrator","Rapid Assault"],"ranged":"smg","gren":"frag"}],
    ["Shocktrooper",{"ups":["Infiltrator","Rapid Assault"],"ranged":"smg","gren":"frag"}],
    ["Shocktrooper",{"ups":["Rapid Assault"],"melee1":"tanksplit","ranged":"apistol","eq":["combat helmet"]}],
    ["Shocktrooper",{"ups":["Rapid Assault"],"ranged":"apistol","melee1":"club","gren":"frag","eq":["combat helmet"]}],
    ["Shocktrooper",{"ups":["Rapid Assault"],"melee1":"club","gren":"frag"}],
    ["Yeoman",{"ranged":"bolt"}],
    ["Yeoman",{"ranged":"bolt"}]],
  "fc_newantioch_fv_expeditionaryforcedofabyssinia":[
    ["Lieutenant",{"ups":["Chewa"],"melee1":"shotel","eq":["anfarro warriors crown"],"ranged":"shotgun"}],
    ["Holy Warrior",{"ranged":"pistol"}],
    ["Shocktrooper",{"ups":["Chewa"],"melee1":"shotel","eq":["anfarro warriors crown"],"ranged":"pistol"}],
    ["Shocktrooper",{"ups":["Chewa"],"melee1":"shotel","ranged":"pistol"}],
    ["Shocktrooper",{"ups":["Chewa"],"melee1":"shotel"}],
    ["Combat Medic",{}],
    ["Abyssinian Mechanized Infantry",{"ranged":"hshotgun"}],
    ["Yeoman",{"ups":["Flanking"],"ranged":"shotgun"}],
    ["Yeoman",{"ups":["Flanking"],"ranged":"shotgun"}],
    ["Yeoman",{"ups":["Flanking"],"ranged":"shotgun"}],
    ["Yeoman",{"ups":["Flanking"],"ranged":"bolt","melee1":"x_bayonet"}]],
  "fc_trenchpilgrim":[
    ["War Prophet",{"ranged":"apistol","melee1":"sword","armour":"std","eq":["iron capirote"]}],
    ["Castigator",{"melee1":"flail","ranged":"pistol","eq":["iron capirote"]}],
    ["Anchorite Shrine",{}],
    ["Stigmatic Nun",{"melee1":"sword","ranged":"pistol"}],
    ["Stigmatic Nun",{"melee1":"sword","ranged":"pistol","gren":"warcross"}],
    ["Trench Pilgrim",{"ranged":"punt","melee1":"club","eq":["iron capirote"]}],
    ["Trench Pilgrim",{"ups":["Zealot Strength"],"melee1":"hammer","eq":["iron capirote"]}],
    ["Trench Pilgrim",{"ranged":"shotgun","melee1":"x_bayonet","gren":"molotov","eq":["iron capirote"]}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device"]}]],
  "fc_cf_processionofthesacredaffliction":[
    ["Lazarist Prophet",{"armour":"holyicon","shield":"holyicon","melee1":"sword"}],
    ["Lazarist Castigator",{"ups":["Wrath of God"],"melee1":"atank"}],
    ["Leper-Pilgrims",{"ups":["Zealot Strength"],"melee1":"atank"}],
    ["Leper-Pilgrims",{"ups":["Zealot Strength"],"melee1":"atank","ranged":"pistol"}],
    ["Leper-Pilgrims",{"melee1":"sword","shield":"holyicon","ranged":"pistol"}],
    ["Leper-Pilgrims",{"ranged":"shotgun","shield":"holyicon","gren":"molotov","melee1":"knife"}],
    ["Stigmatic Nun",{"melee1":"sword","shield":"holyicon"}],
    ["Stigmatic Nun",{"melee1":"sword","ranged":"pistol","gren":"warcross"}],
    ["Ecclesiastic Prisoner",{"eq":["martyrdom device"]}]],
  'fc_newantioch_fv_papalstatesinterventionforce':[
    ['Lector', {ranged:'apistol', melee1:'sword', armour:'std', shield:'trench', eq:[CRUCIFIX_ID, 'medi kit']}],
    ['Mechanized Heavy Infantry', {ranged:'mg', ups:['Machine Armour'], eq:['combat helmet']}],
    ['Sniper Priest', {ranged:'sniper', melee1:'knife'}],
    ['Shocktrooper', {ranged:'ashotgun', melee1:'x_bayonet', gren:'frag'}],
    ['Yeoman', {ranged:'bolt', melee1:'x_bayonet', gren:'frag'}], ['Yeoman', {ranged:'bolt', melee1:'x_bayonet'}],
    ['Witchburner', {}], ['Communicant Anti-Tank Hunter', {}]],
  'fc_newantioch':[['Lieutenant', {ranged:'semi', melee1:'sword', armour:'std'}], ['Trench Cleric', {ranged:'pistol', melee1:'club', eq:['medi kit']}], ['Sniper Priest', {ranged:'sniper', melee1:'knife'}],
    ['Mechanized Heavy Infantry', {ranged:'mg', eq:['combat helmet']}], ['Combat Engineer', {ranged:'shotgun', gren:'satchel', eq:['combat helmet']}], ['Shocktrooper', {melee1:'hammer', gren:'frag'}],
    ['Yeoman', {ranged:'shotgun', ups:['Infiltrator']}], ['Yeoman', {ranged:'bolt', melee1:'x_bayonet'}], ['Yeoman', {ranged:'bolt', melee1:'x_bayonet'}]],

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
  if(fkey==='fc_courtofthesevenheadedserpent_fv_cathedraofpride'){const bearer=roster.find(e=>unitDef(fkey,e.t).kw.includes('elite'));if(bearer)bearer.eq.push('troop flag');}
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
      // Les noms affichés peuvent être traduits ; comparer aussi les identifiants
      // pour reconnaître le Battlekit déjà inclus dans le profil.
      const fixedIds = {ranged:[fx.ranged], melee:[fx.melee, fx.melee2], gren:[fx.gren], armour:[fx.armour], shield:[fx.shield], equip:fx.equip || []};
      if((fixedIds[cat] || []).filter(Boolean).includes(it.id)) return;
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
