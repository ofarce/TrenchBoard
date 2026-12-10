'use strict';
// Valeurs officielles des règles v1.1, relevées à la main dans les PDF de trenchcrusade.com (décembre 2026).
// tools/rules-checks.js compare chaque entrée aux données chargées par TrenchBoard et signale les écarts.
// Tant que les données n'ont pas été mises à jour (étape 1 de docs/regles-1.1/CHANGELOG-ET-PLAN.md), ces écarts sont attendus.
//
// Profil : {f:clé de faction, unit:nom du profil dans l'outil, cost, min, max, r, m, src}
// Objet  : {f:clé de faction, cat:'ranged'|'melee'|'gren'|'armour'|'shield'|'equip', item:nom dans l'armurerie, c, lim, src}
// Ne renseigner que les champs relus dans le PDF ; « src » nomme le document et, si besoin, le nom officiel.
// Les variantes ne sont pas couvertes par une entrée de leur faction de base : leur ajouter des entrées propres.
const RULES_REFERENCE = [
  // The Principality of New Antioch Compendium
  {f:'fc_newantioch', unit:'Lieutenant', cost:70, min:1, max:1, src:'New Antioch'},
  {f:'fc_newantioch', unit:'Trench Cleric', cost:60, min:0, max:1, src:'New Antioch'},
  {f:'fc_newantioch', unit:'Shocktrooper', cost:45, min:0, max:5, src:'New Antioch (« Shock Troopers »)'},
  {f:'fc_newantioch', unit:'Combat Engineer', cost:80, min:0, max:2, r:1, m:0, src:'New Antioch'},
  {f:'fc_newantioch', unit:'Combat Medic', cost:65, min:0, max:1, src:'New Antioch'},
  {f:'fc_newantioch', cat:'ranged', item:'Machine Gun', c:40, lim:2, src:'New Antioch, armurerie'},
  // Trench Pilgrims Compendium
  {f:'fc_trenchpilgrim', unit:'War Prophet', cost:90, min:1, max:1, src:'Trench Pilgrims'},
  {f:'fc_trenchpilgrim', unit:'Stigmatic Nun', cost:60, min:0, max:4, src:'Trench Pilgrims (« Stigmatic Nuns »)'},
  // The Sultanate of the Iron Wall Compendium
  {f:'fc_ironsultanate', unit:'Yüzbaşı Captain', cost:75, min:1, max:1, src:'Sultanate (« Yüzbaşı »)'},
  {f:'fc_ironsultanate', unit:'Sultanate Sapper', cost:50, min:0, max:2, src:'Sultanate (« Sultanate Sappers »)'},
  {f:'fc_ironsultanate', unit:'Janissary', cost:55, min:0, max:6, src:'Sultanate (« Janissaries »)'},
  {f:'fc_ironsultanate_fv_houseofwisdom', unit:'Takwin Homunculus', cost:40, min:0, max:2, src:'Sultanate, House of Wisdom'},
  {f:'fc_ironsultanate', unit:'Brazen Bull', cost:115, min:0, max:1, src:'Sultanate'},
  // Heretic Legions Compendium
  {f:'fc_hereticlegion', unit:'Heretic Priest', cost:80, min:1, max:1, src:'Heretic Legions'},
  {f:'fc_hereticlegion', unit:'Heretic Chorister', cost:65, min:0, max:1, src:'Heretic Legions (« Chorister »)'},
  {f:'fc_hereticlegion', unit:'Anointed Heavy Infantry', cost:95, min:0, max:5, src:'Heretic Legions'},
  // The Cult of the Black Grail Compendium
  {f:'fc_cultoftheblackgrail', unit:'Lord of Tumors', cost:130, min:0, max:1, src:'Black Grail (« Lord of Tumours »)'},
  {f:'fc_cultoftheblackgrail', unit:'Amalgam', cost:150, min:0, max:1, src:'Black Grail'},
  // The Court of the Seven-Headed Serpent Compendium
  {f:'fc_courtofthesevenheadedserpent', unit:'Praetor', cost:115, min:0, max:1, src:'Court'},
  {f:'fc_courtofthesevenheadedserpent', unit:'Pit Locust', cost:90, min:0, max:3, src:'Court (« Pit Locusts »)'},
  {f:'fc_courtofthesevenheadedserpent', unit:'Desecrated Saint', cost:140, min:0, max:1, src:'Court'},
];
