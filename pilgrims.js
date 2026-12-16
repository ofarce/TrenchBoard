'use strict';
// ===== Procession of the Sacred Affliction / Trench Pilgrims =====
// Capacités des Pilgrims, règles de variantes, équipement (Martyrdom Device, Millstones…), validations de composition.

const PIL_RX = /processionofthesacredaffliction|trenchpilgrim/;
const isPil = side => PIL_RX.test(SETUP[side].fid);
const pilVar = side => { const m = /_fv_(.*)$/.exec(SETUP[side].fid); return m ? m[1] : 'base'; };
const pilCF = side => /^fc_cf_/.test(SETUP[side].fid);
const isSacredAffliction = fid => /processionofthesacredaffliction/.test(fid || '');
const ZEALOT_STRENGTH_UNITS = new Set(['trench pilgrim', 'leper pilgrim', 'leper pilgrims', 'martyr penitent', 'martyr penitents', 'castigator', 'lazarist castigator', 'leper knight']);
const canTakeZealotStrength = name => ZEALOT_STRENGTH_UNITS.has(normName(name));
const hasAb = (u, n) => { if(!u._abn) u._abn = new Set(u.def.abilList.map(a => normName(a[0]))); return u._abn.has(normName(n)); };
const hasItem = (u, n) => (u.items || []).some(i => normName(i) === normName(n));
const kwAny = (u, rx) => [...u.kw].some(k => rx.test(k));
const PIL_CODED = new Set(['loudspeakers', 'laying on hands', 'gift of the sacrament', 'day of his wrath', 'enforced orthodoxy', 'whip of god', 'divine judgement', 'voice of god'].map(normName));
const PIL_PASSIVE_EQ = new Set(['Minenhelm']);

// ---------- Patchs de données (au chargement) ----------
(function pilPatch(){
  const WRATH = {n:'Wrath of God', c:15, lim:1, kws:['negateFear'], eqs:[], text:'Jamais de marqueur de sang, Negate Fear, ni arme à distance ni armure (bouclier possible), socle 32 mm. 1 seul par bande.'};
  const WRATH_ON = {fc_cf_processionofthesacredaffliction:['Leper-Pilgrims', 'Lazarist Castigator'], fc_cf_processionofthesacredaffliction_fv_theknightsofsaintlazarus:['Leper-Pilgrims'],
    fc_cf_processionofthesacredaffliction_fv_processionoftheblessedflock:['Lazarist Castigator'], fc_trenchpilgrim_fv_processionofthesacredaffliction:['Trench Pilgrim', 'Castigator']};
  for(const k in FACTIONS){
    if(!PIL_RX.test(k)) continue; const F = FACTIONS[k];
    if(isSacredAffliction(k))ownArm(F);
    (F.units || []).forEach(d => {
      // Blood of the Lamb (Cavalcade, v1.1) : jusqu'à 1 Stigmatic Nun peut avoir STRONG pour 5 ducats
      if(/cavalcadeofthetenthplague/.test(k) && d.n === 'Stigmatic Nun' && !d.up.some(u => u.n === 'Blood of the Lamb')) d.up.push({n:'Blood of the Lamb', c:5, lim:1, kws:['strong'], eqs:[], text:'La Stigmatic Nun gagne STRONG (1 seule par bande).'});
      // Stolen Communicants (Cavalcade, v1.1) : le Communicant est un Élite de la bande payé 5 gloire au lieu de ducats, pas un mercenaire ; son Battlekit se paie en ducats
      if(/cavalcadeofthetenthplague/.test(k) && d.n === 'Communicant' && d.merc) Object.assign(d, {merc:false, sec:'Elite', lock:[], cost:0, glory:5});
      if(/knightsofsaintlazarus/.test(k) && d.n === 'Leper Knight' && !d.up.some(u => u.n === 'Zealot Strength')) d.up.push({n:'Zealot Strength', c:5, lim:3, kws:['strong'], eqs:[], text:'Le modèle gagne Strong.'});
      const seen = new Set();
      d.up = (d.up || []).filter(x => { if(/Res+ur+ection/i.test(x.n) || seen.has(x.n)) return false; seen.add(x.n); if(x.n === 'Zealot Strength' && !x.kws.includes('strong')) x.kws = [...x.kws, 'strong']; return true; });   // la résurrection en Martyr Penitent est une règle de campagne
      if(isSacredAffliction(k)){
        // Les Castigators et Lazarist Castigators sont également éligibles dans cette bande.
        d.up=d.up.filter(x=>x.n!=='Zealot Strength'||canTakeZealotStrength(d.n));
        d.up.filter(x=>x.n==='Zealot Strength').forEach(x=>x.lim=3);
        if(/^Ecclesiastic Prisoner(?: \(Sacred Affliction\))?$/.test(d.n))d.fixed.equip=(d.fixed.equip||[]).filter(id=>normName(id)!=='iron capirote');
      }
      if((WRATH_ON[k] || []).includes(d.n) && !d.up.some(x => x.n === 'Wrath of God')) d.up.push(Object.assign({}, WRATH));
    });
    if(isSacredAffliction(k))(F.arm.ranged||[]).filter(i=>/punt gun/i.test(i.n)).forEach(i=>i.lim=1);
    ['equip'].forEach(c => (F.arm[c] || []).forEach(i => { if(i.n === 'Blessed Millstone' && i.only && !i.only.includes('Leper-Pilgrims')) i.only = [...i.only, 'Leper-Pilgrims']; }));   // les Leper-Pilgrims sont les Trench Pilgrims de cette bande
    (F.units || []).filter(d => /^Anchorite Shrine \(War Pilgrimage/.test(d.n)).forEach(d => {   // Anchorite Armoury : armes et Battlekit réservés aux Shrines
      d.allowCat = d.allowCat || {};
      ['ranged', 'equip'].forEach(c => { d.allowCat[c] = new Set((F.arm[c] || []).filter(i => i.only && i.only.includes(d.n)).map(i => normName(i.n))); });
    });
    if(/knightsofsaintlazarus/.test(k) && F.arm && F.arm.ranged) F.arm.ranged = F.arm.ranged.filter(i => !i.glory && i.c <= 15);   // Blessed Armoury
  }
  // Textes de capacités manquants
  const TXT = {
    'Loudspeakers':'Action (jet risqué +2D). Réussite : tous les alliés à 8\'\' avancent jusqu\'à 3\'\' vers l\'ennemi visible le plus proche (peuvent charger).',
    'Laying On Hands':'Action (jet de réussite). Réussite : retire 1 marqueur de sang d\'un allié à 6\'\' (3 si critique), le Prophète peut se soigner.',
    'Gift of the Sacrament':'Action (jet de réussite). Retire 1 marqueur de sang ou d\'infection d\'un allié à 6\'\' (3 si critique), soi-même inclus.',
    'Memento Mori':'La première fois que le Prophète est Hors de combat, c\'est traité comme Sans effet. Pas de TOUGH.',
    'Day of His Wrath':'Action (jet risqué). Réussite : blessure IGNORE ARMOUR sur un ennemi à 3\'\' ; critique : +1 dé de blessure.',
    'Enforced Orthodoxy':'Action (jet risqué +1D). Réussite : tous les alliés à terre à 8\'\' se relèvent sans coût de mouvement.',
    'Whip of God':'Une attaque de mêlée peut viser un allié à 1\'\'. S\'il est mis Hors de combat, mets un D6 de côté : +1 dé au prochain test de moral.',
    'Pilgrim Bodyguard':'Un PILGRIM allié à 1\'\' du Communicant touché par une attaque (hors BLAST) : le Communicant encaisse la blessure à sa place.',
    'Awaited':'Un prisonnier tué par son Martyrdom Device ne compte pas dans les pertes pour le moral.',
    'Mad Dash':'+1D au jet risqué de Dash du prisonnier.',
    'Feeble Flailing':'Le prisonnier peut attaquer sans arme avec -1D.',
    'Agile':'+1D aux jets risqués de la Nonne (Grimper, Sauter, Charge plongeante, Dash).',
    'Blessed Stigmata':'Chaque marqueur de sang retiré par REGENERATE donne 1 marqueur de bénédiction à la Nonne.',
    'Broken on the Wheel':'Avant le déploiement, un Trench Pilgrim / Prisonnier est sacrifié : le Shrine a Armure 0, sans Tough/Negate Shrapnel, Down = touche légère, premier Hors de combat annulé ; ensuite profil normal.',
    'Symphony of Slaughter':'Le Shrine attaque avec la Catherine Wheel puis la Bonebreaker Mace (main faible).',
    'Divine Judgement':'Action : attaque à distance de 18\'\' sans ligne de vue (FIRE, IGNORE COVER, IGNORE LONG RANGE) ; un Hors de combat devient À terre.',
    'Dignified Conduct':'Ne peut pas faire de Dash.',
    'Iron Fists':'Attaque de mêlée sans arme avec CLEAVE 2 ; main faible pour la seconde attaque.',
    'Faithful Followers':'Quand tu actives un modèle à 1\'\' du Moine, tu peux activer aussi le Moine (actions dans l\'ordre voulu).',
    'Lightning Speed':'La Polearm de l\'Observer a CLEAVE 2.',
    'Temporal Fuge':'-1D aux attaques qui ciblent l\'Observer.',
    'Eye of God':'Relance possible des jets ratés ; si un dé relancé fait 1 : échec, l\'Observer est à terre et son activation s\'arrête.',
    'Voice of God':'Action (jet risqué). Réussite : choisis un modèle (ami ou ennemi) non activé : l\'activation de l\'Observer s\'arrête, celle de l\'autre commence.',
    'Knightly Code':'Quand le Leper-Knight met un ennemi H.d.C. en mêlée : retire 1 marqueur de sang à lui ou à un allié à 3\'\' (bénédiction si la victime est ELITE).',
    'Minenhelm Slam':'Un prisonnier avec Minenhelm peut attaquer au corps à corps sans arme.',
    'Finish the Fallen':'+1 dé de blessure en mêlée contre une cible à terre (pas BLACK GRAIL/DEMONIC).',
    'Expert Medic':'+2D au jet risqué du Medi-Kit.',
    'Slow':'Mouvement de 3\'\' (Infantry) pour le Dash.',
  };
  for(const n in TXT){ if(typeof ABILITY_FULL !== 'undefined' && !ABILITY_FULL[n]) ABILITY_FULL[n] = TXT[n]; }
})();
// Armes particulières
WEAPONS.ironfists = {n:'Poings de fer', t:'m', hands:0, kw:[], cleave:2, cleaveOff:true};
if(WEAPONS.polearm) WEAPONS.polearm_ls = Object.assign({}, WEAPONS.polearm, {n:'Arme d\'hast (Lightning Speed)', cleave:2});

// ---------- Règles de bande ----------
function pilMillstones(u){
  if(!u || u.def.merc || !isSacredAffliction(SETUP[u.side].fid)) return false;
  return !/^Ecclesiastic Prisoner(?: \(Sacred Affliction\))?$/.test(u.def.n);
}
function pilLugOK(fid, rangedId){   // Bayonet Flamethrowers
  const w = WEAPONS[rangedId]; return /^fc_cf_processionofthesacredaffliction/.test(fid) && !!w && w.kw.includes('flamethrower');
}
const pilCanRetreat = u => !(isPil(u.side) && pilVar(u.side) === 'theknightsofsaintlazarus');   // Sacred Code

function pilMakeUnit(u, e){
  u.ups = e.ups || [];
  if(u.ups.includes('Zealot Strength') || u.ups.includes('Wrath of God')) u.r = Math.max(u.r, 32/25.4/2);
  if(u.ups.includes('Wrath of God')){ u.wrath = true; u.kw.add('negateFear'); }
  if(hasItem(u, 'Blessed Millstone')){ u.millstone = true; u.move = Math.max(1, u.move - 1); }
  if(hasItem(u, 'Sacred Geometry')) u.rD += 1;
  if(hasAb(u, 'Iron Fists') && u.melee.length === 1 && u.melee[0] === 'unarmed') u.melee = ['ironfists'];
  if(hasAb(u, 'Lightning Speed') && WEAPONS.polearm_ls) u.melee = u.melee.map(id => id === 'polearm' ? 'polearm_ls' : id);
  if(/^Mendelist Ammo Monk/.test(u.def.n)) u.noAtk = true;
  if(/^Anchorite Shrine/.test(u.def.n) && u.ranged.length) u.melee = u.melee.filter(id => !(WEAPONS[id] && /Catherine Wheel/i.test(WEAPONS[id].n)));   // la Catherine Wheel est remplacée par l'arme à distance
}

// ---------- Hooks du moteur ----------
function pilPreRoll(u){
  const r = {risky:false, notes:[]};
  if(u.noGuide && G.cur === u){ r.risky = true; r.notes.push('Guidance : sans Castigator à 6\'\''); }
  return r;
}
async function pilReroll(u, mod, o, r, res){
  if(!hasAb(u, 'Eye of God') || res !== 'fail' || o.noReroll) return null;
  if(!isAI(u.side)){ const y = await askFor(u.side,'Eye of God', [{label:'Relancer', value:1}, {label:'Garder l\'échec', value:0}], 'Relance : si un dé relancé fait 1, l\'échec est maintenu, l\'Observer tombe et son activation s\'arrête.'); if(!y) return null; }
  const r2 = roll2(mod); const res2 = r2.total >= 12 ? 'crit' : r2.total >= 7 ? 'success' : 'fail';
  log(`${ulabel(u)} Eye of God : relance ${diceHTML(r2)} = ${r2.total}`);
  if(r2.dice.includes(1)){ log(`<b class="fail">Un dé fait 1 : l'Observer tombe !</b>`); u.down = true; fx(u.x, u.y, 'À terre', '#fa4'); return {r:r2, res:'fail', fell:true}; }
  return {r:r2, res:res2};
}
async function pilTalisman(u){   // Blessed Icon : une fois par partie, un échec risqué ne met pas fin à l'activation
  const trinket = hasItem(u, 'Unholy Trinket');   // Unholy Trinket (Court) : même Talisman
  if(!(hasItem(u, 'Blessed Icon') || trinket) || u.talismanUsed) return false;
  u.talismanUsed = true; log(`<b>${u.name}</b> brandit son ${trinket ? 'Unholy Trinket' : 'Blessed Icon'} : l'activation continue.`); fx(u.x, u.y, 'Talisman', '#ffd'); return true;
}
async function pilBlood(src, t, n){
  if(t.wrath){ log(`<small>${t.name} (Wrath of God) ne reçoit jamais de marqueur de sang.</small>`); return 0; }
  if(t.lamb && n > 0){ t.lamb = false; n--; log(`<small>Sacrificial Lamb : le premier marqueur de sang de ${t.name} est ignoré.</small>`); }
  return n;
}
function pilInjD(att, t, w, o, notes){
  let v = 0;
  if(o.melee && t.down){
    if(pilMillstones(att)){ v += att.millstone ? 2 : 1; notes.push(att.millstone ? 'Blessed Millstone +2' : 'Punishing Millstones +1'); }
    if(hasAb(att, 'Finish the Fallen') && !kwAny(t, /^(blackGrail|demonic)$/i)){ v += 1; notes.push('Finish the Fallen +1'); }
  }
  if(t.pills){ v -= 1; notes.push('Martyrdom Pills -1'); }
  return v;
}
async function pilPostInjury(t, out){
  if(t.wheel){
    if(out === 'down'){ out = 'minor'; log(`<small>${t.name} : la victime sur la roue encaisse (À terre → touche légère).</small>`); }
    else if(out === 'ooa'){
      t.wheel = false; t.blood = 0; t.arm = -3; t.neg.add('shrapnel'); t.kw.add('tough'); out = 'none';
      log(`<b>La victime de ${t.name} expire : le Shrine retrouve son armure (-3), Tough et Negate Shrapnel.</b>`); fx(t.x, t.y, 'Roue brisée', '#fa4');
    }
  }
  if(out === 'ooa' && hasAb(t, 'Memento Mori') && !t.mementoUsed){ t.mementoUsed = true; out = 'none'; log(`<b>Memento Mori :</b> ${t.name} survit à un Hors de combat (Sans effet).`); fx(t.x, t.y, 'Memento Mori', '#ffd'); }
  return out;
}
async function pilAfterInjury(att, t, placed, out, w, o){
  if(!o.melee || !att || att.dead) return;
  if(!t.dead && hasItem(att, 'Penitent’s Phylactery') && kwAny(t, /^(heretic|theCourt|court|blackGrail)$/i)){ await giveBlood(att, t, 1); log(`<small>Penitent's Phylactery : +1 marqueur de sang sur ${t.name}.</small>`); }
  if(t.dead && att.side !== t.side){
    if(att.millstone){ att.millstone = false; att.move += 2; log(`<b>${att.name} est libéré de sa Blessed Millstone</b> (Mvt +2'').`); }
    if(hasAb(att, 'Knightly Code')){
      if(t.kw.has('elite')){ gainBless(att); abilityFx('blessing',att,att); log(`${ulabel(att)} : Knightly Code → +1 bénédiction.`); }
      else { const c = [att, ...friends(att).filter(f => edge(att, f) <= 3)].filter(f => f.blood > 0).sort((a, b) => b.blood - a.blood)[0]; if(c){ c.blood--; abilityFx('heal',att,c); log(`${ulabel(att)} : Knightly Code → -1 sang sur ${ulabel(c)}.`); } }
    }
  }
}
// Pilgrim Bodyguard : un Communicant à 1'' encaisse la blessure
async function pilRedirect(att, v, w){
  if(v.dead) return v;
  const c = friends(v).filter(f => ((v.kw.has('pilgrim') && hasAb(f, 'Pilgrim Bodyguard')) || (v.kw.has('blackGrail') && hasAb(f, 'Black Grail Bodyguard'))) && !f.down && edge(f, v) <= 1)[0];
  if(!c) return v;
  let yes;
  if(isAI(v.side)) yes = c.blood < 4 && !c.down;
  else yes = await askFor(v.side,'Pilgrim Bodyguard', [{label:`${c.name} encaisse`, value:1}, {label:`${v.name} encaisse`, value:0}], `${v.name} est touché : ${c.name} (à 1'') peut prendre la blessure à sa place.`);
  if(!yes) return v;
  log(`<b>${c.name}</b> s'interpose et encaisse le coup destiné à ${v.name}.`); fx(c.x, c.y, 'Bodyguard', '#9cf'); return c;
}
function pilAttackMod(att, tgt, w, melee){   // modificateurs de dés d'attaque
  let v = 0; const m = [];
  if(hasAb(tgt, 'Temporal Fuge')){ v -= 1; m.push('Temporal Fuge -1D'); }
  if(melee && w === WEAPONS.unarmed && hasAb(att, 'Feeble Flailing') && !hasItem(att, 'Minenhelm')){   /* Minenhelm Slam (v1.1) : pas de malus */ v -= 1; m.push('Feeble Flailing -1D'); }
  return {v, m};
}
function pilDashBonus(u){
  let b = 0;
  if(hasAb(u, 'Mad Dash')) b++;
  if(hasAb(u, 'Agile')) b++;
  if(alive(u.side).some(f => (hasItem(f, 'Musical Instrument') || hasItem(f, 'Bells of Warding')) && (f === u || edge(u, f) <= 4))) b++;
  if(hasItem(u, 'Martyrdom Device') && !u.deviceUsed && alive(u.side).some(f => hasItem(f, 'Writ of Absolution') && edge(u, f) <= 8)) b++;   // Rhadamanthine Presence
  return b;
}
function mehteranDash(u){   // Mehterân (Janissaries, v1.1) : +1 dé de plus au Dash à 4″ d'un Musical Instrument ami
  return (hasAb(u, 'Mehterân') || (u.ups || []).includes('Janissary Veteran')) && alive(u.side).some(f => (f.items || []).includes('Musical Instrument') && (f === u || edge(u, f) <= 4)) ? 1 : 0;
}
function pilRegen(u, n){ if(n > 0 && hasAb(u, 'Blessed Stigmata')){ gainBless(u, n); log(`<small>Blessed Stigmata : ${u.name} gagne ${n} bénédiction(s).</small>`); } }
const pilMoraleBonus = s => { const n = G.players[s].whip || 0; G.players[s].whip = 0; return n; };

async function pilActivationStart(x){
  if(!isPil(x.side) && !hasAb(x, 'Dignified Conduct')) { /* capacités mercenaires seulement */ }
  x.slowDash = false;
  if(hasAb(x, 'Dignified Conduct')) x.used.dash = true;
  x.noGuide = false;
  if(isPil(x.side) && pilVar(x.side) === 'processionoftheblessedflock' && /^Lazarist Communicant/.test(x.def.n))
    x.noGuide = !friends(x).some(f => /^Lazarist Castigator/.test(f.def.n) && edge(x, f) <= 6);
  if(x.noGuide) log(`<small>Guidance : ${x.name} n'est pas à 6'' d'un Castigator → tous ses jets sont risqués.</small>`);
  // Wrathful Cherub Face : retraite forcée
  const ch = foes(x).find(s => hasItem(s, 'Wrathful Cherub Face') && !s.down && edge(s, x) <= 1);
  if(ch && !x.kw.has('fear') && !x.down && !x.standing && x.def.n){
    log(`${ulabel(x)} est sous l'emprise de <b>Wrathful Cherub Face</b> : retraite forcée.`);
    const R = reachOf(x, unitMove(x), 'retreat'); let bk = -1, bd = -1;
    for(let k = 0; k < GN*GN; k++) if(cellOK(x, R, k, unitMove(x), 'retreat')){ const [cx, cy] = cellXY(k); const d = Math.min(...foes(x).map(e => Math.hypot(cx - e.x, cy - e.y))); if(d > bd){ bd = d; bk = k; } }
    if(bk >= 0) await doMoveTo(x, bk, R, 'retreat');
  }
}
async function pilFollowers(u, set){   // Faithful Followers
  if(u.dead) return;
  const m = alive(u.side).find(f => f !== u && !f.acted && !f.down && !set.includes(f) && hasAb(f, 'Faithful Followers') && edge(u, f) <= 1);
  if(!m) return;
  let yes = true;
  if(!isAI(u.side)) yes = await askFor(u.side,'Faithful Followers', [{label:`Activer aussi ${m.name}`, value:1}, {label:'Non', value:0}], `${m.name} est à 1'' de ${u.name} : les deux modèles agissent ensemble, dans l'ordre voulu.`);
  if(yes) set.push(m);
}

// ---------- Début de partie / de tour ----------
async function pilGameStart(){
  for(const s of SETUP.keys()){
    if(!isPil(s)) continue;
    // Broken on the Wheel
    for(const sh of alive(s).filter(u => hasAb(u, 'Broken on the Wheel'))){
      const cand = alive(s).filter(u => (/^(Trench Pilgrim|Leper-Pilgrims|Ecclesiastic Prisoner)/.test(u.def.n)) && !u.wrath && u !== sh);
      if(!cand.length) continue;
      let v = null;
      if(isAI(s)) v = cand.sort((a, b) => a.cost - b.cost)[0];
      else { const i = await askFor(s,'Broken on the Wheel', [...cand.map((c, i) => ({label:`${c.name} (${c.cost})`, value:i + 1})), {label:'Personne', value:0}], `Sacrifier un pilier de la bande sur la roue de ${sh.name} ? (retiré définitivement de la partie)`); v = i ? cand[i - 1] : null; }
      if(!v) continue;
      v.dead = true; v.freed = true; sh.wheel = true; sh.arm = 0; sh.neg.delete('shrapnel'); sh.kw.delete('tough');
      log(`<b>${v.name}</b> est brisé sur la roue de ${ulabel(sh)} : le Shrine encaisse à sa place.`);
    }
    // Martyrdom Pills / Sacrificial Lamb
    for(const u of alive(s)){
      if(hasItem(u, 'Martyrdom Pills')){ const y = isAI(s) ? true : await askFor(s,'Martyrdom Pills', [{label:'Avaler', value:1}, {label:'Garder', value:0}], `${u.name} avale-t-il ses pilules ? (Negate Fear et -1 dé de blessure subie pour la partie)`); if(y){ u.pills = true; u.kw.add('negateFear'); log(`${ulabel(u)} avale ses Martyrdom Pills.`); } }
      if(hasItem(u, 'Sacrificial Lamb')){ const y = isAI(s) ? true : await askFor(s,'Sacrificial Lamb', [{label:'Sacrifier', value:1}, {label:'Garder', value:0}], `${u.name} sacrifie-t-il l'agneau ? (le premier marqueur de sang reçu est ignoré)`); if(y){ u.lamb = true; log(`${ulabel(u)} s'oint du sang de l'agneau.`); } }
    }
  }
}
async function pilTurnStart(){
  for(const s of SETUP.keys()){
    if(!isPil(s) || pilVar(s) !== 'cavalcadeofthetenthplague') continue;
    const l = alive(s); if(!l.length) continue;
    let t;
    if(isAI(s)) t = l.slice().sort((a, b) => (b.kw.has('elite') - a.kw.has('elite')) || b.cost - a.cost)[0];
    else { const i = await askFor(s,'Favour of the Lord', l.map((u, i) => ({label:u.name, value:i})), 'Début de tour : placez 1 marqueur de bénédiction sur un modèle de la bande.'); t = l[i]; }
    gainBless(t); log(`<b>Favour of the Lord :</b> ${ulabel(t)} reçoit une bénédiction.`); fx(t.x, t.y, '+✨', '#ffd');
  }
}

// ---------- Actions ----------
function pilSpecials(u){
  const out = [], add = (key, n, tip, used = false) => out.push({key, n, tip, used:used || !!u.used[key], coded:true});
  if(hasAb(u, 'Loudspeakers')) add('pl:loud', 'Loudspeakers', 'Jet risqué +2D. Réussite : tous les alliés à 8\'\' avancent de 3\'\' vers l\'ennemi visible le plus proche (peuvent ainsi charger).');
  if(hasAb(u, 'Laying On Hands')) add('pl:hands', 'Laying On Hands', 'Jet de réussite. Réussite : retire 1 marqueur de sang d\'un allié à 6\'\' (3 si critique) ; peut se soigner soi-même.');
  if(hasAb(u, 'Gift of the Sacrament')) add('pl:hands', 'Gift of the Sacrament', 'Jet de réussite. Réussite : retire 1 marqueur de sang d\'un allié à 6\'\' (3 si critique) ; peut se soigner soi-même.');
  if(hasAb(u, 'Day of His Wrath')) add('pl:wrath', 'Day of His Wrath', 'Jet risqué. Réussite : blessure IGNORE ARMOUR sur un ennemi à 3\'\' (+1 dé de blessure si critique).');
  if(hasAb(u, 'Enforced Orthodoxy')) add('pl:orth', 'Enforced Orthodoxy', 'Jet risqué +1D. Réussite : tous les alliés à terre à 8\'\' se relèvent sans coût de mouvement.');
  if(hasAb(u, 'Whip of God')) add('pl:whip', 'Whip of God (fouetter un allié)', 'Attaque de mêlée contre un allié à 1\'\'. Si l\'allié est mis H.d.C., +1 dé au prochain test de moral de la bande.', !!u.used.fight || !!u.shotNonAssault);
  if(hasAb(u, 'Divine Judgement')) add('pl:judge', 'Divine Judgement', 'Attaque à distance de 18\'\' sans ligne de vue (FIRE, IGNORE COVER, IGNORE LONG RANGE) ; un Hors de combat devient À terre.');
  if(hasAb(u, 'Voice of God')) add('pl:voice', 'Voice of God', 'Jet risqué. Réussite : un modèle (ami ou ennemi) non activé est activé immédiatement ; l\'activation de l\'Observer s\'arrête.');
  if(hasItem(u, 'Martyrdom Device') && !u.deviceUsed) add('pl:mart', 'Trigger Martyrdom Device', `Détonation : blessure sur tous les modèles à 3'' (+1 dé à 1'') amis et ennemis. Le prisonnier lance 4D6${hasItem(u, 'Minenhelm') ? ' (Minenhelm : il meurt automatiquement et +1 dé de blessure supplémentaire)' : ''}.`);
  if(hasItem(u, 'Writ of Absolution')) add('pl:writ', 'Words of Absolution', 'Jet de réussite. Réussite : un modèle à 8″ portant un Martyrdom Device inutilisé fait une action Detonate.', !!u.used['pl:writ'] || !alive(u.side).some(m => m !== u && hasItem(m, 'Martyrdom Device') && !m.deviceUsed && edge(u, m) <= 8));
  if(hasItem(u, 'Piston Legs')) add('pl:grind', 'Grind to Dust', 'Attaque de mêlée sans arme contre un ennemi à terre à 1\'\' dont le socle fait 32 mm ou moins.', !!u.used.fight);
  if(hasItem(u, 'Gas Censer')) add('pl:censer', 'Gas Censer (nuage)', 'À la place d\'un tir : tous les autres modèles à 6\'\' (amis et ennemis, sans ligne de vue) subissent une blessure de gaz. Recharge : fin d\'activation.', !!u.used.shoot);
  return out;
}
function stepToward(f, tx, ty, maxd, stopEdgeTarget){
  const st = getStatic(f.r); const a = Math.atan2(ty - f.y, tx - f.x); let x = f.x, y = f.y;
  for(let s = 0.25; s <= maxd + 1e-6; s += 0.25){
    const nx = f.x + Math.cos(a)*s, ny = f.y + Math.sin(a)*s;
    if(nx < f.r || ny < f.r || nx > BW - f.r || ny > BH - f.r || st.blocked[cellIdx(nx, ny)] || alive().some(o => o !== f && Math.hypot(nx - o.x, ny - o.y) < f.r + o.r)) break;
    x = nx; y = ny; if(stopEdgeTarget && Math.hypot(nx - stopEdgeTarget.x, ny - stopEdgeTarget.y) - f.r - stopEdgeTarget.r <= 0.1) break;
  }
  f.x = x; f.y = y;
}
async function doLoud(u){
  u.used['pl:loud'] = true; note(u, 'Loudspeakers');
  const res = await successRoll(u, {mod:2, risky:true, label:'Loudspeakers'}); if(res === 'fail') return;
  abilityFx('loud',u,u,{radius:8});
  for(const f of friends(u).filter(f => edge(u, f) <= 8 && !f.down)){
    const vis = foes(f).filter(e => hasLOS(f, e) && !isHidden(e)), pool = vis.length ? vis : foes(f); if(!pool.length) continue;
    const t = pool.sort((a, b) => edge(f, a) - edge(f, b))[0], before = edge(f, t);
    const ox=f.x,oy=f.y;stepToward(f, t.x, t.y, 3, t);abilityFx('loud', {x:ox,y:oy}, f);
    log(`${ulabel(f)} avance de ${(before - edge(f, t)).toFixed(1)}'' sur ordre de ${ulabel(u)}${edge(f, t) <= 1 ? ' <b>(charge)</b>' : ''}.`);
  }
}
async function pilHeal(u, key){
  u.used[key] = true; note(u, key === 'pl:hands' && hasAb(u, 'Gift of the Sacrament') ? 'Gift of the Sacrament' : 'Laying On Hands');
  const res = await successRoll(u, {label:hasAb(u, 'Gift of the Sacrament') ? 'Gift of the Sacrament' : 'Laying On Hands'}); if(res === 'fail') return;
  const n = res === 'crit' ? 3 : 1, tg = [u, ...friends(u).filter(f => edge(u, f) <= 6)].filter(f => f.blood > 0);
  if(!tg.length){ log('<small>Aucun marqueur de sang à retirer.</small>'); return; }
  const apply = async t => { const k = Math.min(n, t.blood); t.blood -= k; abilityFx('heal',u,t); log(`${ulabel(u)} soigne ${ulabel(t)} : -${k} marqueur(s) de sang.`); fx(t.x, t.y, '-🩸', '#8f8'); };
  if(isAI(u.side)) return apply(tg.sort((a, b) => b.blood - a.blood)[0]);
  G.mode = {type:'pick', hint:'Cliquez sur l\'allié à soigner (6\'\').', targets:tg, cb:apply};
}
async function pilDayOfWrath(u){
  u.used['pl:wrath'] = true; note(u, 'Day of His Wrath');
  const res = await successRoll(u, {risky:true, label:'Day of His Wrath'}); if(res === 'fail') return;
  const tg = foes(u).filter(e => edge(u, e) <= 3 && !isHidden(e)); if(!tg.length){ log('<small>Aucun ennemi à 3\'\'.</small>'); return; }
  const apply = async t => { abilityFx('wrath',u,t); await injuryRoll(u, t, {n:'Day of His Wrath', kw:['ignoreArmour'], injD:res === 'crit' ? 1 : 0, injM:0}, {}); };
  if(isAI(u.side)) return apply(tg.sort((a, b) => b.cost - a.cost)[0]);
  G.mode = {type:'pick', hint:'Cliquez sur l\'ennemi visé (3\'\').', targets:tg, cb:apply};
}
async function pilOrthodoxy(u){
  u.used['pl:orth'] = true; note(u, 'Enforced Orthodoxy');
  const res = await successRoll(u, {mod:1, risky:true, label:'Enforced Orthodoxy'}); if(res === 'fail') return;
  const dn = friends(u).filter(f => f.down && edge(u, f) <= 8);
  dn.forEach(f => { f.down = false; abilityFx('orthodoxy',u,f); fx(f.x, f.y, 'Debout', '#8f8'); log(`${ulabel(f)} se relève (Enforced Orthodoxy).`); });
  if(!dn.length) log('<small>Aucun allié à terre dans les 8\'\'.</small>');
}
async function pilWhip(u, t){
  u.used.fight = true; u.fought = true; u.fort = false; note(u, 'Whip of God : ' + t.name);
  log(`${ulabel(u)} fouette ${ulabel(t)} (Whip of God).`);
  abilityFx('whip',u,t);
  // v1.1 : on peut ajouter -1 dé de blessure à l'attaque contre l'allié
  const soft = isAI(u.side) ? true : await askFor(u.side, 'Whip of God', [{label:'-1 dé de blessure', value:true}, {label:'Attaque normale', value:false}], 'Ajouter -1 dé de blessure à cette attaque ?');
  u.whipSoft = !!soft; try { await resolveAttack(u, t, u.melee[0], {melee:true}); } finally { u.whipSoft = false; }
  if(t.dead){ G.players[u.side].whip = (G.players[u.side].whip || 0) + 1; log(`<small>Un D6 est mis de côté : +1 dé au prochain test de moral.</small>`); }
}
async function pilJudge(u){
  u.used['pl:judge'] = true; note(u, 'Divine Judgement');
  // v1.1 : attaque à distance de 18″, FIRE, IGNORE COVER, IGNORE LONG RANGE, sans ligne de vue ; un Hors de combat devient À terre
  const tg = foes(u).filter(e => edge(u, e) <= 18 && !isHidden(e));
  if(!tg.length){ log('<small>Divine Judgement : aucun ennemi à 18″.</small>'); return; }
  const apply = async t => { u.used.shoot = true; abilityFx('judgement',u,t); G.judgeDown = true; try { await resolveAttack(u, t, 'x_judgement', {}); } finally { G.judgeDown = false; } };
  if(isAI(u.side)) return apply(tg.sort((a, b) => b.cost - a.cost)[0]);
  G.mode = {type:'pick', hint:'Cliquez sur l\'ennemi jugé (18\'\', sans ligne de vue).', targets:tg, cb:apply};
}
async function pilVoice(u){
  u.used['pl:voice'] = true; note(u, 'Voice of God');
  const res = await successRoll(u, {risky:true, label:'Voice of God'}); if(res === 'fail') return;
  const tg = alive().filter(x => x !== u && !x.acted);
  if(!tg.length){ log('<small>Aucun modèle non activé.</small>'); return; }
  const apply = async t => { G.forced = t; abilityFx('voice',u,t); log(`${ulabel(u)} : Voice of God ! ${ulabel(t)} est activé immédiatement.`); endAct(); };
  if(isAI(u.side)) return apply(tg.filter(x => x.side === u.side).sort((a, b) => b.cost - a.cost)[0] || tg[0]);
  G.mode = {type:'pick', hint:'Cliquez sur le modèle (ami ou ennemi) qui sera activé.', targets:tg, cb:apply};
}
async function pilMartyrdom(u, remote = false){
  u.deviceUsed = true; u.used['pl:mart'] = true; note(u, 'Martyrdom Device');
  const mine = hasItem(u, 'Minenhelm');
  log(`<b>💥 ${u.name} déclenche son Martyrdom Device !</b>`); G.blastFx = {x:u.x, y:u.y, r:3, t:0};
  const vic = alive().filter(o => o !== u && edge(u, o) <= 3 && hasLOS(u, o));   // v1.1 : ligne de vue requise, attaque SHRAPNEL
  for(const o of vic){ if(o.dead) continue; const near = edge(u, o) <= 1; await injuryRoll(u, o, {n:'Martyrdom Device', kw:['shrapnel'], injD:(near ? 1 : 0) + (near && mine ? 1 : 0), injM:0}, {}); }
  if(mine){ u.dead = true; fx(u.x, u.y, '☠ Martyr', '#f44'); log(`<b class="ooa">☠ ${u.name} est tué (Minenhelm).</b>`); }
  else { const dice = [d6(), d6(), d6(), d6()], total = dice.reduce((a, b) => a + b, 0), out = injuryTable(total); log(`↳ Blessure ${ulabel(u)} : 4D6 = ${total} → <b class="${out}">${out}</b>`); await applyInjury(u, out, u); }
  if(u.dead && hasAb(u, 'Awaited')){ u.freed = true; log('<small>Awaited : ne compte pas dans les pertes pour le moral.</small>'); }
  if(!remote) endAct();   // Words of Absolution : la détonation à distance ne termine pas l'activation du porteur du Writ
}
async function pilGrind(u){
  const tg = touching(u).filter(t => t.down && t.r * 2 * 25.4 <= 32.5);
  if(!tg.length){ log('<small>Aucun ennemi à terre (socle ≤ 32 mm) au contact.</small>'); return; }
  u.used.fight = true; u.used['pl:grind'] = true; note(u, 'Grind to Dust'); await resolveAttack(u, tg[0], 'unarmed', {melee:true});
}
async function pilCenser(u){
  if(touching(u).length){ log('<small>Impossible au contact.</small>'); return; }
  u.used.shoot = true; u.used['pl:censer'] = true; note(u, 'Gas Censer');
  abilityFx('gas',u,u,{duration:1400});
  for(const o of alive().filter(o => o !== u && edge(u, o) <= 6)) if(!o.dead) await injuryRoll(u, o, {n:'Gas Censer', kw:['gas', 'ignoreArmour'], injD:0, injM:0}, {});
  log('<small>Gas Censer : rechargement, fin de l\'activation.</small>'); endAct();
}
async function pilRun(u, key){
  switch(key){
    case 'pl:loud': return doLoud(u);
    case 'pl:hands': return pilHeal(u, key);
    case 'pl:wrath': return pilDayOfWrath(u);
    case 'pl:orth': return pilOrthodoxy(u);
    case 'pl:whip': { const tg = friends(u).filter(f => edge(u, f) <= 1); if(!tg.length){ log('<small>Aucun allié à 1\'\'.</small>'); return; } G.mode = {type:'pick', hint:'Cliquez sur l\'allié à fouetter (1\'\').', targets:tg, cb:t => pilWhip(u, t)}; return; }
    case 'pl:judge': return pilJudge(u);
    case 'pl:voice': return pilVoice(u);
    case 'pl:mart': return pilMartyrdom(u);
    case 'pl:writ': { u.used['pl:writ'] = true; note(u, 'Words of Absolution'); const res = await successRoll(u, {label:'Words of Absolution'}); if(res === 'fail') return;
      const tg = alive(u.side).filter(m => m !== u && hasItem(m, 'Martyrdom Device') && !m.deviceUsed && edge(u, m) <= 8); if(!tg.length) return;
      const go = m => pilMartyrdom(m, true); if(isAI(u.side) || tg.length === 1) return go(tg[0]); G.mode = {type:'pick', hint:'Cliquez sur le porteur de Martyrdom Device à faire détoner (8″).', targets:tg, cb:go}; return; }
    case 'pl:grind': return pilGrind(u);
    case 'pl:censer': return pilCenser(u);
  }
}

// ---------- IA ----------
async function aiPil(u){
  if(u.dead || G.act.done) return;
  const en = foes(u), fr = friends(u), used = k => u.used[k];
  if(hasAb(u, 'Loudspeakers') && !used('pl:loud') && fr.filter(f => edge(u, f) <= 8 && !f.down).length >= 3 && Math.random() < .5){ await doLoud(u); if(G.act.done) return; }
  if((hasAb(u, 'Laying On Hands') || hasAb(u, 'Gift of the Sacrament')) && !used('pl:hands') && [u, ...fr.filter(f => edge(u, f) <= 6)].some(f => f.blood >= 2)){ await pilHeal(u, 'pl:hands'); if(G.act.done) return; }
  if(hasAb(u, 'Day of His Wrath') && !used('pl:wrath') && en.some(e => edge(u, e) <= 3)){ await pilDayOfWrath(u); if(G.act.done) return; }
  if(hasAb(u, 'Enforced Orthodoxy') && !used('pl:orth') && fr.some(f => f.down && edge(u, f) <= 8)){ await pilOrthodoxy(u); if(G.act.done) return; }
  if(hasAb(u, 'Divine Judgement') && !used('pl:judge') && en.length && Math.random() < .8){ await pilJudge(u); if(G.act.done) return; }
  if(hasItem(u, 'Martyrdom Device') && !u.deviceUsed){
    const near = en.filter(e => edge(u, e) <= 3), mates = fr.filter(f => edge(u, f) <= 3);
    if(near.length >= 2 && near.length > mates.length || (near.length >= 1 && touching(u).length && mates.length === 0 && u.blood >= 2)){ await pilMartyrdom(u); return; }
  }
  if(hasItem(u, 'Gas Censer') && !used('pl:censer') && !touching(u).length){
    const near = en.filter(e => edge(u, e) <= 6), mates = fr.filter(f => edge(u, f) <= 6);
    if(near.length >= 2 && mates.length === 0){ await pilCenser(u); return; }
  }
}

// ---------- Validation de composition ----------
function pilValidate(S, errs){
  const fid = S.fid; if(!PIL_RX.test(fid)) return;
  const F = FACTIONS[fid], v = /_fv_(.*)$/.exec(fid) ? /_fv_(.*)$/.exec(fid)[1] : 'base', cnt = {};
  const itemOf = (cat, id) => id && id !== 'none' ? findItem(fid, cat, id) : null;
  S.roster.forEach(e => {
    const def = unitDef(fid, e.t); if(!def) return; cnt[def.n] = (cnt[def.n] || 0) + 1;
    if((e.ups || []).includes('Wrath of God')){
      const kit=eff(fid,e);
      if(kit.ranged || e.ranged2) errs.push(`${def.n} : Wrath of God ne peut pas avoir d'arme à distance`);
      if(kit.armour && kit.armour !== 'none') errs.push(`${def.n} : Wrath of God ne peut pas porter d'armure`);
    }
    if(isSacredAffliction(fid)){
      const equipped=[...((def.fixed||{}).equip||[]),...(e.eq||[])].map(id=>normName(id.replace(/_/g,' ')));
      if(equipped.includes('iron capirote'))errs.push(`${def.n} : Iron Capirote interdit par Face Thy Fears`);
      const zealot=(e.ups||[]).includes('Zealot Strength');
      if(zealot&&!canTakeZealotStrength(def.n))errs.push(`${def.n} : Zealot Strength réservé aux Trench Pilgrims, Martyr-Penitents et Castigators`);
      if(zealot)cnt.__zealot=(cnt.__zealot||0)+1;
      const effective=eff(fid,e);
      const guns=[effective.ranged,e.ranged2].filter(Boolean).map(id=>WEAPONS[id]).filter(Boolean);
      if(guns.some(w=>/\bmachine gun\b/i.test(w.n)))errs.push(`${def.n} : Machine Guns interdites par Melee-Focused`);
      if([e.ranged,e.ranged2].filter(id=>id&&WEAPONS[id]&&/punt gun/i.test(WEAPONS[id].n)).length>1)errs.push('Punt Gun : limite de 1 par bande');
      if((e.ups||[]).includes('Wrath of God')&&!/^(Castigator|Lazarist Castigator|Trench Pilgrim|Leper-Pilgrims|Martyr-Penitent)s?$/.test(def.n))errs.push(`${def.n} : Wrath of God réservé au Castigator, Trench Pilgrim ou Martyr-Penitent`);
    }
    if(v === 'theknightsofsaintlazarus'){
      const r = itemOf('ranged', e.ranged); if(r && (r.glory || r.c > 15)) errs.push(`${def.n} : Blessed Armoury interdit ${r.n} (plus de 15 ducats)`);
      if(/^Leper Knight/.test(def.n) && (!e.armour || e.armour === 'none')) errs.push('Leper Knight : doit porter une armure (Knightly Order)');
    }
    if(v === 'warpilgimageofsaintmethodius' && /^Stigmatic Nun/.test(def.n)){
      const a = itemOf('armour', e.armour); if(!a || a.n !== 'Standard Armour') errs.push('Stigmatic Nun : Standard Armour obligatoire (Chaste Order)');
    }
    if(/^Anchorite Shrine/.test(def.n)){
      const n = (e.eq || []).filter(id => { const it = itemOf('equip', id); return it && it.only; }).length;
      if(n > 2) errs.push('Anchorite Shrine : 2 pièces de Battlekit d\'Anchorite maximum');
    }
  });
  if(isSacredAffliction(fid) && (cnt.__zealot||0)>3)errs.push('Zealot Strength : maximum 3 modèles éligibles (Trench Pilgrims, Martyr-Penitents ou Castigators)');
  if(v === 'processionoftheblessedflock'){
    const c = cnt['Lazarist Communicant of the Flock'] || 0, k = cnt['Lazarist Castigator'] || 0;
    if(k < Math.ceil(c/2)) errs.push(`Shepherds and Lambs : ${Math.ceil(c/2)} Lazarist Castigator(s) requis pour ${c} Communicant(s)`);
  }
}
