'use strict';
// ===== Version des règles embarquées =====
// À changer à chaque modification des données de règles (coûts, profils, armureries, effets).
// Elle est enregistrée dans les sauvegardes et comparée entre l'hôte et l'invité en ligne.
// Passer edition à '1.1' quand les données de faction auront été alignées sur les compendiums v1.1.
const RULES_VERSION = {id:'1.0-tc.2', edition:'1.0', label:'Règles 1.0 (données Trench Companion, oct. 2026)'};

// ===== Données de jeu : armes, armures, équipements, factions =====
// Sources : trench-companion.com/compendium (règles de base, Heretic Naval Raiders, New Antioch).
// Les coûts marqués est:true n'ont pas pu être lus sur le site (page en erreur) : ils sont estimés.

const WEAPONS = {
  // ---- Distance ----
  pistol:   {n:'Pistolet', t:'r', range:12, hands:1, kw:['pistol']},
  apistol:  {n:'Pistolet automatique', t:'r', range:12, hands:1, auto:2, kw:['assault','pistol']},
  spistol:  {n:'Pistolet silencieux', t:'r', range:12, hands:1, kw:['assault','pistol']},
  bolt:     {n:'Fusil à verrou', t:'r', range:24, hands:2, kw:[]},
  semi:     {n:'Fusil semi-automatique', t:'r', range:24, hands:2, kw:['assault']},
  arifle:   {n:'Fusil automatique', t:'r', range:24, hands:2, auto:2, kw:['assault']},
  shotgun:  {n:'Fusil à pompe', t:'r', range:12, hands:2, dice:1, kw:['shieldCombo']},
  ashotgun: {n:'Fusil à pompe auto', t:'r', range:12, hands:2, dice:1, kw:['assault','shieldCombo']},
  hshotgun: {n:'Fusil à pompe lourd', t:'r', range:12, hands:2, dice:1, injD:1, kw:['heavy','shieldCombo']},
  smg:      {n:'Pistolet-mitrailleur', t:'r', range:16, hands:2, kw:['assault','shieldCombo']},
  mg:       {n:'Mitrailleuse', t:'r', range:36, hands:2, auto:3, kw:['heavy','reload']},
  sniper:   {n:'Fusil de précision', t:'r', range:48, hands:2, dice:1, kw:['critical','risky']},
  amr:      {n:'Fusil antimatériel', t:'r', range:36, hands:2, injD:1, kw:['critical','ignoreArmour','heavy']},
  flame:    {n:'Lance-flammes', t:'r', range:8, hands:2, injD:-1, kw:['flamethrower','fire','ignoreArmour']},
  hflame:   {n:'Lance-flammes lourd', t:'r', range:10, hands:2, injD:-1, auto:2, kw:['flamethrower','fire','ignoreArmour','heavy']},
  gl:       {n:'Lance-grenades', t:'r', range:36, hands:2, blast:3, kw:['ignoreCover','shrapnel','heavy']},
  bomb:     {n:'Bombe infernale', t:'r', range:36, hands:2, blast:3, kw:['scatter','shrapnel','reload','ignoreCover','ignoreLong']},
  mine:     {n:'Mine infernale', t:'r', range:36, hands:2, blast:3, kw:['scatter','shrapnel','reload','ignoreCover','ignoreLong']},
  // ---- Grenades ----
  frag:     {n:'Grenade à fragmentation', t:'g', range:8, blast:2, kw:['ignoreCover','ignoreLong','assault','shrapnel']},
  gasg:     {n:'Grenade à gaz', t:'g', range:8, blast:3, injD:-1, kw:['ignoreCover','ignoreLong','assault','ignoreArmour','gas']},
  inc:      {n:'Grenade incendiaire', t:'g', range:8, kw:['ignoreCover','ignoreLong','assault','fire']},
  satchel:  {n:'Charge de démolition', t:'g', range:6, blast:3, injD:1, kw:['ignoreCover','ignoreArmour','scatter','heavy','consumable']},
  // ---- Mêlée ----
  unarmed:  {n:'Mains nues', t:'m', hands:0, kw:[]},
  knife:    {n:'Couteau de tranchée', t:'m', hands:1, dice:-1, kw:[]},
  club:     {n:'Massue de tranchée', t:'m', hands:1, kw:[]},
  sword:    {n:'Épée / Hache', t:'m', hands:1, kw:['critical']},
  polearm:  {n:'Arme d\'hast', t:'m', hands:2, kw:['block','cumbersome','shieldCombo']},
  hammer:   {n:'Grand marteau / Maillet', t:'m', hands:2, injM:1, kw:['heavy']},
  gsword:   {n:'Grande épée / hache', t:'m', hands:2, injD:1, kw:['critical','heavy']},
  baxe:     {n:'Hache d\'abordage', t:'m', hands:1, kw:['armourPiercing','critical','risky']},
  hellblade:{n:'Lame infernale', t:'m', hands:2, injD:1, kw:['fire']},
  sblade:   {n:'Lame sacrificielle', t:'m', hands:1, injM:2, kw:['risky']},
  torch:    {n:'Torche du démolisseur', t:'m', hands:2, kw:['armourPiercing','block','fire','cumbersome','shieldCombo']},
  claws:    {n:'Griffes du Tartare', t:'m', hands:2, cleave:2, kw:['critical','cumbersome']},
  drill:    {n:'Foreuse de coque', t:'m', hands:1, kw:['critical','ignoreArmour','risky']},
  staff:    {n:'Bâton blasphématoire', t:'m', hands:1, kw:['critical','fire']},
  shovel:   {n:'Pelle', t:'m', hands:2, kw:[]},
  miseri:   {n:'Miséricorde', t:'m', hands:1, kw:['despatch']},
};

const ARMOURS = {
  none:  {n:'Aucune', mod:0},
  std:   {n:'Armure standard', mod:-1},
  reinf: {n:'Armure renforcée', mod:-2},
  machine:{n:'Armure mécanisée', mod:-3, bulky:true},
  eng:   {n:'Armure d\'ingénieur', mod:-2, negate:['shrapnel']},
};
const SHIELDS = { none:{n:'Aucun', mod:0}, trench:{n:'Bouclier de tranchée', mod:-1} };
const EQUIP = {
  helm: {n:'Casque de combat', neg:'shrapnel'},
  mask: {n:'Masque à gaz', neg:'gas'},
  medi: {n:'Medi-Kit'},
};
EQUIP['combat helmet'] = {n:'Combat Helmet', neg:'shrapnel'}; EQUIP['gas mask'] = {n:'Gas Mask', neg:'gas'};   // ids du compendium (armureries des bandes)

const KW_TEXT = {
  assault:'Assaut : peut tirer puis charger/combattre', pistol:'Pistolet', critical:'Critique : +2 dés de blessure sur un critique',
  heavy:'Lourd : pas de bonus de charge, pas de déplacement après tir', cumbersome:'Encombrant', block:'Parade : -1D contre une charge',
  shieldCombo:'Combo bouclier', ignoreArmour:'Ignore l\'armure', armourPiercing:'Perce-armure (-1 au malus d\'armure)',
  ignoreCover:'Ignore le couvert', ignoreLong:'Ignore la longue portée', risky:'Risqué', reload:'Rechargement : fin d\'activation',
  fire:'Feu : +1 marqueur de sang', gas:'Gaz : +1 marqueur de sang', shrapnel:'Éclats : +1 marqueur de sang',
  scatter:'Dispersion', flamethrower:'Réussite automatique', consumable:'Usage unique', despatch:'Achever : ignore l\'armure si cible à terre',
  // Mots-clés repris des armureries ; leur effet n'est pas encore simulé (voir docs/regles-1.1).
  shotgun:'Fusil à pompe : à longue portée, -1 dé de blessure au lieu de -1 dé (effet non simulé)',
  held:'Tenu : occupe une main, ne peut être lâché ; seulement une arme à 1 main ou un bouclier en plus (effet non simulé)',
  impervious:'Imperméable : Ignore l\'armure n\'annule pas les malus de blessure de cet objet (effet non simulé)',
  deployable:'Déployable : représenté par une figurine ou un décor installé en cours de partie (effet non simulé)',
  cover:'Couvert : le porteur bénéficie des modificateurs de couvert (effet non simulé)',
  fumble:'Maladresse : sur un jet de 2 ou moins, l\'attaque touche son auteur (effet non simulé)',
  skirmisher:'Tirailleur : peut esquiver de D3" avant une charge ennemie (effet non simulé)',
};

