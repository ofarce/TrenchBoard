'use strict';
// ===== Correctifs de données et règles diverses : Red Brigade, Trench Moles (New Antioch), Fidai of Alamut =====

const isGhost = side => /trenchghosts/.test(SETUP[side].fid);
const isRB = side => /^fc_newantioch_fv_redbrigade/.test(SETUP[side].fid);
const isNA = fid => /^fc_newantioch/.test(fid) && !/prussia|eirerangers|papalstates/.test(fid);   // Far from Home : pas de Trench Moles chez les Papal States

(function exPatch(){
  // La sous-faction « Heretic Naval Raiders (Raiding Party) » de l'Heretic Legion est supprimée (on garde la bande Heretic Naval Raiders de base)
  // Sous-factions supprimées : Raiding Party (Heretic Legion) et Procession of the Sacred Affliction (Trench Pilgrims) — on garde les bandes de base
  ['fc_hereticlegion_fv_hereticnavalraidingparty', 'fc_trenchpilgrim_fv_processionofthesacredaffliction'].forEach(rp => { delete FACTIONS[rp]; const i = FACTION_ORDER.indexOf(rp); if(i >= 0) FACTION_ORDER.splice(i, 1); });
  for(const k in FACTIONS){
    const F = FACTIONS[k];
    if(/hereticnaval/.test(k)){
      ownArm(F);
      F.arm.melee = F.arm.melee.map(i => i.id === 'claws' ? Object.assign({}, i, {only:[...(i.only || []), 'Abyssal Commando']}) : i);
    }
    (F.units || []).filter(d => d.n === 'Herald of Beelzebub').forEach(d => {
      if(!d.up.some(u => u.n === 'Maddening Buzz')) d.up.push({n:'Maddening Buzz', c:10, lim:1, kws:[], eqs:[], text:'Maddening Buzzing : amélioration du Herald of Beelzebub.'});
    });
    (F.units || []).filter(d => d.n === 'Hounds of the Black Grail').forEach(d => {
      if(!d.up.some(u => u.n === 'Infested Carcasses')) d.up.push({n:'Infested Carcasses', c:5, kws:[], eqs:[], text:'Les attaques de mêlée gagnent Infection Markers.'});
    });
    // Le profil à 85 ducats inclut l'armure renforcée ; Machine Armour coûte +10.
    (F.units || []).filter(d => d.n === 'Mechanized Heavy Infantry').forEach(d => {
      if(!d.up.some(u => u.n === 'Machine Armour')) d.up.push({n:'Machine Armour', c:10, kws:[], eqs:['Machine Armour'], text:'Remplace Reinforced Armour par Machine Armour.'});
    });
    (F.units || []).filter(d => d.n === 'Highland Mechanized Infantry').forEach(d => {
      if(!d.up.some(u => u.n === 'Celtic Machine Armour')) d.up.push({n:'Celtic Machine Armour', c:10, kws:[], eqs:['Celtic Machine Armour'], text:'Remplace Reinforced Armour par Celtic Machine Armour.'});
    });
    // Le fusil du Yeoman est une option à 5 ducats, pas du Battlekit gratuit.
    (F.units || []).filter(d => d.n === 'Yeoman' && /reduced cost of 5/.test(d.bk || '')).forEach(d => {
      d.fixed = Object.assign({}, d.fixed); delete d.fixed.ranged;
      d.lock = d.lock.filter(c => c !== 'ranged');
      d.itemCosts = {ranged:{bolt:5}};
    });
    // La cloche obligatoire n'empêche pas le Communicant de porter une arme.
    (F.units || []).filter(d => d.n === 'Crimson Communicant').forEach(d => {
      d.lock = d.lock.filter(c => c !== 'melee');
    });
    // Trench Ghosts : Undead Horror (Fear, Negate Difficult Terrain, Negate Gas pour tous) ; Lost Souls (Anointed sans Infernal Brand)
    if(/trenchghosts/.test(k)) (F.units || []).forEach(d => { ['fear', 'negateDifficult', 'negateGas'].forEach(x => { if(!d.kw.includes(x)) d.kw.push(x); }); if(/^Anointed/.test(d.n) && d.fixed) d.fixed = Object.assign({}, d.fixed, {equip:(d.fixed.equip || []).filter(x => !/infernal_brand/.test(x))}); });
    // Dirge of the Great Hegemon : Hegemon's Will (Executor et Plague Knight)
    if(/dirgeofthegreathegemon/.test(k)) (F.units || []).filter(d => /^(Executor|Plague Knight)$/.test(d.n)).forEach(d => { if(!d.abilList.some(a => /Hegemon.s Will/.test(a[0]))) d.abilList.push(['Hegemon\'s Will', 'Command Bereaved ACTION : retire des marqueurs d\'infection d\'ennemis ; pour chacun, un Bereaved à 18\'\' exécute une commande (Move, Shoot, Charge ou Fight).']); });
    // Cult of the Black Grail : Plague Knight Ranks (Plague Knight et Executor) + armes d'autres armureries pour le Knight of the Rotten Cross
    if(/cultoftheblackgrail/.test(k)){
      (F.units || []).filter(d => /^(Executor|Plague Knight)$/.test(d.n)).forEach(d => { d.up = d.up || [];
        [{n:'Plague Almoner', c:10, lim:0, text:'If you convert an Injury Roll into a Bloodbath Roll for an attack made by this Plague Knight, the cost in Blood Markers and/or Infection Markers of the Bloodbath Roll is reduced by 1.'},
         {n:'Knight Companion of the Fly', c:5, lim:0, text:'Add +1 Dice to either the Ranged or the Melee Characteristic of this Plague Knight (applied automatically: Ranged if the model carries a Ranged Weapon, otherwise Melee).'},
         {n:'Knight of the Rotten Cross', c:5, lim:1, text:'Limit: 1. You can purchase 1 Ranged Weapon or 1 Melee Weapon from the New Antioch or Heretic Legions Armoury Tables for this model (stipulations of the Weapon apply). The Weapon cannot be sold or reallocated in the Quartermaster Step, but can be replaced if lost.'}]
          .forEach(u => { if(!d.up.some(x => x.n === u.n)) d.up.push(Object.assign({kws:[], eqs:[]}, u)); }); });
      ['fc_newantioch', 'fc_hereticlegion'].forEach(src => { const SRC = FACTIONS[src]; if(!SRC || !SRC.arm || !F.arm) return;
        ['ranged', 'melee'].forEach(c => (SRC.arm[c] || []).forEach(i => { if(i.glory || (F.arm[c] || []).some(x => x.id === i.id)) return; (F.arm[c] = F.arm[c] || []).push(Object.assign({}, i, {rc:true, tag:'Rotten Cross — armurerie ' + (src === 'fc_newantioch' ? 'New Antioch' : 'Heretic Legions')})); })); });
    }
    // Wretched : Battlekit de 10 ducats maximum
    (F.units || []).filter(d => /^(Wretched|Choir Wretched|Raider's Wretched)$/.test(d.n) && !d.maxItemCost && /up to 10/i.test(d.bk || '')).forEach(d => { d.maxItemCost = 10; });
    // Trench Moles : jusqu'à 2 Yeomen Infiltrator à +10 (3 si le coût du reste de la bande atteint 1000)
    if(isNA(k)) (F.units || []).filter(d => d.n === 'Yeoman').forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Infiltrator')) d.up.push({n:'Infiltrator', c:10, lim:3, kws:['infiltrator'], eqs:[], text:'Trench Mole : le modèle devient Infiltrator (2 maximum ; un 3e si le coût du reste de la bande atteint 1000 ducats).'}); });
    // Heretic Naval Raiders : Unseen Advance — l'amélioration Infiltrator est réservée aux modèles sans le mot-clé Elite
    if(/hereticnaval/.test(k)) (F.units || []).filter(d => d.kw.includes('elite')).forEach(d => { d.up = (d.up || []).filter(x => x.n !== 'Infiltrator'); });
    // Drowned Choir : Dread Harmony (Leviathal Chorus) ; Leviathan Shoal : un seul profil Anointed Heretic Raiders (0-4) dont 1 peut être Élite sans surcoût
    if(k === 'fc_cf_hereticnavalraiders_fv_drownedchoir'){ const lv = (F.units || []).find(d => d.n === 'Leviathal Chorus Chorister'); if(lv){ lv.abil.add('dread'); lv.abil.delete('hymns'); } }
    if(k === 'fc_cf_hereticnavalraiders_fv_leviathanshoal'){
      const an = (F.units || []).filter(d => d.n === 'Anointed Heretic Raiders'), base = an.find(d => !d.kw.includes('elite'));
      if(base && an.length > 1){ F.units = F.units.filter(d => d === base || d.n !== 'Anointed Heretic Raiders'); base.max = 4; base.up = base.up || []; if(!base.up.some(x => x.n === 'Elite')) base.up.push({n:'Elite', c:0, lim:1, kws:['elite'], eqs:[], text:'Only the Strong Survive : 1 seul Anointed Heretic Raider peut être recruté avec le mot-clé Elite, sans surcoût.', rule:true}); }
    }
    if(/kingdomofalba/.test(k)){
      ownArm(F);
      F.arm.armour = F.arm.armour.map(i => i.id === 'reinf' ? Object.assign({}, i, {only:[...(i.only || []), 'Highland Lieutenant', 'Highland Mechanized Infantry']}) : i);      // Highland Strength (v1.1) : les Shock Troopers remplacent Assault Drill par Reiver Legacy
      (F.units || []).filter(d => /Shocktrooper$/.test(d.n)).forEach(d => { d.abilList = d.abilList.map(a => /^Assault Drill/i.test(a[0]) ? ['Reiver Legacy', 'Ignore l’effet du mot-clé HEAVY pour 1 arme de mêlée et peut manier une arme de mêlée à 2 mains comme une arme à 1 main.'] : a); });
    }
    // Eire Rangers : Fianna (Shocktroopers uniquement), Berserker (Lieutenant ou Fianna), Light Infantry (pas de Greatsword pour le Mechanized Heavy Infantry)
    if(/eirerangers/.test(k)){
      ownArm(F);
      (F.units || []).forEach(d => { if(d.n !== 'Shocktrooper') d.up = (d.up || []).filter(x => x.n !== 'Fianna'); if(!/^(Eire Lieutenant|Shocktrooper)$/.test(d.n)) d.up = (d.up || []).filter(x => x.n !== 'Berserker'); });
      (F.arm.melee || []).filter(i => /Greatsword/i.test(i.n)).forEach(i => { i.not = [...(i.not || []), 'Mechanized Heavy Infantry']; });
    }
    // Stosstruppen of Prussia : Rapid Assault (Lieutenant et Shocktroopers), Forward Positions (Shocktroopers), Light Melee, Masters of the Grenade (dans exMakeUnit)
    if(/prussia/.test(k)){
      (F.units || []).forEach(d => { if(d.n !== 'Shocktrooper') d.up = (d.up || []).filter(x => x.n !== 'Infiltrator'); if(!/^(Lieutenant|Shocktrooper)$/.test(d.n)) d.up = (d.up || []).filter(x => x.n !== 'Rapid Assault'); });
      (F.units || []).filter(d => d.n === 'Shocktrooper').forEach(d => { d.abilList = d.abilList.filter(a => !/Assault Drill/i.test(a[0])); });
    }
    // Abyssinia : Vanguard Forces (Flanking à la place des Trench Moles), Warrior Nobles (Chewa : Shocktroopers et Élites)
    if(/expeditionaryforc/.test(k)) (F.units || []).forEach(d => {
      if(d.n === 'Yeoman') d.up = (d.up || []).filter(x => x.n !== 'Infiltrator').concat(d.up.some(x => x.n === 'Flanking') ? [] : [{n:'Flanking', c:5, lim:4, kws:[], eqs:[], text:'Vanguard Forces : déploiement normal ou au contact d’un bord, à plus de 8″ des ennemis (avant les Infiltrators, après les autres).', rule:true}]);
      if(!(d.n === 'Shocktrooper' || d.kw.includes('elite'))) d.up = (d.up || []).filter(x => x.n !== 'Chewa');
    });
    // Red Brigade : Loyal Hound (5, limite 2) — le chien peut former une Fireteam avec 1 modèle
    if(k === 'fc_newantioch_fv_redbrigade') (F.units || []).filter(d => /Dog$/.test(d.n)).forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Loyal Hound')) d.up.push({n:'Loyal Hound', c:5, lim:2, kws:[], eqs:[], text:'Le chien forme une Fireteam supplémentaire avec 1 modèle non-chien (qui paie aussi 5 ducats). Jusqu’à 2 Fireteams de ce type, en plus de celles de New Antioch.', rule:true}); });
    // Knights of Avarice : Corrupt Merchants, Preserve the Loot, Goetic Warlocks (mercenaires)
    if(k === 'fc_hereticlegion_fv_knightsofavarice'){
      ownArm(F);
      const bad = i => { const w = WEAPONS[i.id]; return !!(w && (w.kw || []).some(x => x === 'fire' || x === 'shrapnel')); };
      [['fc_newantioch', 'NA'], ['fc_ironsultanate', 'IS']].forEach(([fk, tag]) => { const SRC = FACTIONS[fk]; if(!SRC) return;
        for(const c in SRC.arm) SRC.arm[c].forEach(i => { if(i.glory || (F.arm[c] || []).some(x => x.id === i.id)) return; (F.arm[c] = F.arm[c] || []).push(Object.assign({}, i, {corrupt:tag, tag:'Armurerie ' + tag + ' — Corrupt Merchants'})); }); });
      ['ranged', 'melee', 'gren'].forEach(c => { F.arm[c] = F.arm[c].filter(i => !bad(i)); });   // Preserve the Loot : ni Feu ni Éclats
      F.arm.equip = F.arm.equip.filter(i => !/(fire|flame|incendiary)/i.test(i.n));
      const w = F.units.find(d => d.n === 'Goetic Warlock' && !d.merc);
      if(w && !F.units.some(d => d.merc && d.n === 'Goetic Warlock')) F.units.push(Object.assign({}, w, {id:'Goetic Warlock (Mercenaire)', cost:0, glory:4, merc:true, min:0, max:2, sec:'Mercenaries'}));
    }
    // Infernal Gas Bomb (Artillery Witches of Mammon) : même zone d'effet que la Bombe infernale (Blast 3'')
    if(WEAPONS.x_infernal_gas_bomb){ const gb = WEAPONS.x_infernal_gas_bomb; gb.blast = 3; gb.hands = 1; ['ignoreCover', 'ignoreLong'].forEach(x => { if(!gb.kw.includes(x)) gb.kw.push(x); }); }
    // Dirge of the Great Hegemon : Infested Carcasses (Hounds)
    if(/dirgeofthegreathegemon/.test(k)) (F.units || []).filter(d => /^Hounds of the Black Grail/.test(d.n)).forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Infested Carcasses')) d.up.push({n:'Infested Carcasses', c:5, lim:0, kws:[], eqs:[], text:'Les attaques de mêlée de ce Hound posent des marqueurs d\'infection.'}); });
    // Red Brigade : Fury of Saint Ernest, le Lieutenant peut avoir Gunslinger (5 ducats)
    if(k === 'fc_newantioch_fv_redbrigade') (F.units || []).filter(d => d.n === 'Lieutenant').forEach(d => { d.up = d.up || []; if(!d.up.some(x => x.n === 'Gunslinger')) d.up.push({n:'Gunslinger', c:5, lim:1, kws:[], eqs:[], text:'Armé de deux pistolets, le modèle tire avec les deux lors d\'une attaque à distance, sans malus de main faible ; ses pistolets ont Assault.'}); });
    // Red Brigade : Fury of Saint Ernest — pas de Troop Flag ; Molotov Cocktail une seule fois dans la liste (5 ducats)
    if(k === 'fc_newantioch_fv_redbrigade'){ ownArm(F); F.arm.equip = F.arm.equip.filter(i => !/Troop Flag/i.test(i.n)); const seen = new Set(); F.arm.gren = F.arm.gren.filter(i => !seen.has(i.id) && seen.add(i.id)); }
    // Fidai of Alamut : le Master Assassin utilise l'entrée Sultanate Assassin (Golden Khanjar, Assassin's Dagger, Bow of Alamut, Cloak…)
    if(k === 'fc_ironsultanate_fv_fidaiofalamut') ['melee', 'ranged', 'gren', 'armour', 'shield', 'equip'].forEach(c => (F.arm[c] || []).forEach(i => { if(i.only && i.only.some(o => /^Sultanate Assassin/.test(o)) && !i.only.includes('Master Assassin')) i.only = [...i.only, 'Master Assassin']; }));
  }
})();

// ---------- Armes : deuxième arme à distance à une main (pistolets) ----------
const oneHandRanged = id => !!id && !!WEAPONS[id] && WEAPONS[id].hands === 1;
function exMakeUnit(u, e){
  u.negDiff = u.kw.has('negateDifficult'); u.ghost = isGhost(u.side); u.mine = u.armourId === 'sarcophagus';
  if((e.ups || []).includes('Berserker')) u.noBlood = true;   // Berserker : jamais de marqueur de sang
  if((e.ups || []).includes('Plague Almoner')) u.almoner = true;   // coût du Bloodbath réduit de 1 (voir injuryRoll)
  if((e.ups || []).includes('Knight Companion of the Fly')){ if(u.ranged.some(id => WEAPONS[id] && WEAPONS[id].t === 'r')) u.rD += 1; else u.mD += 1; }   // +1D en Distance (si arme à distance) sinon en Mêlée
  if(u.items.includes('Carnyx')) u.kw.add('fear');   // Carnyx : Fear
  if(u.items.includes('Armour-Piercing Bullets')) u.apBullets = true;
  if(/prussia/.test(SETUP[u.side].fid)) u.gren = u.gren.map(id => { const w = WEAPONS[id]; if(!w || w.t !== 'g') return id; const nid = id + '_p4'; if(!WEAPONS[nid]) WEAPONS[nid] = Object.assign({}, w, {range:w.range + 4}); return nid; });   // Masters of the Grenade : +4''
  if(/kingdomofalba/.test(SETUP[u.side].fid) && u.armourId === 'celtic') u.r = 40 / 25.4 / 2;   // Celtic Machine Armour : socle 40 mm
  if(/expeditionaryforc/.test(SETUP[u.side].fid) && (e.ups || []).includes('Flanking')) u.flanking = true;
  if(typeof hungerMakeUnit === 'function') hungerMakeUnit(u, e);
  if(typeof ironMakeUnit === 'function') ironMakeUnit(u, e);
  if(typeof itemsMakeUnit === 'function') itemsMakeUnit(u, e);
  // Équipements qui modifient le mouvement : ailes (vol), Locust Gait, Thunderbolt of Alamut, Craven Vassalage
  { const own = n => (u.items || []).includes(n) || (e.ups || []).includes(n);
    if(own('Insect Wings') || own('Armour of the Fly')){ u.move = 8; u.fly = true; }
    if(own('Ducal Winged Armour')){ u.move = 10; u.fly = true; u.steadfast = true; u.kw.add('flying'); }   // Myrmidon Wings ; Standfast
    if(own('Locust Gait')){ u.move = 6; u.fly = true; }
    if(own('Craven Vassalage')){ u.move = 6; u.fly = true; u.r = 50 / 25.4 / 2; }
    if(own('Thunderbolt of Alamut')) u.move += 2; }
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
  const wail=hostiles(t).find(h=>hasAb(h,'Death Wail')&&edge(h,t)<=8);
  if(wail){ v += 1; notes.push('Death Wail +1'); abilityFx('wail',wail,t); }
  return v;
}
function exPostInjury(t, out){
  if(out === 'down' && t.steadfast){ log(`<small>Steadfast : ${t.name} traite À terre comme Touche légère.</small>`); return 'minor'; }
  return out;
}
function exSpecials(u){
  const o = [];
  if(u.melee.includes('torture') || (u.items || []).includes('Torture Instrument')) o.push({key:'ex:tort', n:'Torture', tip:'Torture Instrument (v1.1) : à la place d’un Fight, attaque de mêlée contre un allié à 1″ non Démoniaque. Réussite : +1 Péché pour le tortionnaire, la cible est mise À terre sans jet de blessure.', used:!!u.used.fight || !!u.used['ex:tort'], coded:true});
  if(hasAb(u, "Hegemon's Will")) o.push({key:'ex:cmd', n:"Command Bereaved (Hegemon's Will)", tip:'Retire des marqueurs d\'infection d\'ennemis ; pour chaque marqueur retiré, un Bereaved à 18\'\' (1 commande par tour et par Bereaved) exécute un Move, un Shoot, une Charge ou un Fight.', used:!!u.used['ex:cmd'], coded:true});
  if(u.mine && !u.mineDone) o.push({key:'ex:mine', n:'Trigger (Sarcophagus Mine)', tip:'ACTION sans jet (v1.1) : le Sarcophagus Mine explose — tous les modèles à 3\'\' en vue (amis et ennemis) subissent une attaque à distance avec Éclats (+1 dé de blessure à 1\'\'), puis le porteur est mis Hors de combat. Détonation automatique si un ennemi finit un mouvement à 3\'\'.', used:!!u.used['ex:mine'], coded:true});
  if(typeof hungerSpecials === 'function') o.push(...hungerSpecials(u));
  if(typeof ironSpecials === 'function') o.push(...ironSpecials(u));
  if(typeof itemsSpecials === 'function') o.push(...itemsSpecials(u));
  if(typeof itemsSpecials2 === 'function') o.push(...itemsSpecials2(u));
  if(typeof trainSpecials === 'function') o.push(...trainSpecials(u));
  return o;
}
async function mineDetonate(m){
  m.mineDone = true; log(`<b>💥 ${m.name} fait détoner son Sarcophagus Mine !</b>`); G.blastFx = {x:m.x, y:m.y, r:3, t:0};
  for(const o of alive().filter(o => o !== m && edge(m, o) <= 3 && hasLOS(m, o))){ if(o.dead) continue; await injuryRoll(m, o, {n:'Sarcophagus Mine', t:'r', kw:['shrapnel'], injD:edge(m, o) <= 1 ? 1 : 0, injM:0}, {}); }
  if(!m.dead){ m.dead = true; fx(m.x, m.y, '☠ Mine', '#f44'); log(`<b class="ooa">☠ ${m.name} est mis Hors de combat.</b>`); if(G.act && G.act.set.includes(m)) endAct(); }
}
async function exRun(u, key){
  if(key.startsWith('ex:hg:')) return hungerRun(u, key);
  if(key.startsWith('ex:ir:')) return ironRun(u, key);
  if(key.startsWith('ex:it:')) return itemsRun(u, key);
  if(key.startsWith('ex:tr:')) return trainRun(u, key);
  if(key === 'ex:tort'){
    const tg = friends(u).filter(f => edge(u, f) <= 1 && !f.kw.has('demonic'));
    if(!tg.length){ log('<small>Torture : aucun allié non Démoniaque à 1″.</small>'); return; }
    const go = async t => { u.used['ex:tort'] = true; u.used.fight = true; u.fought = true; u.fort = false; note(u, 'Torture : ' + t.name); log(`${ulabel(u)} torture ${ulabel(t)}.`);
      if(t.cruel && G.turn === 1 && !t.acted && typeof gainSin === 'function') gainSin(u, 1, 'Cruel Helmet');   // Gruesome Weight : +1 Péché même en cas d'échec
      const res = await successRoll(u, {mod:u.mD || 0, label:'Torture', attack:true}); if(res === 'fail') return;
      if(typeof gainSin === 'function') gainSin(u, 1, 'Torture'); if(!t.down){ t.down = true; t.fort = false; fx(t.x, t.y, 'À terre', '#fa4'); log(`${ulabel(t)} est mis À terre (Torture).`); } };
    G.mode = {type:'pick', hint:'Cliquez sur l’allié à torturer (1″, non Démoniaque).', targets:tg, cb:go}; return;
  }
  if(key === 'ex:cmd') return exCommand(u);
  if(key === 'ex:mine'){ u.used[key] = true; note(u, 'Sarcophagus Mine : Trigger'); await mineDetonate(u); }   // v1.1 : détonation sans jet
}
async function exAfterMove(u){   // interruption : un ennemi finit son mouvement à 3" d'un porteur de Sarcophagus Mine ou de Bolgias Gut
  if(u.dead) return;
  for(const m of foes(u).filter(m => m.bolgias && !m.bolgiasDone && !m.dead && edge(m, u) <= 3)){
    let go = true;
    if(!isAI(m.side)) go = await askFor(m.side,'Bolgias Gut', [{label:'Éclater', value:1}, {label:'Non', value:0}], `${esc(u.name)} finit son mouvement à 3'' de ${esc(m.name)} : interrompre son activation et faire éclater le Bolgias Gut ?`);
    else { const en = foes(m).filter(o => edge(m, o) <= 3).length, fr = friends(m).filter(o => edge(m, o) <= 3).length; go = en > 0 && en > fr; }
    if(go){ await bolgiasBurst(m); if(u.dead && G.act && G.act.set.includes(u)) endAct(); }
  }
  for(const m of foes(u).filter(m => m.mine && !m.mineDone && !m.dead && edge(m, u) <= 3)){
    let go = true;
    if(!isAI(m.side)) go = await askFor(m.side,'Sarcophagus Mine', [{label:'Détoner', value:1}, {label:'Non', value:0}], `${u.name} finit son mouvement à 3'' de ${m.name} : interrompre son activation et détoner ?`);
    else { const en = foes(m).filter(o => edge(m, o) <= 3).length, fr = friends(m).filter(o => edge(m, o) <= 3).length; go = en > 0 && en >= fr; }
    if(go){ await mineDetonate(m); if(u.dead && G.act && G.act.set.includes(u)) endAct(); }
  }
}
async function aiEx(u){
  if(typeof ironAIBattery === 'function') await ironAIBattery(u);
  if(G.act.done || u.dead) return;
  if(hasAb(u, "Hegemon's Will") && !u.used['ex:cmd'] && !u.down && foes(u).some(e => e.inf > 0)) await exCommand(u);
  if(u.mine && !u.mineDone && !u.used['ex:mine']){ const en = foes(u).filter(o => edge(u, o) <= 3).length, fr = friends(u).filter(o => edge(u, o) <= 3).length; if(en >= 2 && en > fr) await exRun(u, 'ex:mine'); }
}

// ---------- Marqueurs d'infection (Cult of the Black Grail) ----------
async function exActivationStart(x){
  if(x.inf > 0){ x.inf = Math.min(6, x.inf + 1); log(`<small>Infection : ${x.name} reçoit 1 marqueur d'infection supplémentaire (${x.inf}).</small>`); }
  if(foes(x).some(h => hasAb(h, 'Disease Carrier') && !h.dead && edge(h, x) <= 1)){ x.inf = Math.min(6, (x.inf || 0) + 1); log(`<small>Disease Carrier : ${x.name} reçoit 1 marqueur d'infection.</small>`); fx(x.x, x.y, '+🦠', '#9c4'); }
  if(typeof itemsActivationStart === 'function') itemsActivationStart(x);   // Broken Crown
  if(typeof itemsActivationStart2 === 'function') await itemsActivationStart2(x);   // Spoils of Lust, Lanx Ciborum, Rapt In Pleasure
  if(typeof hungerActivationStart === 'function') await hungerActivationStart(x);   // Eternal Appetence (après l'infection croissante)
}
async function exAfterInjury(att, t, placed, out, w, o){   // Parasite Host (Corpse Guard), Self Sacrifice (Viscera Cannon)
  if(w && w.n === 'Viscera Cannon' && !o.melee && att && !att.dead && att.blood < 6){
    const maxK = Math.min(3, 6 - att.blood); let k;
    if(isAI(att.side)) k = att.blood <= 2 ? maxK : att.blood <= 4 ? 1 : 0;
    else k = await askFor(att.side,'Viscera Cannon : Self Sacrifice', Array.from({length:maxK + 1}, (_, i) => ({label:String(i), value:i})), `Placer jusqu'à ${maxK} marqueur(s) de sang sur ${att.name} : ${t.name} reçoit autant de marqueurs d'infection.`);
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
// Candidats à Hegemon's Will : Bereaved amis à 18'' qui n'ont pas déjà reçu de commande ce tour
// La commande est indépendante de l'activation du Bereaved : on évalue ses options sur un état d'action vierge, puis on restaure
const CMD_FIELDS = ['used', 'charged', 'fought', 'shotNonAssault', 'hevShot', 'aim', 'hidden'];
function cmdFresh(b){ const snap = {}; CMD_FIELDS.forEach(f => snap[f] = b[f]); b.used = {}; b.charged = false; b.fought = false; b.shotNonAssault = false; b.hevShot = false; b.aim = 0; b.hidden = false; return () => Object.assign(b, snap); }
function cmdOptionsFresh(b){ const restore = cmdFresh(b); try { return cmdOptions(b); } finally { restore(); } }
const cmdCandidates = u => alive(u.side).filter(b => isBereaved(b) && b !== u && !b.down && edge(u, b) <= 18 && b.cmdTurn !== G.turn && cmdOptionsFresh(b).length);   // seuls les Bereaved qui peuvent exécuter une commande sont proposés
function cmdFinish(){ if(G.cmdCancel){ const c = G.cmdCancel; G.cmdCancel = null; G.mode = null; c(); } }
// Séquence humaine : 1) cliquer le sort (zone et candidats éclairés) 2) cliquer un Bereaved 3) choisir l'action 4) payer 1 marqueur d'infection 5) le Bereaved devient actif
async function exCommandHuman(u){
  const avail = () => foes(u).reduce((s, e) => s + (e.inf || 0), 0);
  if(!avail()){ log("<small>Hegemon's Will : aucun marqueur d'infection ennemi à retirer.</small>"); return; }
  if(!cmdCandidates(u).length){ log("<small>Hegemon's Will : aucun Bereaved à portée (18'') ou tous déjà commandés ce tour.</small>"); return; }
  u.used['ex:cmd'] = true; G.cmdLock = true; let done = 0;
  try {
    while(!u.dead && avail() && cmdCandidates(u).length){
      G.cur = u; G.losUnit = null; G.reachCells = [];
      const list = cmdCandidates(u);
      const b = await new Promise(res => { G.cmdCancel = () => res(null); G.busy = false; G.mode = {type:'pick', hint:"Hegemon's Will : cliquez le Bereaved à commander (en vert, dans la zone de 18'').", targets:list, friendly:true, rangeR:18, cb:async t => { G.cmdCancel = null; res(t); }}; refresh(); }).then(v => { G.busy = true; return v; });
      if(!b) break;
      const restore = cmdFresh(b), opts = cmdOptions(b);   // options évaluées sur un état d'action vierge (le Bereaved a pu déjà agir ce tour)
      if(!opts.length){ restore(); log(`<small>${b.name} ne peut exécuter aucune commande.</small>`); fx(b.x, b.y - b.r - 0.8, 'Aucune commande possible', '#f88'); continue; }
      G.cur = b; G.losUnit = null; refresh();
      const k = await askFor(u.side,'Command Bereaved', [...opts.map((o, j) => ({label:o.label, value:j})), {label:'Annuler', value:-1}], `Commande pour ${b.name} — coût : 1 marqueur d'infection retiré à un ennemi (${avail()} disponible(s)).`);
      if(k < 0){ restore(); continue; }
      const op = opts[k], e = foes(u).filter(x => x.inf > 0).sort((p, q) => q.inf - p.inf)[0]; if(!e) break;
      e.inf--; fx(e.x, e.y, '-🦠', '#9c4'); log(`<b>Hegemon's Will :</b> ${ulabel(u)} retire 1 marqueur d'infection à ${ulabel(e)}.`);
      b.cmdTurn = G.turn;
      log(`${ulabel(b)} reçoit la commande <b>${op.label}</b>.`); note(u, `Commande ${op.k} → ${b.name}`);
      G.cur = b; G.losUnit = op.k === 'shoot' ? b : null; if(typeof focusCamera === 'function') focusCamera(b); refresh();   // le Bereaved devient actif (ligne de vue visible pour un tir)
      await runCommand(u, b, op); done++;
      G.cur = u; G.losUnit = null; G.mode = null; G.reachCells = []; refresh();
      if(G.act && G.act.done) break;
    }
  } finally { G.cmdLock = false; G.cmdCancel = null; G.cur = u; G.losUnit = null; G.mode = null; G.reachCells = []; if(!done) u.used['ex:cmd'] = false; refresh(); }
}
async function exCommand(u){
  if(!isAI(u.side)) return exCommandHuman(u);
  u.used['ex:cmd'] = true; note(u, "Command Bereaved");
  const avail = () => foes(u).reduce((s, e) => s + (e.inf || 0), 0), bers = () => alive(u.side).filter(b => isBereaved(b) && b !== u && edge(u, b) <= 18 && b.cmdTurn !== G.turn);
  if(!avail()){ log('<small>Hegemon\'s Will : aucun marqueur d\'infection ennemi à retirer.</small>'); return; }
  if(!bers().length){ log('<small>Hegemon\'s Will : aucun Bereaved à portée (18\'\') ou tous déjà commandés ce tour.</small>'); return; }
  const maxN = Math.min(avail(), bers().length); let n;
  if(isAI(u.side)) n = maxN; else n = await askFor(u.side,"Hegemon's Will", Array.from({length:maxN + 1}, (_, i) => ({label:i + ' marqueur(s)', value:i})), `Retirer combien de marqueurs d'infection ennemis ? (${avail()} disponibles) : un Bereaved exécute une commande par marqueur retiré (retrait sur les ennemis les plus infectés).`);
  if(!n) return;
  for(let i = 0; i < n; i++){ const e = foes(u).filter(x => x.inf > 0).sort((a, b) => b.inf - a.inf)[0]; if(e) e.inf--; }
  log(`<b>Hegemon's Will :</b> ${ulabel(u)} retire ${n} marqueur(s) d'infection ennemis.`);
  for(let i = 0; i < n && !u.dead; i++){
    const list = bers(); if(!list.length) break;
    let b;
    if(isAI(u.side)) b = list.sort((p, q) => Math.min(...foes(u).map(e => edge(p, e))) - Math.min(...foes(u).map(e => edge(q, e))))[0];
    else { const k = await askFor(u.side,'Command Bereaved', list.map((x, j) => ({label:`${x.name} (${edge(u, x).toFixed(0)}'')`, value:j})), `Commande ${i + 1}/${n} : quel Bereaved ?`); b = list[k]; }
    b.cmdTurn = G.turn;
    // la commande est indépendante de l'activation du Bereaved (déjà activé ou non) : repartir d'un état d'action vierge
    b.used = {}; b.charged = false; b.fought = false; b.shotNonAssault = false; b.hevShot = false; b.aim = 0; b.hidden = false;
    const opts = cmdOptions(b); if(!opts.length){ log(`<small>${b.name} ne peut exécuter aucune commande.</small>`); continue; }
    let op;
    if(isAI(u.side)) op = opts.find(o => o.k === 'fight') || opts.find(o => o.k === 'charge') || opts.find(o => o.k === 'shoot') || opts[0];
    else { const k = await askFor(u.side,'Command Bereaved', opts.map((o, j) => ({label:o.label, value:j})), `Commande pour ${b.name}.`); op = opts[k]; }
    log(`${ulabel(b)} reçoit la commande <b>${op.label}</b>.`); note(u, `Commande ${op.k} → ${b.name}`);
    await runCommand(u, b, op);
    if(G.act && G.act.done) break;
  }
}

// ---------- Règles de bande ----------
const exCanRetreat = u => !isRB(u.side);   // No Retreat (Red Brigade)
// Cold Steel (Kingdom of Alba) : la première arme de mêlée achetée coûte moitié moins cher
function coldSteelDiscount(S){
  if(!/kingdomofalba/.test(S.fid)) return 0;
  for(const e of S.roster){ const d = unitDef(S.fid, e.t); if(!d || d.merc) continue; const f = d.fixed || {};
    for(const [fld, locked] of [['melee1', f.melee], ['melee2', f.melee2], ['melee3', false]]){ const id = e[fld]; if(!id || locked) continue; const it = findItem(S.fid, 'melee', id); if(it && !it.glory && it.c > 0) return Math.floor(it.c / 2); } }
  return 0;
}
function exValidate(S, errs){
  S.roster.forEach(e => { const d = unitDef(S.fid, e.t); if(!d || !/^(Executor|Plague Knight)$/.test(d.n)) return;   // Knight of the Rotten Cross : une seule arme d'une autre armurerie
    const n = [e.ranged, e.ranged2, e.melee1, e.melee2].filter(Boolean).filter(id => ((findItem(S.fid, 'ranged', id) || findItem(S.fid, 'melee', id)) || {}).rc).length;
    if(n && !(e.ups || []).includes('Knight of the Rotten Cross')){ e.ups = [...(e.ups || []), 'Knight of the Rotten Cross']; } if(n > 1) errs.push(d.n + ' : une seule arme Rotten Cross'); });   // arme d'une autre armurerie : l'amélioration (5 d.) est ajoutée d'office (anciens favoris importés avant qu'elle existe)
  const fid = S.fid, defs = S.roster.map(e => unitDef(fid, e.t)).filter(Boolean), count = rx => defs.filter(d => rx.test(d.n)).length;
  if(isPapal(fid)){   // Supreme Blessing : le Supreme Pontiff ’s Crucifix doit être porté par un (seul) modèle
    const n = S.roster.filter(e => (e.eq || []).includes(CRUCIFIX_ID)).length;
    if(n !== 1) errs.push('Supreme Blessing : un modèle (et un seul) doit porter le Supreme Pontiff ’s Crucifix (gratuit)');
  }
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
  if(/drownedchoir/.test(fid)){
    const dc = count(/^Drowned Chorister$/), lc = count(/^Leviathal Chorus Chorister$/), total = dc + lc;
    if(total < 1 || total > 3) errs.push(`A Song Within the Deep : ${total} Choristers (1–3 requis)`);
    if(lc !== 1) errs.push(`A Song Within the Deep : 1 Leviathal Chorus Chorister requis (${lc} sélectionné)`);
  }
  S.roster.forEach(e => { const d = unitDef(fid, e.t); if(d && /^(Wretched|Choir Wretched|Raider's Wretched)$/.test(d.n) && !e.ranged && !e.melee1 && !e.melee2) errs.push(`${d.n} : au moins 1 arme`); });
  if(/expeditionaryforc/.test(fid)){   // Weapons of Mobile Warfare : 3 armes à distance Lourdes maximum
    let hv = 0; S.roster.forEach(e => { const x = eff(fid, e); [x.ranged, e.ranged2].forEach(id => { const w = id && WEAPONS[id]; if(w && (w.kw || []).includes('heavy')) hv++; }); });
    if(hv > 3) errs.push(`Weapons of Mobile Warfare : 3 armes à distance Lourdes maximum (${hv})`);
  }
  const ftBase = fireteamBaseLimit(fid), ftMax = fireteamLimit(fid, S.roster);
  if(!ftMax && S.roster.some(e => e.ft)) errs.push('Fireteams : aucune règle de faction ou capacité mercenaire ne les autorise');
  if(ftMax){
    const teams = [...new Set(S.roster.map(e => e.ft).filter(Boolean))].sort();
    S.roster.forEach(e => { if(e.ft && FT_LETTERS.indexOf(e.ft) >= ftMax) errs.push(`Fireteam ${e.ft} : non autorisée pour cette bande`); });
    if(teams.length > ftMax) errs.push(`Fireteams : maximum ${ftMax} pour cette bande (${teams.length} sélectionnées)`);
    if(fireteamRegularLimit(fid, S.roster) > ftBase){
      const extraTeam = FT_LETTERS[ftBase];
      if(S.roster.some(e => e.ft === extraTeam) && !S.roster.some(e => e.ft === extraTeam && isMamlukFaris(fid, e)))
        errs.push(`Fireteam ${extraTeam} : le Mamluk Faris doit en faire partie`);
    }
  }
  if(fid === 'fc_newantioch_fv_redbrigade'){   // Loyal Hound v1.1 : un chien (avec Loyal Hound) et un non-chien par Fireteam de chien
    S.roster.forEach(e => { if(!e.ft) return; const hound = isHoundTeam(fid, S.roster, e.ft);
      if(isDogEntry(e) && !hound) errs.push(`${e.t} : un chien ne rejoint qu'une Fireteam Loyal Hound (${FT_LETTERS.slice(fireteamRegularLimit(fid, S.roster), ftMax).split('').join(' ou ')})`);
      if(isDogEntry(e) && !(e.ups || []).includes('Loyal Hound')) errs.push(`${e.t} : doit avoir Loyal Hound pour rejoindre une Fireteam`); });
    [...new Set(S.roster.filter(e => e.ft && isHoundTeam(fid, S.roster, e.ft)).map(e => e.ft))].forEach(ft => { const m = S.roster.filter(e => e.ft === ft);
      if(m.filter(isDogEntry).length !== 1) errs.push(`Fireteam ${ft} (Loyal Hound) : exactement 1 chien et 1 non-chien`); });
  }
  if(/eirerangers/.test(fid)) S.roster.forEach(e => { const d = unitDef(fid, e.t); if(!d) return; const x = eff(fid, e);
    if((e.ups || []).includes('Berserker')){ if(d.n === 'Shocktrooper' && !(e.ups || []).includes('Fianna')) errs.push('Berserker : un Shocktrooper doit être Fianna'); if(x.armour && x.armour !== 'none') errs.push(`${d.n} : un Berserker ne peut pas porter d'armure`); }
    if(!/^Mechanized Heavy Infantry$/.test(d.n)) [x.ranged, e.ranged2, x.melee1, x.melee2, e.melee3].forEach(id => { const w = id && WEAPONS[id]; if(w && (w.kw || []).includes('heavy') && id !== 'gsword' && !/Satchel/i.test(w.n)) errs.push(`${d.n} : Light Infantry — seul le Mechanized Heavy Infantry peut avoir ${w.n}`); }); });
  if(/leviathanshoal/.test(fid)){   // Charge and Rend
    let rg = 0, ml = 0;
    S.roster.forEach(e => { const x = eff(fid, e); rg += [x.ranged, e.ranged2].filter(Boolean).length; ml += [x.melee1, x.melee2, e.melee3].filter(Boolean).length;
      [x.ranged, e.ranged2].forEach(id => { if(id && WEAPONS[id] && (WEAPONS[id].kw || []).includes('heavy')) errs.push('Charge and Rend : aucune arme à distance Lourde'); }); });
    if(rg > ml) errs.push(`Charge and Rend : pas plus d'armes à distance (${rg}) que d'armes de mêlée (${ml})`);
  }
  if(/hereticnaval/.test(fid)) S.roster.forEach(e => { const d = unitDef(fid, e.t); if(d && (e.ups || []).includes('Infiltrator') && (d.kw.includes('elite') || eff(fid, e).kw.includes('elite'))) errs.push(`${d.n} : Unseen Advance exclut les modèles Élite`); });
  if(fid === 'fc_hereticlegion_fv_knightsofavarice'){
    const cnt = {NA:0, IS:0};
    S.roster.forEach(e => { const ids = [['ranged', e.ranged], ['ranged', e.ranged2], ['melee', e.melee1], ['melee', e.melee2], ['melee', e.melee3], ['gren', e.gren], ['armour', e.armour], ['shield', e.shield], ...(e.eq || []).map(id => ['equip', id])];
      ids.forEach(([c, id]) => { const it = id && findItem(fid, c, id); if(it && it.corrupt) cnt[it.corrupt]++; }); });
    if(cnt.NA > 1) errs.push('Corrupt Merchants : 1 seul objet de l’armurerie New Antioch');
    if(cnt.IS > 1) errs.push('Corrupt Merchants : 1 seul objet de l’armurerie Iron Sultanate');
    S.roster.forEach(e => { const d = unitDef(fid, e.t); if(!d || d.merc || d.n === 'Wretched') return; const c = entryCost(fid, e); if(c < 80) errs.push(`Mammon's Chosen : ${d.n} coûte ${c} (80 minimum avec son Battlekit)`); });
    if(count(/^Goetic Warlock$/) > 2) errs.push('Goetic Warlocks : 2 maximum');
  }
  if(fid === 'fc_newantioch_fv_redbrigade'){
    const cl = count(/^Trench Cleric$/), sp = count(/^Sniper Priest$/);
    if(!((cl <= 1 && sp <= 1) || (cl === 0 && sp <= 2))) errs.push('Displeasure of the Church : 1 Trench Cleric + 1 Sniper Priest, ou 2 Sniper Priests sans Trench Cleric');
    const dogs = count(/Dog$/), others = S.roster.length - dogs;
    if(dogs > others) errs.push(`Glory Hounds : pas plus de chiens (${dogs}) que d'autres modèles (${others})`);
  }
}
// Wear and Tear : 1 marqueur de sang par tranche de 200 ducats, répartis par l'adversaire après le déploiement
async function exGameStart(){
  for(const s of SETUP.keys()){
    if(!isRB(s)) continue;
    const total = validate(s).total, n = Math.floor(total / 200); if(!n) continue;
    log(`<b>Wear and Tear :</b> ${SETUP[s].name} (${total} d.) commence avec ${n} marqueur(s) de sang, répartis par ${SETUP[rivalOf(s)].name}.`);
    for(let i = 0; i < n; i++){
      const us=alive(s).filter(u=>!u.wrath),mn=Math.min(...us.map(u=>u.blood)),el=us.filter(u=>u.blood===mn); if(!el.length) break;
      let t;
      if(isAI(rivalOf(s))) t = el.slice().sort((a, b) => b.cost - a.cost)[0];
      else { const k = await askFor(rivalOf(s),`Wear and Tear (${i + 1}/${n})`, el.map((u, j) => ({label:`${u.name} (${u.cost} d., 🩸${u.blood})`, value:j})), `${SETUP[rivalOf(s)].name} : placez 1 marqueur de sang sur un modèle de ${SETUP[s].name} (pas de 2e marqueur tant qu'un modèle n'en a aucun).`); t = el[k]; }
      const placed=await giveBlood(null,t,1);if(placed)log(`${ulabel(t)} reçoit 1 marqueur de sang (Wear and Tear).`);
    }
  }
}
if(typeof PIL_CODED !== 'undefined') PIL_CODED.add(normName("Hegemon's Will"));
if(typeof PIL_CODED !== 'undefined') PIL_CODED.add(normName('Torturer'));

// ===== Mercenaires v1.1 (Mercenaries Compendium) : profils, mots-clés et armes =====
(function merc11Patch(){
  WEAPONS.x_judgement = {n:'Divine Judgement', t:'r', range:18, hands:0, kw:['fire', 'ignoreCover', 'ignoreLong'], generic:true};
  WEAPONS.x_crushing = Object.assign({}, WEAPONS.tenderizer, {n:'Tenderiser Maul (Crushing Blow)', injM:2, sweep:false});
  if(WEAPONS.ironclaws) Object.assign(WEAPONS.ironclaws, {n:'Flaying Iron Claws', hands:2, kw:['critical', 'innate']});
  const addKw = (d, ...k) => k.forEach(x => { if(!d.kw.includes(x)) d.kw.push(x); });
  for(const k in FACTIONS) (FACTIONS[k].units || []).forEach(d => {
    if(d.n === 'Witchburner' && d.merc){ d.glory = 6; d.m = 2; addKw(d, 'elite', 'fear', 'negateDifficultTerrain', 'negateFire', 'tough'); ['difficultterrain', 'fire'].forEach(n => { if(!d.neg.includes(n)) d.neg.push(n); }); }
    if(d.n === 'Observer' && d.merc) d.glory = 5;
    if(d.n === 'Scripture Guardian') d.r = 2;
    if(d.n === 'Mamluk Faris') addKw(d, 'ignoreOffhandWeapon');
    if(d.n === 'Goetic Warlock'){ d.kw = d.kw.filter(x => x !== 'negateFire'); d.neg = d.neg.filter(x => x !== 'fire');
      d.abilList = d.abilList.map(a => /^Goetic Gaze/i.test(a[0]) ? ['Necrotic Gaze', 'Sort (coût 0) : attaque à distance de 24″ sur n’importe quel modèle, même au contact ; réussite : double ses marqueurs de sang (max 6), ou 1 s’il n’en a aucun.'] : a); }
  });
})();
