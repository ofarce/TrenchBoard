'use strict';
// ===== Armes, armures et équipements supplémentaires (pages Battlekit du compendium) =====
// Les règles spéciales non modélisées restent affichées en texte uniquement.
Object.assign(WEAPONS, {
  // ---- Distance ----
  alaybozan:{n:'Alaybozan', t:'r', range:12, hands:2, kw:['shotgun','shrapnel','shieldCombo']},
  arquebus:{n:'Arquebuse', t:'r', range:18, hands:2, kw:['cumbersome']},
  autocannon:{n:'Auto Cannon', t:'r', range:48, hands:2, auto:3, injD:1, kw:['heavy']},
  blackspot:{n:'Black Spot Rifle', t:'r', range:18, hands:2, dice:1, injD:-1, kw:['assault','shieldCombo','infection']},
  blunderbuss:{n:'Blunderbuss', t:'r', range:10, hands:2, kw:['shrapnel','shieldCombo']},
  bowalamut:{n:'Bow of Alamut', t:'r', range:40, hands:2, kw:['assault','critical','ignoreArmour']},
  bowlethe:{n:'Bow of Lethe', t:'r', range:24, hands:1, kw:['assault']},   // Special Ammunition : +2 dés de blessure OU Ignore Armour, au choix avant le jet de blessure (voir resolveAttack)
  belcher:{n:'Corruption Belcher', t:'r', range:8, hands:2, kw:['flamethrower','ignoreArmour','gas']},
  flamecannon:{n:'Flame Cannon', t:'r', range:12, hands:1, kw:['assault','ignoreArmour','fire','heavy','flamethrower']},
  gasgl:{n:'Gas Grenade Launcher', t:'r', range:36, hands:2, blast:3, injD:-1, kw:['ignoreCover','ignoreArmour','gas','heavy']},
  infested:{n:'Infested Rifle', t:'r', range:18, hands:2, kw:['armourPiercing']},
  jezzail:{n:'Jezzail', t:'r', range:18, hands:2, kw:[]},
  locust:{n:'Locust Spitter', t:'r', range:18, hands:2, injD:-1, kw:['ignoreArmour']},
  murad:{n:'M.U.R.A.D Bombard', t:'r', range:36, hands:1, dice:1, blast:3, kw:['scatter','heavy']},
  mjezzail:{n:'Masterworks Jezzail', t:'r', range:36, hands:2, dice:1, kw:['critical']},
  mgrandcannon:{n:'Mobile Sultanate Grand Cannon', t:'r', range:48, hands:1, injD:2, kw:['ignoreArmour','heavy']},
  musket:{n:'Mousquet', t:'r', range:18, hands:2, injD:-1, kw:[]},
  ophidian:{n:'Ophidian Rifle', t:'r', range:30, hands:2, kw:['heavy']},
  punt:{n:'Punt Gun', t:'r', range:18, hands:2, dice:1, injD:1, kw:['shotgun','shrapnel','heavy']},
  putrid:{n:'Putrid Shotgun', t:'r', range:12, hands:2, dice:1, kw:['shotgun','assault','shieldCombo','infection']},
  cannonade:{n:'Sacred Cannonade', t:'r', range:48, hands:1, injD:2, kw:['ignoreArmour','heavy']},
  serpent:{n:'Serpent Assault Gun', t:'r', range:36, hands:2, auto:2, kw:['assault','gas','heavy']},
  siegejez:{n:'Siege Jezzail', t:'r', range:30, hands:2, injD:1, kw:['heavy']},
  grandcannon:{n:'Sultanate Grand Cannon', t:'r', range:48, hands:1, injM:2, kw:['ignoreArmour','heavy','deployable']},
  tormchain:{n:'Tormentor Chain', t:'r', range:10, hands:1, kw:['ignoreCover','ignoreLong','assault','shrapnel']},
  mortar:{n:'Trench Mortar', t:'r', range:36, hands:2, blast:3, injD:1, kw:['ignoreCover','scatter','fire','heavy']},
  viscera:{n:'Viscera Cannon', t:'r', range:24, hands:2, dice:2, kw:['heavy']},
  halberdgun:{n:'Halberd-Gun', t:'r', range:24, hands:2, injD:1, kw:['assault','block','cumbersome','heavy','shieldCombo']},
  gascenser:{n:'Gas Censer', t:'r', range:6, hands:1, blast:6, kw:['ignoreArmour','gas','reload','ignoreCover']},
  // ---- Grenades ----
  demonic:{n:'Demonic Aura Grenade', t:'g', range:8, blast:3, deadlyLight:true, kw:['ignoreCover','assault','ignoreArmour','scatter','fumble']},   // Deadly Light : sang doublé, souffle sans ligne de vue
  holy:{n:'Holy Grenade', t:'g', range:8, blast:2, kw:['assault','fumble','ignoreCover','ignoreLong','shrapnel']},
  molotov:{n:'Molotov Cocktail', t:'g', range:6, injD:-1, critIgnoreArmour:'Liquid Fire', kw:['ignoreCover','ignoreLong','assault','fire','fumble']},
  parasite:{n:'Parasite Grenade', t:'g', range:8, kw:['ignoreCover','ignoreLong','assault']},
  warcross:{n:'War-Cross', t:'g', range:8, kw:['ignoreLong','assault']},
  // ---- Mêlée ----
  atank:{n:'Anti-Tank Hammer', t:'m', hands:2, injD:1, dangerous:true, kw:['critical','ignoreArmour','risky']},
  assdagger:{n:"Assassin's Dagger", t:'m', hands:1, injM:1, kw:['critical']},
  atonebell:{n:'Atonement Bell', t:'m', hands:1, kw:[]},
  bayonet:{n:'Baïonnette', t:'m', hands:2, kw:['cumbersome','shieldCombo']},
  beelzaxe:{n:"Beelzebub's Axe", t:'m', hands:2, injD:2, kw:['heavy','infection']},
  butcherbay:{n:'Butcher Bayonet', t:'m', hands:2, injD:1, kw:['cumbersome','shieldCombo']},
  coinhammer:{n:'Coin Hammer', t:'m', hands:2, injD:1, kw:['heavy']},
  jawbone:{n:"Donkey's Jawbone", t:'m', hands:1, injD:2, kw:[]},
  exeaxe:{n:"Executioner's Axe", t:'m', hands:2, injD:2, cleave:2, kw:['critical']},
  flail:{n:'Fléau / Scourge', t:'m', hands:1, dice:1, unwieldy:true, kw:[]},
  khanjar:{n:'Golden Khanjar', t:'m', hands:1, injM:1, cleave:2, kw:[]},
  gflail:{n:'Great Flail / Scourge', t:'m', hands:2, dice:1, injD:1, kw:['cumbersome','heavy']},
  headtaker:{n:'Head Taker', t:'m', hands:1, kw:[]},
  kilij:{n:'Kilij', t:'m', hands:1, injM:1, kw:['critical']},
  lochaber:{n:'Lochaber Axe', t:'m', hands:2, injD:2, kw:['block','critical','cumbersome','heavy']},
  malebranche:{n:'Malebranche Sword', t:'m', hands:2, kw:['deadly','heavy']},
  mamlukgs:{n:'Mamluk Greatsword', t:'m', hands:2, injD:1, kw:['critical']},
  pestfang:{n:'Pestilent Fang', t:'m', hands:2, injM:1, kw:['heavy']},
  plague:{n:'Plague Blade', t:'m', hands:1, kw:['infection']},
  shotel:{n:'Shotel', t:'m', hands:1, kw:['critical']},
  tanksplit:{n:'Tank-Splitter Sword', t:'m', hands:2, injD:1, kw:['critical','cumbersome']},
  zulfiqar:{n:'Titan Zulfiqar', t:'m', hands:1, injM:2, kw:['critical','heavy']},
  torture:{n:'Torture Instrument', t:'m', hands:2, kw:[]},
  vivisector:{n:'Vivisector', t:'m', hands:2, kw:['block','cumbersome']},
});
['bolt','semi','arifle','shotgun','ashotgun','smg','blackspot','putrid','infested','musket'].forEach(k => { if(WEAPONS[k]) WEAPONS[k].lug = true; });

Object.assign(ARMOURS, {
  alchemist:{n:'Alchemist Armour', mod:-2, negate:['fire','gas']},
  cobar:{n:'Armour of Cobar', mod:-3},
  fly:{n:'Armour of the Fly', mod:-2, negate:['shrapnel']},
  aurum:{n:'Aurum Shroud', mod:-2},
  celtic:{n:'Celtic Machine Armour', mod:-3},
  damascus:{n:'Damascus Armour', mod:-2},
  ducal:{n:'Ducal Winged Armour', mod:-3},
  palaquin:{n:'Foetid Palaquin', mod:-1},
  holyicon:{n:'Holy Icon Armour', mod:-1},
  infernal:{n:'Infernal Iron Armour', mod:-2},
  ragged:{n:'Ragged Vestments', mod:0},
  sarcophagus:{n:'Sarcophagus Mine', mod:-3},
  tankpal:{n:'Tank Palanquin', mod:-3, bulky:true},
  tarnished:{n:'Tarnished Armour', mod:-2, negate:['gas']},
});
Object.assign(SHIELDS, {
  blackgrail:{n:'Black Grail Shield', mod:-1},
  fire:{n:'Fire Shield', mod:-1},
  heavyballistic:{n:'Heavy Ballistic Shield', mod:0},
  holyicon:{n:'Holy Icon Shield', mod:-1},
  kalkan:{n:'Iron Wall Kalkan', mod:0},
});

// ----- Correspondance nom affiché (site) -> identifiant interne -----
const normName = s => (s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const NAME2ID = {};
for(const id in WEAPONS) NAME2ID[normName(WEAPONS[id].n)] = id;
Object.assign(NAME2ID, {
  'bolt action rifle':'bolt', 'bolt action':'bolt', 'sword axe':'sword', 'greatsword axe':'gsword', 'great hammer maul':'hammer', 'great hammer':'hammer',
  'trench knife':'knife', 'trench club':'club', 'automatic rifle':'arifle', 'automatic shotgun':'ashotgun', 'heavy shotgun':'hshotgun', 'machine gun':'mg',
  'submachine gun':'smg', 'semi automatic rifle':'semi', 'sniper rifle':'sniper', 'anti materiel rifle':'amr', 'automatic pistol':'apistol',
  'silenced pistol':'spistol', 'heavy flamethrower':'hflame', 'grenade launcher':'gl', 'flamethrower':'flame', 'frag grenades':'frag', 'gas grenades':'gasg',
  'incendiary grenades':'inc', 'satchel charge':'satchel', 'frag grenade':'frag', 'gas grenade':'gasg', 'incendiary grenade':'inc', 'wreckers torch':'torch',
  'musket':'musket', 'flail scourge':'flail', 'great flail scourge':'gflail', 'm u r a d bombard':'murad', 'murad bombard':'murad', 'war cross':'warcross',
  'misericordia':'miseri', 'infernal bombs':'bomb', 'infernal bomb':'bomb', 'infernal mine':'mine', 'infernal gas bombs':'bomb', 'ba onnette':'bayonet', 'mousquet':'musket', 'trench shovel':'shovel', 'pistol':'pistol', 'shotgun':'shotgun', 'jezzail':'jezzail',
});
const ARM_NAME2ID = {}; for(const id in ARMOURS) ARM_NAME2ID[normName(ARMOURS[id].n)] = id;
Object.assign(ARM_NAME2ID, {'standard armour':'std', 'reinforced armour':'reinf', 'machine armour':'machine', 'engineer body armour':'eng'});
const SHIELD_NAME2ID = {}; for(const id in SHIELDS) SHIELD_NAME2ID[normName(SHIELDS[id].n)] = id;
SHIELD_NAME2ID['trench shield'] = 'trench';
const EQUIP_NAME2ID = {'combat helmet':'helm', 'gas mask':'mask', 'medi kit':'medi'};
Object.assign(NAME2ID, {
  'polearm':'polearm', 'boarding axe':'baxe', 'hellblade':'hellblade', 'sacrificial blade':'sblade', 'tartarus claws':'claws', 'hull drill':'drill', 'blasphemous staff':'staff',
  'trench knife':'knife', 'trench club':'club', 'sword axe':'sword', 'pistol':'pistol', 'shotgun':'shotgun', 'bolt action rifle':'bolt', 'greatsword axe':'gsword',
});

// Armes naturelles et effets spéciaux (Court des Sept Têtes)
Object.assign(WEAPONS, {
  stingers:{n:'Aiguillons (Poison Stingers)', t:'m', hands:0, cleave:2, kw:['shrapnel']},
  ironclaws:{n:'Griffes de fer (Iron Clawed Hands)', t:'m', hands:0, cleave:2, kw:['critical']},
  tenderizer:{n:'Tenderizer Maul', t:'m', hands:2, injM:1, sweep:true, kw:['heavy']},
});
WEAPONS.headtaker.ambush = true; WEAPONS.torture.torture = true; WEAPONS.ophidian.invert = true; WEAPONS.bowlethe.ammo = true;
Object.assign(NAME2ID, {'tenderizer maul':'tenderizer', 'tenderiser maul':'tenderizer', 'poison stingers':'stingers', 'iron clawed hands':'ironclaws'});

WEAPONS.tormchain.chain = true;
