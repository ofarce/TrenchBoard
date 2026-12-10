'use strict';
// Contrôles des données de règles, partagés par tools/verify-rules.js (Node) et tools/rules-check.html (navigateur).
// checkRules() lit les globales du jeu (FACTIONS, WEAPONS, COMP_TXT…) et, si elle est chargée, RULES_REFERENCE.
// errors : données incohérentes, à corriger. warnings : écarts à examiner (restrictions sans profil, mots-clés
// déclarés mais absents du profil appliqué, écarts avec les valeurs officielles v1.1).
function checkRules(){
  const errors = [], warnings = [], info = [];
  const check = (ok, message) => { if(!ok) errors.push(message); };
  const sections = {restrictions:[], keywords:[], reference:[], merges:[]};

  // ----- Structure -----
  check(FACTION_ORDER.length > 0, 'Aucune faction chargée depuis compendium.js');
  check(new Set(FACTION_ORDER).size === FACTION_ORDER.length, 'Identifiants de factions dupliqués');
  for(const key of FACTION_ORDER){
    const faction = FACTIONS[key];
    check(!!faction && !!faction.name, key + ' : faction ou nom manquant');
    if(!faction) continue;
    check(Array.isArray(faction.units) && faction.units.length > 0, key + ' : aucun modèle');
    const unitIds = new Set();
    for(const unit of faction.units || []){
      check(!!unit.id && !!unit.n, key + ' : modèle sans identifiant ou nom');
      check(!unitIds.has(unit.id), key + ' : identifiant de modèle dupliqué « ' + unit.id + ' »');
      unitIds.add(unit.id);
      const fixed = unit.fixed || {};
      for(const field of ['melee', 'melee2', 'ranged', 'gren']){
        const id = fixed[field];
        if(id) check(!!WEAPONS[id], key + ' / ' + unit.n + ' : arme intégrée inconnue « ' + id + ' »');
      }
      if(fixed.armour) check(!!ARMOURS[fixed.armour], key + ' / ' + unit.n + ' : armure intégrée inconnue « ' + fixed.armour + ' »');
      if(fixed.shield) check(!!SHIELDS[fixed.shield], key + ' / ' + unit.n + ' : bouclier intégré inconnu « ' + fixed.shield + ' »');
    }
    for(const category of ['melee', 'ranged', 'gren', 'armour', 'shield', 'equip']){
      const offers = new Set();
      for(const item of (faction.arm || {})[category] || []){
        check(!!item.id && !!item.n, key + ' / ' + category + ' : équipement incomplet');
        // Un même objet peut être proposé deux fois avec des restrictions différentes, jamais deux fois à l'identique.
        const offer = item.id + '|' + restrictionKey(item) + '|' + !!item.glory;
        check(!offers.has(offer), key + ' / ' + category + ' : offre dupliquée « ' + item.n + ' »');
        offers.add(offer);
        if(['melee', 'ranged', 'gren'].includes(category)) check(!!WEAPONS[item.id], key + ' / ' + item.n + ' : arme sans règle « ' + item.id + ' »');
        if(category === 'armour') check(!!ARMOURS[item.id], key + ' / ' + item.n + ' : armure sans règle « ' + item.id + ' »');
        if(category === 'shield') check(!!SHIELDS[item.id], key + ' / ' + item.n + ' : bouclier sans règle « ' + item.id + ' »');
      }
    }
  }
  for(const [id, weapon] of Object.entries(WEAPONS)){
    check(!!weapon.n && ['m', 'r', 'g'].includes(weapon.t), 'Arme « ' + id + ' » : nom ou catégorie invalide');
    check(Array.isArray(weapon.kw), 'Arme « ' + id + ' » : mots-clés absents ou invalides');
  }

  // ----- Doublons d'armurerie fusionnés au chargement (factions.js) -----
  const changed = ARMOURY_MERGES.filter(m => m.from.c !== m.to.c || m.from.lim !== m.to.lim);
  info.push(ARMOURY_MERGES.length + ' lignes d\'armurerie en double fusionnées, dont ' + changed.length + ' avec un coût ou une limite différents');
  const mergeSummary = new Map();
  changed.forEach(m => { const k = m.cat + ' / ' + m.n + ' : ' + m.from.c + (m.from.lim ? ' (max ' + m.from.lim + ')' : '') + ' → ' + m.to.c + (m.to.lim ? ' (max ' + m.to.lim + ')' : ''); mergeSummary.set(k, (mergeSummary.get(k) || 0) + 1); });
  mergeSummary.forEach((n, k) => sections.merges.push(k + ' (' + n + ' armurerie' + (n > 1 ? 's' : '') + ')'));

  // ----- Restrictions « X only » / « not X » sans profil correspondant dans la faction -----
  for(const key of FACTION_ORDER){
    const seen = new Set();
    for(const category in FACTIONS[key].arm || {}) for(const item of FACTIONS[key].arm[category]){
      for(const [mode, names] of [['only', item.only || []], ['not', item.not || []]]) for(const name of names){
        const tag = mode + '|' + name; if(seen.has(tag)) continue; seen.add(tag);
        if(!restrictionProfiles(key, name, mode).length) sections.restrictions.push(key + ' / ' + item.n + ' : « ' + (mode === 'not' ? 'not ' : '') + name + ' only » ne vise aucun profil de la bande');
      }
    }
  }

  // ----- Mots-clés et modificateurs déclarés dans les armureries mais absents du profil d'arme appliqué -----
  const WEAPON_CATS = {Ran:'ranged', Mel:'melee', Gre:'gren'};
  const declared = new Map();
  for(const line of COMP_TXT.split('\n')){
    const p = line.split('|'); let cat, name, kws;
    if(p[0] === 'A' && WEAPON_CATS[p[1]]){ cat = p[1]; name = p[2]; kws = p[8]; }
    else if(p[0] === 'AG' && WEAPON_CATS[p[2]]){ cat = p[2]; name = p[3]; kws = p[9]; }
    else continue;
    const id = looksLike(NAME2ID, name) || 'x_' + normName(name).replace(/ /g, '_');
    const entry = declared.get(id) || {name, tokens:new Set()};
    (kws || '').split('+').filter(Boolean).forEach(t => entry.tokens.add(t.trim()));
    declared.set(id, entry);
  }
  declared.forEach(({name, tokens}, id) => {
    const weapon = WEAPONS[id]; if(!weapon) return;
    const missing = [];
    tokens.forEach(token => {
      const mod = weaponMod(token);
      if(mod){ if(weapon[mod[0]] !== mod[1]) missing.push(token); return; }
      const k = camel(token), mapped = KWMAP[k] || (k === 'ignoreLongRange' ? 'ignoreLong' : null);
      if(k === 'blast'){ if(!weapon.blast) missing.push(token); return; }
      if(k === 'automatic'){ if(!weapon.auto) missing.push(token); return; }
      if(mapped === 'lug'){ return; }   // Bayonet Lug : porté par la ligne d'armurerie, pas par l'arme
      if(!mapped) return;               // mot-clé de modèle ou d'équipement (Fear, Leader…) : hors profil d'arme
      if(!weapon.kw.includes(mapped)) missing.push(token);
    });
    if(missing.length) sections.keywords.push(name + ' (' + id + ') : ' + missing.join(', '));
  });

  // ----- Valeurs officielles v1.1 (tools/rules-reference.js) -----
  const reference = typeof RULES_REFERENCE === 'undefined' ? [] : RULES_REFERENCE;
  let matched = 0;
  for(const ref of reference){
    const F = FACTIONS[ref.f];
    if(!F){ errors.push('Référence v1.1 : faction inconnue « ' + ref.f + ' »'); continue; }
    if(ref.unit){
      const def = F.units.find(u => u.n === ref.unit);
      if(!def){ errors.push('Référence v1.1 : profil « ' + ref.unit + ' » absent de ' + ref.f); continue; }
      const diffs = ['cost', 'min', 'max', 'r', 'm'].filter(k => ref[k] !== undefined && def[k] !== ref[k]).map(k => k + ' ' + def[k] + ' au lieu de ' + ref[k]);
      if(diffs.length) sections.reference.push(ref.f + ' / ' + ref.unit + ' : ' + diffs.join(', ') + ' (' + ref.src + ')'); else matched++;
    }else{
      const item = ((F.arm || {})[ref.cat] || []).find(i => i.n === ref.item && !i.glory);
      if(!item){ errors.push('Référence v1.1 : objet « ' + ref.item + ' » absent de ' + ref.f + ' / ' + ref.cat); continue; }
      const diffs = ['c', 'lim'].filter(k => ref[k] !== undefined && item[k] !== ref[k]).map(k => (k === 'c' ? 'coût ' : 'limite ') + item[k] + ' au lieu de ' + ref[k]);
      if(diffs.length) sections.reference.push(ref.f + ' / ' + ref.item + ' : ' + diffs.join(', ') + ' (' + ref.src + ')'); else matched++;
    }
  }
  if(reference.length) info.push('Valeurs officielles v1.1 : ' + matched + ' conformes sur ' + reference.length + ' relevées');

  warnings.push(...sections.restrictions.map(s => 'Restriction : ' + s), ...sections.keywords.map(s => 'Mot-clé non porté : ' + s), ...sections.reference.map(s => 'Écart v1.1 : ' + s));
  return {errors, warnings, info, sections, rules:RULES_VERSION, factions:FACTION_ORDER.length, weapons:Object.keys(WEAPONS).length};
}
