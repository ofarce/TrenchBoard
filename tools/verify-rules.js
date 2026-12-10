'use strict';
// Contrôle des données de règles embarquées : node tools/verify-rules.js [--all]
// Les contrôles eux-mêmes sont dans tools/rules-checks.js. Sans navigateur, seuls les fichiers de données sont chargés :
// les correctifs de faction (court.js, extras.js…) ne sont pas appliqués. Le contrôle complet, avec ces correctifs,
// s'ouvre dans le navigateur : tools/rules-check.html (servir le dossier du jeu, par exemple python3 -m http.server).
// --all affiche aussi la liste complète des avertissements.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({console});
for (const file of ['data.js', 'weapons2.js', 'factions.js', 'compendium.js', 'roster.js', 'tools/rules-reference.js', 'tools/rules-checks.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename:file});
}
const report = vm.runInContext('checkRules()', context);
const all = process.argv.includes('--all');
console.log(`Règles ${report.rules.id} (${report.rules.label})`);
for (const line of report.info) console.log('·', line);
const counts = Object.entries(report.sections).filter(([name]) => name !== 'merges').map(([name, list]) => `${list.length} ${name}`).join(' · ');
console.log(`Avertissements : ${report.warnings.length} (${counts})`);
for (const line of report.sections.merges) console.log('  fusion :', line);
if (all) for (const warning of report.warnings) console.warn('AVERTISSEMENT:', warning);
else if (report.warnings.length) console.log('  (détail : node tools/verify-rules.js --all)');
if (report.errors.length) {
  for (const error of report.errors) console.error('ERREUR:', error);
  console.error(`${report.errors.length} erreur(s) · ${report.factions} factions · ${report.weapons} armes`);
  process.exitCode = 1;
} else console.log(`Données cohérentes · ${report.factions} factions · ${report.weapons} armes`);
