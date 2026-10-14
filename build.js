// Régénère compendium.js : node build.js
// scrape/comp2.txt = base de données embarquée du site (extraite du bundle GlossaryFactory) ; scrape/comp_old.txt fournit les lignes M (images des modèles)
const fs = require('fs');
const clean = s => s.replace(/\r/g, '');
const main = clean(fs.readFileSync('scrape/comp2.txt', 'utf8')).trim();
const M = clean(fs.readFileSync('scrape/comp_old.txt', 'utf8')).split('\n').filter(l => l.startsWith('M|')).join('\n');
const merc = fs.existsSync('scrape/merc.txt') ? clean(fs.readFileSync('scrape/merc.txt', 'utf8')).trim() : '';
const extra = fs.existsSync('scrape/extra.txt') ? clean(fs.readFileSync('scrape/extra.txt', 'utf8')).trim() : '';
const acts = fs.existsSync('scrape/actions.txt') ? clean(fs.readFileSync('scrape/actions.txt', 'utf8')).trim() : '';
const court = fs.existsSync('scrape/court3.txt') ? clean(fs.readFileSync('scrape/court3.txt', 'utf8')).trim() : '';
const out = '// Généré par build.js à partir des données du compendium trench-companion.com\nconst COMP_TXT = ' + JSON.stringify(main + '\n' + M + '\n' + merc + '\n' + extra + '\n' + acts + '\n' + court) + ';\n';
fs.writeFileSync('compendium.js', out);
console.log('compendium.js', out.length);
