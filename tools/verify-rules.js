'use strict';
// Contrôle structurel des données embarquées : node tools/verify-rules.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({console});
for (const file of ['data.js', 'weapons2.js', 'factions.js', 'compendium.js', 'roster.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename:file});
}
const report = vm.runInContext(`(() => {
  const errors = [], warnings = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  check(FACTION_ORDER.length > 0, 'Aucune faction chargée depuis compendium.js');
  check(new Set(FACTION_ORDER).size === FACTION_ORDER.length, 'Identifiants de factions dupliqués');
  for (const key of FACTION_ORDER) {
    const faction = FACTIONS[key];
    check(!!faction && !!faction.name, key + ' : faction ou nom manquant');
    if (!faction) continue;
    check(Array.isArray(faction.units) && faction.units.length > 0, key + ' : aucun modèle');
    const unitIds = new Set();
    for (const unit of faction.units || []) {
      check(!!unit.id && !!unit.n, key + ' : modèle sans identifiant ou nom');
      check(!unitIds.has(unit.id), key + ' : identifiant de modèle dupliqué « ' + unit.id + ' »');
      unitIds.add(unit.id);
      for (const field of ['melee', 'melee2', 'ranged', 'gren']) {
        const id = (unit.fixed || {})[field];
        if (id) check(!!WEAPONS[id], key + ' / ' + unit.n + ' : arme intégrée inconnue « ' + id + ' »');
      }
      const fixed = unit.fixed || {};
      if (fixed.armour) check(!!ARMOURS[fixed.armour], key + ' / ' + unit.n + ' : armure intégrée inconnue « ' + fixed.armour + ' »');
      if (fixed.shield) check(!!SHIELDS[fixed.shield], key + ' / ' + unit.n + ' : bouclier intégré inconnu « ' + fixed.shield + ' »');
    }
    for (const category of ['melee', 'ranged', 'gren', 'armour', 'shield', 'equip']) {
      const ids = new Set();
      for (const item of (faction.arm || {})[category] || []) {
        check(!!item.id && !!item.n, key + ' / ' + category + ' : équipement incomplet');
        check(!ids.has(item.id), key + ' / ' + category + ' : identifiant dupliqué « ' + item.id + ' »');
        ids.add(item.id);
        if (['melee', 'ranged', 'gren'].includes(category)) check(!!WEAPONS[item.id], key + ' / ' + item.n + ' : arme sans règle « ' + item.id + ' »');
        if (category === 'armour') check(!!ARMOURS[item.id], key + ' / ' + item.n + ' : armure sans règle « ' + item.id + ' »');
        if (category === 'shield') check(!!SHIELDS[item.id], key + ' / ' + item.n + ' : bouclier sans règle « ' + item.id + ' »');
      }
    }
  }
  for (const [id, weapon] of Object.entries(WEAPONS)) {
    check(!!weapon.n && ['m', 'r', 'g'].includes(weapon.t), 'Arme « ' + id + ' » : nom ou catégorie invalide');
    check(Array.isArray(weapon.kw), 'Arme « ' + id + ' » : mots-clés absents ou invalides');
  }
  return {errors, warnings, factions:FACTION_ORDER.length, weapons:Object.keys(WEAPONS).length};
})()`, context);
for (const warning of report.warnings) console.warn('AVERTISSEMENT:', warning);
if (report.errors.length) {
  for (const error of report.errors) console.error('ERREUR:', error);
  console.error(`${report.errors.length} erreur(s) · ${report.factions} factions · ${report.weapons} armes`);
  process.exitCode = 1;
} else console.log(`Règles cohérentes · ${report.factions} factions · ${report.weapons} armes`);
