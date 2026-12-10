'use strict';
// Valeurs officielles des règles v1.1, relevées à la main dans les PDF de trenchcrusade.com (décembre 2026).
// tools/rules-checks.js compare chaque entrée aux données chargées par TrenchBoard et signale les écarts.
// Les données ont été alignées à l'étape 1 de docs/regles-1.1/CHANGELOG-ET-PLAN.md : tout écart est désormais une régression ou une erreur de relevé.
//
// Profil : {f:clé de faction, unit:nom du profil dans l'outil, cost, min, max, r, m, src}
// Objet  : {f:clé de faction, cat:'ranged'|'melee'|'gren'|'armour'|'shield'|'equip', item:nom dans l'armurerie, c, lim, src}
// Les objets de gloire (scrape/extra.txt) ne sont pas dans les armureries parcourues : ne pas les y référencer.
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
  // Étape 1 : valeurs relevées pendant l'alignement sur la v1.1
  {f:'fc_newantioch_fc_stortruppenofthefreestateofprussia', cat:'ranged', item:'Machine Gun', c:40, lim:1, src:'Free-State-of-Prussia-Compendium'},
  {f:'fc_newantioch_fc_stortruppenofthefreestateofprussia', cat:'ranged', item:'Sniper Rifle', c:35, lim:2, src:'Free-State-of-Prussia-Compendium'},
  {f:'fc_newantioch_fv_kingdomofalbaassaultdetatchment', cat:'ranged', item:'Machine Gun', c:40, lim:1, src:'The-Principality-of-New-Antioch-Compendium p.18'},
  {f:'fc_newantioch_fc_eirerangers', unit:'Combat Engineer', cost:80, min:0, max:4, r:1, m:0, src:'The-Principality-of-New-Antioch-Compendium p.17'},
  {f:'fc_newantioch_fc_stortruppenofthefreestateofprussia', unit:'Combat Engineer', cost:80, min:0, max:2, r:1, m:0, src:'Free-State-of-Prussia-Compendium'},
  {f:'fc_newantioch_fv_redbrigade', unit:'Combat Engineer', r:1, m:0, src:'The-Principality-of-New-Antioch-Compendium p.12'},
  {f:'fc_newantioch', unit:'Mechanized Heavy Infantry', cost:85, min:0, max:3, r:1, m:0, src:'The-Principality-of-New-Antioch-Compendium p.13'},
  {f:'fc_newantioch_fc_stortruppenofthefreestateofprussia', unit:'Shocktrooper', cost:45, min:2, max:8, r:0, m:1, src:'Free-State-of-Prussia-Compendium'},
  {f:'fc_newantioch_fv_redbrigade', unit:'Crimson Communicant', cost:75, min:0, max:1, r:-1, m:1, src:'The-Red-Brigade-1.0.2'},
  {f:'fc_newantioch_fv_redbrigade', unit:'Trench Dog', cost:35, m:0, src:'The-Red-Brigade-1.0.2'},
  {f:'fc_hereticlegion', cat:'ranged', item:'Machine Gun', c:40, lim:1, src:'Heretic-Legions-Compendium p.6'},
  {f:'fc_hereticlegion_fv_knightsofavarice', cat:'ranged', item:'Machine Gun', c:40, lim:1, src:'Heretic-Legions-Compendium p.6'},
  {f:'fc_cf_hereticnavalraiders', cat:'ranged', item:'Machine Gun', c:50, lim:1, src:'Heretic-Naval-Raiders-Compendium, Armoury Tables'},
  {f:'fc_hereticlegion_fv_knightsofavarice', cat:'armour', item:'Tarnished Armour', c:50, lim:1, src:'Heretic-Legions-Compendium p.16'},
  {f:'fc_hereticlegion', unit:'Artillery Witch', cost:100, min:0, max:1, r:0, m:-1, src:'Heretic-Legions-Compendium p.12'},
  {f:'fc_hereticlegion', unit:'War Wolf Assault Beast', cost:145, min:0, max:1, m:2, src:'Heretic-Legions-Compendium p.13'},
  {f:'fc_cultoftheblackgrail_fv_dirgeofthegreathegemon', unit:'Bereaved', cost:35, r:0, src:'The-Cult-of-the-Black-Grail-Compendium p.17'},
  {f:'fc_cultoftheblackgrail_fv_dirgeofthegreathegemon', cat:'equip', item:'Broken Crown', c:20, lim:1, src:'The-Cult-of-the-Black-Grail-Compendium p.18'},
  {f:'fc_cf_hereticnavalraiders', unit:'Sea Hag', cost:100, min:0, max:1, src:'Heretic-Naval-Raiders-Compendium, Sea Hag'},
  {f:'fc_cultoftheblackgrail_fv_thegreathunger', unit:'Gregori Gula', cost:140, min:0, max:2, m:2, src:'The-Great-Hunger-1.0.2'},
  {f:'fc_trenchpilgrim', cat:'equip', item:'Martyrdom Device', c:25, lim:4, src:'Trench-Pilgrims-Compendium p.13'},
  {f:'fc_cf_processionofthesacredaffliction', unit:'Lazarist Prophet', cost:90, min:1, max:1, src:'Procession-of-the-Sacred-Affliction-Compendium'},
  {f:'fc_ironsultanate_fv_defendersoftheironwall', unit:'Silahdar', cost:75, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_ironsultanate', cat:'ranged', item:'Machine Gun', c:40, lim:1, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_ironsultanate', cat:'ranged', item:'Alaybozan', c:10, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_ironsultanate', cat:'melee', item:'Halberd-Gun', c:30, lim:2, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_ironsultanate', cat:'gren', item:'Incendiary Grenades', c:10, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_ironsultanate_fv_defendersoftheironwall', cat:'shield', item:'Iron Wall Kalkan', c:30, lim:1, src:'The-Sultanate-of-the-Iron-Wall-Compendium'},
  {f:'fc_courtofthesevenheadedserpent', unit:'Yoke Fiend', cost:35, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent', unit:'Sorcerer', cost:85, min:0, max:1, r:1, m:1, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent_fv_blackklismosofenvy', unit:'Desecrated Saint', min:0, max:2, m:2, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent_fv_silkbedofsloth', unit:'Hell Knight', cost:100, r:1, m:2, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent', cat:'ranged', item:'Fiendbound Gattling Gun', c:20, lim:3, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent', cat:'gren', item:'Jaws of Iron', c:5, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent_fv_ironcuruleofwrath', cat:'ranged', item:'Heavy Flamethrower', c:55, lim:3, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_courtofthesevenheadedserpent_fv_silkbedofsloth', cat:'equip', item:'Flower of Lytos', c:10, lim:1, src:'The-Court-of-the-Seven-Headed-Serpent-Compendium'},
  {f:'fc_newantioch', unit:'Witchburner', r:0, m:2, min:0, max:1, src:'Mercenaries-Compendium'},
  {f:'fc_newantioch', unit:'Scripture Guardian', r:2, m:1, src:'Mercenaries-Compendium'},
];
