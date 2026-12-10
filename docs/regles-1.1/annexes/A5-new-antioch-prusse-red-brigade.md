# Audit New Antioch et variantes — compendiums officiels (v1.1, déc. 2026) vs Trenchboard

Sources officielles : `The-Principality-of-New-Antioch-Compendium` (mention « Version 1.1 », pages d'après le sommaire), `Free-State-of-Prussia-Compendium` (pas de numéros de page exploitables : je cite la section), `The-Red-Brigade-1.0.2` (le fichier affiche « ver 1.5 », changements depuis 1.4 : Remember the Fallen, Special Training, Channeled Sorrow).
Outil : `scrape/comp2.txt` (lignes citées `c2:N`), `scrape/extra.txt` (`ex:N`), `scrape/actions.txt`, et code (`fichier:ligne`).

Remarques de méthode :
- Dans `comp2.txt`, les lignes `R|` sont tronquées à ~150 caractères et les capacités des `U|` à ~100 : la fin de certains textes de l'outil n'a pas pu être lue (signalé en « Incertain »).
- Chaque armurerie de l'outil contient **deux listes à la suite** (la seconde, après `Musical Instrument`, reprend un sous-ensemble avec parfois un autre prix, ex. Incendiary Grenades 15 puis 10). `findItem` (roster.js:39) prend la première occurrence : c'est donc le premier prix qui s'applique.
- Node n'est pas installé sur la machine : aucune exécution, tout est lu statiquement.
- « Non simulé » = aucune occurrence du nom dans engine.js / actions.js / extras.js / items*.js / weapons2.js / data.js / roster.js. Les capacités de type ACTION non codées restent proposées en bouton « manuel » (actions.js:243).

---

## 1. The Principality of New Antioch (`fc_newantioch`, c2:69-134)

### Règles de bande

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Fireteams / Concentrated Attack | 2 Fireteams de 2 modèles ; 3 marqueurs de sang pour convertir en Bloodbath les jets de blessure du 2e modèle sur une cible déjà touchée par son binôme dans la même activation conjointe, même si la cible n'est pas à terre (p.6) | c2:70 ; engine.js:677 (`fireteamBB` → coût 3) ; actions.js:291 (activation conjointe) | règle | conforme |
| Trench Moles (3e taupe) | 3e Trench Mole autorisée si la **Threshold Value de la partie** ≥ 1000 ducats, y compris en partie isolée (p.11) | extras.js:336 : 3e autorisée si le **coût total du roster** ≥ 1000 | règle | faible |

### Profils

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Combat Engineer — Tir / Mêlée | Tir **+1 DICE**, Mêlée **+0 DICE** (p.12, recoupé raw + txt) | c2:129 : Tir `+0D`, Mêlée `+1D` (idem dans toutes les variantes : c2:1257, 1329, 1404, 1481, 1558, 1697) | stat | **fort** |
| Combat Engineer — armure | Profil Armure -2 (Engineer Body Armour INNATE incluse) ; Shovel INNATE ; tout Battlekit sauf Armure | c2:129 armure 0 + kit fixe `eng` (data.js:55, mod -2, negate shrapnel) : résultat identique | stat (présentation) | conforme |
| Engineer Body Armour — Ballistic Box Armour | -1 dé de blessure contre les jets SHRAPNEL, même avec IGNORE ARMOUR (p.12) | data.js:55 : seulement -2 et Negate Shrapnel ; malus de dé non simulé | règle | moyen |
| Combat Engineer — Battlefield Demolition | Ignore HEAVY pour 1 Satchel Charge (toujours 1 seul objet HEAVY) | Non simulé : roster.js:149 marque `heavy` dès qu'une arme lourde est portée sans Strong | règle (simulation) | moyen |
| Combat Engineer — Defuse Mine / Set Mine | Defuse : jet risqué au contact, retire MINED. Set Mine : jet +2D (non risqué), terrain ≤ 8"x8" | Non simulés (Set Mine = bouton manuel ; texte d'actions.txt écrit pour le « Sultanate Sapper ») | règle (simulation) | faible |
| Shock Trooper — Assault Drill | Ignore HEAVY pour 1 arme de mêlée | Non simulé (même mécanisme roster.js:149) | règle (simulation) | moyen |
| Mechanized Heavy Infantry — armure | Profil -2/-3, armure INNATE, 85 (Reinforced) ou 95 (Machine) ; tout Battlekit sauf Armure (p.13) | c2:130 armure 0 + kit `reinf` ; upgrade « Machine Armour » +10 (extras.js:26) : équivalent | stat (présentation) | conforme |
| Combat Medic — armure | Profil -1, kit INNATE (Standard Armour, Gas Mask, Medi-kit, Misericordia) (p.13) | c2:131 armure 0 + kit fixe : équivalent | stat (présentation) | conforme |
| Combat Medic — Finish the Fallen | +1 dé de blessure en mêlée si la cible est à terre et n'a ni BLACK GRAIL ni DEMONIC | Non simulé (seul le mot-clé `despatch` de la Misericordia existe, data.js:47) | règle (simulation) | moyen |
| Sniper Priest — Absolute Faith | Ajout : en campagne, la blessure « Lost an Eye » compte comme Full Recovery (p.10) | engine.js:611 (`noBlood` sur les tirs) ; pas de campagne dans l'outil | règle (texte) | faible |
| Trench Cleric — God is With Us! | Bénédiction sur « un modèle ami à 6" » (p.10) ; le compendium Prusse écrit « le Feldkaplan ou un modèle ami à 6" » | actions.js:223, ui.js:744 : soi-même ou ami à 6" | règle | voir Incertain |
| Textes d'ACTION (Aim, God is With Us!, Fortify, Arise…) | Les clauses « en cas d'échec, rien ne se passe et l'activation se termine » ont disparu (couvert par la règle générale des jets risqués) | scrape/actions.txt (anciens textes) | règle (texte) | faible |

### Armurerie (p.7-8)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | **40** ducats, Limit 2 | c2:76 : **50**, limite 2 | coût | **fort** |
| Incendiary Grenades | **10** ducats, Limit 2 | c2:100 : **15** (le doublon c2:122 à 10 n'est pas utilisé) | coût | moyen |
| Heavy Ballistic Shield | 15, **réservé aux modèles en Machine Armour**, Shield Combo, mot-clé COVER | c2:88 : aucune restriction ; weapons2.js:88 `mod:0`, COVER non simulé | restriction + simulation | moyen |
| Machine Armour | 50, ELITE et MHI seulement, Limit 1 hors MHI ; -3 ; Bulky (pas de Trench Shield, bonus de charge D3, socle porté à 40 mm) ; Standfast (À terre → Touche légère) | c2:87 (50, limite 1, Elite only) + upgrade MHI ; data.js:54 `bulky` → charge D3 (actions.js:104). **Non simulés** : Standfast (seul `tankpal` a `steadfast`, extras.js:135), socle 40 mm pour un Élite (extras.js:123 ne traite que `celtic`), interdiction du Trench Shield | règle (simulation) | moyen |
| Satchel Charge | 15, Limit 3 **(1 par modèle)** | c2:105 : 15, limite 3 (un seul emplacement grenade par modèle : équivalent) | restriction | conforme |
| Combat Helmet | 5, mot-clé **Headgear** | c2:89 : pas de mot-clé ; unicité Headgear gérée seulement pour Pride (pride.js:33) | mot-clé | faible |
| Bayonet / Polearm | Colonne restriction : « Shield Combo » seulement | c2:78, 81 : Cumbersome(+Block) en plus (profil d'arme générique) | mot-clé | voir Incertain |
| Troop Flag (1 gloire) | Pas de limite indiquée | ex:4/66 : limite 1, Held+Leader | restriction | faible |
| Field Shrine 2 gloire, Martyrdom Pills 1 gloire (ELITE, Limit 2) | p.7 | ex:34, ex:35 | — | conforme |
| Objets de gloire hors compendium | Le compendium ne liste que Field Shrine, Martyrdom Pills, Troop Flag | ex:6-41 : Sniper Scope, RPG, Salvage Golem, Knighthood, Smokescreen, Field Hospital, Resurrection Engine, Battlefield Title, Book of Battle Prayers, Ducal Winged Armour, Great Banner of New Antioch, Trench Dog Ownership (x3) | supprimé ? | voir Incertain |
| Survivor Yeoman | Absent du compendium | ex:114 (`MU`, 30 ducats, toutes variantes) | supprimé ? | voir Incertain |

---

## 2. Free State of Prussia (`fc_newantioch_fc_stortruppenofthefreestateofprussia`, c2:1331-1405)

Compendium autonome, mais toujours « Warband Variant » de New Antioch avec le mot-clé NEW ANTIOCH.

### Nom, structure et règles

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Nom de la variante | « Free State of Prussia » | « Stoßtruppen of the Free State of Prussia » (c2:1331) | renommé | moyen |
| Lieutenant | **Hauptmann** (1, 70) | « Lieutenant » (c2:1398) | renommé | moyen |
| Trench Cleric | **Feldkaplan** (0-1, 60) | « Trench Cleric » (c2:1399) | renommé | moyen |
| Yeoman | **Prussian Yeomen** (30), **aucune capacité** | « Yeoman » avec le texte Trench Mole affiché (c2:1401) ; pas d'upgrade Infiltrator (extras.js:6) | renommé + règle | faible |
| Shocktrooper | **Stosstruppen** (2-8, 45) : Shock Charge, Forward Positions, Athleticism ; pas d'Assault Drill | « Shocktrooper » 2-8 (c2:1402) ; Assault Drill retiré (extras.js:80) | renommé | moyen |
| Règles spéciales | Seulement 2 règles : Expert Fireteams (3 Fireteams + Concentrated Attack) et Masters of the Grenade (+4" aux grenades) | 9 lignes `R|` (c2:1332-1340) : Feldkaplane, Forward Positions, Lightly Armoured, Light Melee, Athleticism, Specialised Equipment, Troop Selection en plus | règle (restructuration : contenu désormais porté par les profils et l'armurerie) | faible |
| Expert Fireteams | 3 Fireteams | factions.js:147 (lit « up to 3 Fireteams »), ui.js:239 | règle | conforme |
| Masters of the Grenade | +4" | extras.js:122 | règle | conforme |
| Athleticism / Rapid Assault | +5 ducats, Hauptmann et Stosstruppen ; +1D au jet risqué de Dash | ex:111 ; extras.js:79 ; actions.js:88 | règle | conforme |
| Forward Positions | 2 Stosstruppen INFILTRATOR à +10 | ex:110 (limite 2) ; extras.js:79 | règle | conforme |

### Profils

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Combat Engineer | Tir +1 / Mêlée +0, armure -2 | c2:1404 : `+0D / +1D` | stat | **fort** |
| Combat Engineer — capacités | La fiche Prusse ne liste que Defuse Mine, Fortify, Set Mine (pas de Battlefield Demolition) | c2:1404 : les 4 capacités | règle | voir Incertain |
| Feldkaplan — God is With Us! | Bénédiction sur le Feldkaplan ou un ami à 6" | ui.js:744 | règle | conforme |
| Feldkaplan — Battlekit | Armureries New Antioch **et** Prusse | Armurerie Prusse seule (c2:1341+) | règle | faible |
| Combat Medic — Battlekit | Tout Battlekit **sauf Armure** | Armure verrouillée par le kit fixe (factions.js:60) | règle | conforme |
| Hauptmann, Sniper Priest (0-1), MHI (0-1, 85/95), Combat Medic (0-1), Combat Engineers (0-2) | Coûts, disponibilités, stats, socles, mots-clés | c2:1398-1405 | — | conforme |

### Armurerie (section « Armoury Tables »)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | **40**, Limit 1 | c2:1346 : **50**, limite 1 | coût | **fort** |
| Sniper Rifle | 35, **Limit 2** | c2:1344 : limite **3** | limite | moyen |
| Incendiary Grenades | **15**, Limit 2 (le compendium New Antioch dit 10) | c2:1373 : 15 | coût | voir Incertain |
| Heavy Ballistic Shield | Modèles en Machine Armour seulement | c2:1360 : sans restriction | restriction | moyen |
| Machine Armour | 50, Hauptmann et MHI seulement (pas de « Limit 1 ») | c2:1359 : limite 1, Lieutenant only (le Hauptmann est unique : équivalent) | restriction | conforme |
| Holy Smoke | 15, Feldkaplan only (pas de limite écrite ; Feldkaplan 0-1) ; Chemical Incense : NEGATE FEAR et -1 dé de blessure subi | c2:1358 (limite 1, Trench Cleric only) ; items.js:11, engine.js:356 | restriction (nom du porteur à renommer) | conforme |
| Tank-Splitter Sword | 15, Limit 2, 2 mains, +1 dé de blessure, CRITICAL, CUMBERSOME ; **Melt Armour** : si la cible a une armure/bouclier (ou Armure ≤ -1), un dé est posé d'office sur 6 ; non affectée par le Patron Skill Dragonslayer | c2:1357 ; weapons2.js:62 (injD +1, critical, cumbersome) ; **Melt Armour non simulé** | règle (simulation) | moyen |
| Martyrdom Pills | Absent de l'armurerie Prusse | ex:35 : Prusse non incluse | — | conforme |
| Field Shrine (2 gloire), Troop Flag (1 gloire) | Présents | ex:34, ex:4 | — | conforme |
| Automatic Pistol (Limit 3, sans ELITE only), Automatic Rifle (L1), Automatic Shotgun (L2), SMG (**L4**), Heavy Shotgun (L2), Flamethrower (L3), Heavy Flamethrower (L1), Satchel Charge (L3), Reinforced Armour (Hauptmann + MHI), pas de Grenade Launcher, mêlée et équipement standard | — | c2:1342-1378 | — | conforme |

---

## 3. Éire Rangers (`fc_newantioch_fc_eirerangers`, c2:1260-1330) — officiel p.17

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | 40 (armurerie New Antioch) | c2:1276 : 50, MHI only | coût | **fort** |
| Incendiary Grenades | 10 | c2:1300 : 15 | coût | moyen |
| Combat Engineer | Tir +1 / Mêlée +0 | c2:1328 : `+0D / +1D` (0-4 conforme) | stat | **fort** |
| Heavy Ballistic Shield | Machine Armour seulement (donc MHI seul ici) | c2:1286 : sans restriction | restriction | moyen |
| Noms de profils | Lieutenant, Trench Cleric (pas de nom propre) | « Eire Lieutenant », « Eire Warrior Priest » (c2:1323-1324) | renommé (choix outil) | faible |
| Carnyx | Un Musical Instrument peut recevoir FEAR sans surcoût | Objet séparé « Carnyx » 15, limite 1 (c2:1306), pas de Musical Instrument ordinaire ; extras.js:120 | règle (présentation) | faible |
| Arise and be Healed! / Away Serpents! | Trench Clerics (0-2) : remplacent Onward Christian Soldiers | c2:1324 conforme ; **non simulés** (boutons manuels) | règle (simulation) | moyen |
| Trench Moles | Aucune règle ne les interdit ici (3e à 1000 de seuil) | Upgrade Infiltrator limite 2 venant du scrape (c2:1326) ; `isNA` exclut Éire (extras.js:6) → pas de 3e | règle | faible |
| Light Infantry — « Great Axes » | Exception HEAVY pour les Great Axes ; max 3 Great Sword/Axe ; pas pour le MHI | c2:1284 limite 3 ; extras.js:75 (interdit au MHI), extras.js:369 (exception `gsword`, Satchel) | règle | conforme |
| Anointed Ammunition (AP Bullets 5, L2), Berserker (+15, Lieutenant ou 1 Fianna, pas d'armure, NEGATE FEAR, jamais de sang), Fianna (+10), Hit & Run (-1D), Loose Formation, Strong in Faith (0-2), 1 MHI, 0-4 Engineers, Satchel L4 | — | c2:1261-1270, ex:108-109, extras.js:74/117/121/368, engine.js:336/365, actions.js:62 | — | conforme |

---

## 4. Kingdom of Alba Assault Detachment (`fc_newantioch_fv_kingdomofalbaassaultdetatchment`, c2:1406-1482) — officiel p.18

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Highland Strength | **Seul le Lieutenant** a STRONG. Les Shock Troopers **remplacent Assault Drill par Reiver Legacy** : ignore HEAVY pour 1 arme de mêlée et peut manier une arme de mêlée à 2 mains comme une arme à 1 main | c2:1415 : « The Lieutenant **and any Shock Troopers** … have STRONG » ; c2:1478 Highland Shocktrooper mot-clé `Strong` + Assault Drill | règle / mot-clé | **fort** |
| Machine Gun | 40, Limit 1 (Strained Supply) | c2:1425 : 50, limite 1 | coût | **fort** |
| Incendiary Grenades | 10 | c2:1450 : 15 | coût | moyen |
| Combat Engineer | Tir +1 / Mêlée +0 | c2:1479 : `+0D / +1D` | stat | **fort** |
| Nom | « Detachment » | « Detatchment » (c2:1406, clé comprise) | renommé (coquille) | faible |
| Heavy Ballistic Shield | Machine Armour seulement | c2:1437 : sans restriction | restriction | moyen |
| Celtic Machine Armour | Règle : les porteurs de Machine Armour gardent un bonus de charge D6" (reste : -3, Bulky hors charge, Standfast) | Objet séparé `celtic` (weapons2.js:74, sans `bulky`), socle 40 mm (extras.js:123) ; Standfast non simulé | règle (simulation) | moyen |
| Rampant Charge | Tous les modèles ont IGNORE DEFENDED OBSTACLE | c2:1418 (texte) ; non simulé | règle (simulation) | faible |
| Dum-Dum Bullets | 5, Limit 3 | c2:1458 ; effet non simulé | règle (simulation) | faible |
| Cold Steel | Moitié prix « la première fois » qu'une arme de mêlée est achetée (exemple : 1re Sword/Axe à 2, suivantes à 4) | extras.js:319 : une seule remise pour toute la bande (1re arme de mêlée du roster) | règle | voir Incertain |
| Bagpipes | Un Musical Instrument devient Bagpipes sans surcoût ; NEGATE FEAR aux amis à 8" | Objet « Bagpipes » 15, limite 1 (c2:1456) ; engine.js:507 | — | conforme |
| Brave (+1D moral), Claymore Smiths (7), Lightly-armoured, Melee-focused (MHI +0/+1), Strained Supply (L1 : Auto Shotgun, GL, MG, Sniper, SMG), Lochaber Axe (20, 2 mains, +2 dés, Block, Critical, Cumbersome, Heavy) | — | actions.js:420 ; c2:1433, 1435-1436, 1480, 1423-1453 ; weapons2.js:56 | — | conforme |

---

## 5. Expeditionary Forces of Abyssinia (`fc_newantioch_fv_expeditionaryforcedofabyssinia`, c2:1483-1559) — officiel p.14-15

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Holy Warrior — capacités | **Remplace God is With Us!** par Blessed Psalm + Arise and be Healed! (garde Onward Christian Soldiers) | c2:1554 : Onward + **God is With Us!** + Blessed Psalm + Arise | règle | **fort** |
| Règle « Holy Warriors » | Renommée **Guardians of Lalibela** | c2:1489 « Holy Warriors » | renommé | faible |
| Abyssinian Healers | 0-2 Combat Medics, **sans mention des Misericordia** | c2:1485 : « …and Misericordia have the Limit: 2 stipulation… » | règle | faible |
| Machine Gun | 40 | c2:1498 : 50 | coût | **fort** |
| Incendiary Grenades | 10 | c2:1523 : 15 | coût | moyen |
| Combat Engineer | Tir +1 / Mêlée +0 | c2:1556 : `+0D / +1D` | stat | **fort** |
| Heavy Ballistic Shield | Machine Armour seulement | c2:1510 : sans restriction | restriction | moyen |
| Weapons of Mobile Warfare | Max 3 armes à distance HEAVY, sans exception écrite | c2:1492 : « …, not counting S… » (tronqué) ; extras.js:350 compte les emplacements d'armes à distance | règle (texte) | faible |
| Shotel — Bypass Shield | 5, Chewa et ELITE, 1 main, CRITICAL ; ignore les malus de blessure des boucliers en mêlée | c2:1530 ; roster.js:19 (Chewa) ; weapons2.js:61 ; **Bypass Shield non simulé** | règle (simulation) | moyen |
| Anfarro | 10, Chewa et ELITE, **Headgear**, Limit 6, **NEGATE FEAR**, +1 DICE Mêlée | c2:1532 ; items.js:10 : seulement +1 Mêlée (pas de Negate Fear, pas de Headgear) | mot-clé (simulation) | moyen |
| Blessed Psalm / Arise and be Healed! | Actions du Holy Warrior | Non simulées (boutons manuels) | règle (simulation) | moyen |
| Holy Water of Lalibela | 3, Limit 5 ; +1D aux jets d'ACTION pouvant retirer sang/infection | c2:1531 ; actions.js:247 (appliqué à Treat seulement) | règle (simulation partielle) | faible |
| Abyssinian Mechanized Infantry | Entrée MHI normale (socle 40 mm), Machine Armour interdite | c2:1557 : nom propre, texte de kit ancien (« Light Machine Armour… 32mm Base »), socle 40 mm, pas d'upgrade Machine Armour | renommé / texte | faible |
| Chewa (+5, +1D par autre ami à 1" de la cible, max +2), Short-Range Marksmanship (Lieutenant + Yeomen, ni grenade ni HEAVY), Vanguard / Flanking (+5, 4 Yeomen, déploiement), Faith of Ethiopia, Chieftain Panoply, 0-2 Medics, Tabot (4 gloire, Holy Warrior, L1, Virtuous Rewards) | — | ex:112, engine.js:489/502, extras.js:84, actions.js:571/604, ex:44, items2.js:111 | — | conforme |

---

## 6. Papal States Intervention Force (`fc_newantioch_fv_papalstatesinterventionforce`, c2:1244-1259 ; armurerie partagée `AR|1`) — officiel p.16

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Armurerie | Celle de New Antioch : Machine Gun 40, Incendiary 10, Heavy Ballistic Shield restreint | Hérite de l'armurerie de base (`AR|1`) : mêmes écarts que la section 1 | coût / restriction | **fort** |
| Combat Engineer | Tir +1 / Mêlée +0 | c2:1257 : `+0D / +1D` | stat | **fort** |
| Far from Home | Pas de Trench Moles | Le Yeoman garde l'upgrade « Infiltrator - 10, Limit: 2 » du scrape (c2:1255) ; aucun filtre trouvé (extras.js:6 n'empêche que l'ajout) | règle | moyen (à vérifier en jeu) |
| Lector | Entrée « Trench Cleric » avec LEADER + Arise and be Healed! | Profil nommé « Lector » (c2:1253) ; Arise non simulé (manuel) | renommé (choix outil) / simulation | faible |
| Specialist Force | 500 ducats et 11 gloire en campagne ; +4 gloire par renfort ; seuil -200 ; partie isolée : -200 ducats, +11 gloire | roster.js:8-9 (-200, plafond 11) ; pas de campagne | règle | conforme (partie isolée) |
| Supreme Blessing / Crucifix (3 gloire, L1, gratuit à la création ; pas de fin d'activation sur jet risqué raté) | — | ex:130 ; extras.js:330 ; engine.js:293/329 | — | conforme |
| Swiss Guard (Lieutenant + 4 modèles NEGATE FEAR gratuit) | — | ex:107 ; roster.js:94 | — | conforme |
| Lieutenant 0-1, Lector obligatoire | — | c2:1252-1253 | — | conforme |

---

## 7. The Red Brigade (`fc_newantioch_fv_redbrigade`, c2:1624-1704) — document « ver 1.5 »

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Armurerie de base | New Antioch v1.1 : Machine Gun 40, Incendiary 10, Heavy Ballistic Shield restreint | c2:1638 (50), c2:1664 (15), c2:1650 | coût / restriction | **fort** |
| Combat Engineer | Tir +1 / Mêlée +0 | c2:1697 : `+0D / +1D` | stat | **fort** |
| Loyal Hound | Jusqu'à 2 chiens **et autant de non-chiens** reçoivent FIRETEAM à **5 ducats chacun** ; ces 2 Fireteams s'**ajoutent** aux 2 de New Antioch | extras.js:88 : upgrade 5 ducats sur le chien seul (limite 2) ; `fireteamLimit` plafonne à 2 Fireteams (factions.js:150-155) | règle | moyen |
| Trench Dog — mots-clés | NEW ANTIOCH | c2:1700-1703 : aucun mot-clé (capacité « Pack Loyalty » à la place) | mot-clé | faible |
| Trench Dog — capacités | The Dogs of War (non promouvable, compte pour le moral), Four Paws (+1D pour Climb, Jump, **Fall**, Dash), Grenade Harness, Loyal Hound, Special Training, Teeth and Claws | c2:1700 : Four Paws (sans Fall), Pack Loyalty, Teeth and Claws ; pas de Dogs of War ni Grenade Harness ; Four Paws non simulé | règle | moyen |
| Trench Dog — Battlekit | Frag Grenades ou Molotov à 5 ducats, rien d'autre | c2:1637 (Frag 5 réservé aux chiens), Molotov 5 ; mais le texte de kit « cannot have any Battlekit » verrouille tous les emplacements (factions.js:70) | règle | moyen (à vérifier en jeu) |
| Special Training (modifié en 1.5) | +5 ducats : Attack Dog (+1 Mêlée) ; Guard Dog (L1 : pas d'INFILTRATOR à 16", charge sans ligne de vue) ; Mercy Dog (L2 : Medi-kit, traîne un ami à terre à mouvement divisé par 2) | Profils séparés à 40 : Guard Dog 0-1, Mercy Dog 0-2, Attack Dog +1D (c2:1701-1703) ; effets Guard/Mercy non simulés | règle (simulation) | faible |
| Remember the Fallen (modifié en 1.5) | Récupère toutes les possessions (Battlekit et objets de gloire) des modèles NEW ANTIOCH morts à l'étape Trauma | c2:1630 (ancien texte, tronqué) ; campagne absente | règle (texte) | faible |
| Crimson Communicant — Strength through Pain | +1D Mêlée par marqueur de sang sur lui ; l'adversaire ne peut pas dépenser ses marqueurs de sang pour pénaliser un jet de Fight | c2:1704 (profil conforme : 75, 0-1, -1/+1, 40 mm, Elite/Strong/Tough) ; **non simulé** | règle (simulation) | moyen |
| Atonement Bell — Channelled Sorrow (modifié en 1.5) | Main secondaire uniquement ; déplace la cible de D3" en ligne droite au lieu d'un jet de blessure ; pas contre un modèle en retraite | weapons2.js:44 (arme sans effet) ; roster.js:54/97 (main secondaire) | règle (simulation) | moyen |
| Blood Cloak | 5, Limit 4, SKIRMISHER | c2:1672 ; SKIRMISHER non simulé | règle (simulation) | faible |
| Glory Hounds (gloire) | Les 2 premiers Glorious Deeds d'un chien rapportent 2 gloire ; chiens de gloire traités comme chiens Red Brigade | Campagne absente ; nombre de chiens ≤ autres modèles validé (extras.js:389) | règle | conforme (partie isolée) |
| Displeasure of the Church, Fury of Saint Ernest (Gunslinger 5, Molotov 5, pas de Troop Flag), No Retreat, Wear and Tear, Red Banner (2 gloire, L1, Block+Held, +2D moral) | — | extras.js:388, 105-107, 137-146, 317, 393-404 ; ex:57 ; items2.js:94 | — | conforme |

---

## Nouveautés / suppressions (synthèse)

- **Aucune nouvelle unité** dans les trois documents. Nouveautés de fond : mot-clé INNATE (kit imposé, armure intégrée au profil), restriction du Heavy Ballistic Shield, Reiver Legacy (Alba), baisse du Machine Gun.
- **Renommages** : variante et 4 profils de Prusse ; règle Guardians of Lalibela ; « Detachment ».
- **Absents des compendiums mais présents dans l'outil** : Survivor Yeoman ; objets de gloire génériques (probablement dans le livre de règles) ; règle « Misericordia Limit 2 » d'Abyssinia ; STRONG des Shock Troopers d'Alba.

## Conforme (vérifié identique)

- Lieutenant, Sniper Priest, Trench Cleric, Yeoman (30, fusil à 5), Shock Trooper, MHI, Combat Medic : coûts, disponibilités, mouvement, tir, mêlée, socles, mots-clés (hors points listés).
- Armurerie de base : toutes les lignes sauf Machine Gun, Incendiary Grenades, Heavy Ballistic Shield (coûts, limites, restrictions ELITE).
- Simulations conformes : Concentrated Attack, Hold Your Fire!, Aim, Absolute Faith, Onward Christian Soldiers (8"), Shock Charge, Expert Medic (+2D), Fortify, charge D3 en Machine Armour, Chewa, Short-Range Marksmanship, Flanking, Rapid Assault, Masters of the Grenade, Holy Smoke, Hit & Run, Berserker, AP Bullets, Carnyx, Bagpipes, Brave, Supreme Pontiff's Crucifix, Tabot, Red Banner, Wear and Tear, No Retreat, Gunslinger.

## Incertain

- **Incendiary Grenades** : 10 dans le compendium New Antioch, 15 dans celui de Prusse. Différence voulue ou tableau non mis à jour ?
- **Prusse — Engineer Body Armour** : le tableau imprime « +1 INJURY DICE, INNATE, RISKY » alors que le profil indique -2 et que New Antioch donne « -2, INNATE, NEGATE SHRAPNEL » : très probablement une coquille. De même, **Battlefield Demolition** manque sur la fiche Prusse (la liste commence par « (continue) » : possible omission de mise en page).
- **God is With Us!** : New Antioch ne mentionne plus le Cleric lui-même comme cible, la Prusse si. L'outil autorise soi-même.
- **Cold Steel** : remise unique pour la bande (outil) ou une par type d'arme (lecture possible de l'exemple) ; texte inchangé.
- **Bayonet / Polearm** : les tableaux d'armurerie n'affichent que « Shield Combo » ; Cumbersome/Block relèvent du profil du livre de règles (hors périmètre).
- **Objets de gloire génériques et Survivor Yeoman** : absents des compendiums de faction, à recouper avec le livre de règles v1.1 (campagne).
- **Red Brigade** : le PDF contient deux versions de la page Trench Dogs (une ancienne avec Guard Dog 12"/4" et Mercy Dog +1D à 3") ; j'ai retenu la première (cohérente avec la liste des changements 1.5). Ce document n'a pas été réaligné sur la v1.1 (pas de INNATE, pas de prix d'armurerie propres).
- **Textes tronqués de l'outil** (non lus en entier) : Specialised Equipment et Troop Selection (Prusse), Weapons of Mobile Warfare (Abyssinia), Strained Supply (Alba), Trench Mole.
- **Non exécuté** : les deux points « à vérifier en jeu » (Infiltrator du Yeoman papal, grenades des chiens) reposent sur la lecture du code, pas sur un test.
