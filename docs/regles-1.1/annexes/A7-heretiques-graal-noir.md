# Audit compendiums v1.1 vs Trenchboard — Hérétiques et Graal noir

Sources officielles lues intégralement : `Heretic-Legions-Compendium` (v1.1, « HL »), `Heretic-Naval-Raiders-Compendium` (1.1, « NR », sans numéros de page : sections citées), `The-Cult-of-the-Black-Grail-Compendium` (v1.1, « BG »), `The-Great-Hunger-1.0.2` (« GH », sans numéros de page).
Côté outil : `scrape/comp2.txt` (lignes citées `c2:N`), `scrape/extra.txt` (`ex:N`), `scrape/actions.txt` (`act:N`), `scrape/court3.txt` (`c3:N`, textes EQ), `scrape/merc.txt`, et le code (`fichier:ligne`).

Remarques de méthode valables pour tout le document :

- Les lignes `R|` et les textes de capacités des lignes `U|` du scrape sont tronqués (~100-150 caractères). La comparaison du texte de règle s'appuie donc sur `actions.txt` / `court3.txt` (textes complets) et sur le code. Quand seul un début de texte était disponible, c'est indiqué en « Incertain ».
- L'outil ne possède pas d'interpréteur générique des textes de capacité : une capacité n'est simulée que si elle figure dans `ABIL_CODE` (`factions.js:45-46`), dans un `hasAb(...)` ou dans un correctif dédié. « Non simulé » ci-dessous signifie : aucune occurrence du nom dans le code hors données/affichage.
- Chaque armurerie du scrape contient une **seconde liste partielle en doublon** après `Musical Instrument` (ex. `c2:243-265` pour Heretic Legion). Elle répète des objets avec parfois un autre coût (Incendiary Grenades 15 puis 10) et réintroduit des objets absents de la première liste (Binoculars, Tartarus Claws chez les Naval Raiders). `findItem` (`roster.js:39`) retient la première occurrence.
- Mots-clés nouveaux en v1.1 rencontrés dans ces compendiums et inconnus de l'outil : `INNATE`, `UNPROMOTABLE`, `LIMITED POTENTIAL`, `FUMBLE`, `IGNORE ELEVATED POSITION`, `HEADGEAR` (stipulation), `IGNORE OFF-HAND` (déjà géré sous `ignoreOffhandWeapon`). Leur définition relève du livre de règles.

---

## 1. Heretic Legion (`fc_hereticlegion`, c2:204-273)

### Règles de bande
Officiel (HL p.6) : bande Fallen, mot-clé HERETIC, **aucune règle spéciale**. Outil : aucune ligne `R|`. Conforme.

### Profils

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Heretic Priest | 80, 1 obligatoire, 6"/+2/+2/0/32mm, HERETIC ELITE LEADER TOUGH (HL p.8) | identique (c2:266) | — | conforme |
| Puppet Master | Jet risqué ; modèle (ami/ennemi) à 12" en vue ; mouvement forcé jusqu'à D6" en ligne droite, toute direction ; peut engager, retraiter, Climb/Jump ; pas de Diving Charge, ne compte pas comme charge. La mention explicite « échec = fin d'activation » a disparu (couvert par la règle Risky) | texte act:13 identique sur le fond ; simulé `actions.js:225,257`, `ui.js:746` | règle (reformulation) | faible |
| Death Commando | 90, 0-1, +1/+2, HERETIC ELITE INFILTRATOR ; Hide (jet risqué +1D, rompu par mouvement/charge/retraite/tir ou ennemi à 1,5") ; Stealth Generator -1D (HL p.9) | identique (c2:267) ; Hide `actions.js:228,284`, Stealth `engine.js:500` | — | conforme |
| Chorister | nom « Chorister », 65, 0-1, -2/+2, HERETIC ELITE FEAR ; Unholy Hymns -1D à 8" (HL p.9) | nom « Heretic Chorister » (c2:268) ; simulé `engine.js:279` | renommé | faible |
| Heretic Trooper / Legionnaire | 30 ; amélioration +10 (tir OU mêlée 0→+1) ; jamais plus de Legionnaires que de Troopers (HL p.10) | 30, upgrade 10 ; validation « max la moitié des Troopers », Legionnaires comptés dans le total (`roster.js:120-125`) | — | conforme (même résultat) |
| Wretched | nom « Wretched of the Legions », 25, -1/-1 ; mots-clés HERETIC, **UNPROMOTABLE** ; Chattel, Dark Blessing, Law of Hell (HL p.11) | « Wretched », mot-clé Heretic seul (c2:273) ; Dark Blessing / Law of Hell `court.js:252-258` | renommé + mot-clé | faible (campagne) |
| Anointed Heavy Infantry | 95, 0-5, +1/+1, armure **-2 déjà incluse au profil**, 32mm, HERETIC STRONG ; Reinforced Armour + Infernal Brand **INNATE** ; tout Battlekit sauf Armure (HL p.11) | armure 0 au profil + kit fixe Reinforced Armour/Infernal Brand (c2:270) : résultat identique | mot-clé (INNATE) | faible |
| Artillery Witch — disponibilité | **0-1** ; Artillery Witch Battery : une 2e si la **Threshold Value de la partie ≥ 1000** (HL p.12) | **0-2** (c2:272) avec ancien texte « coût total des autres modèles… » ; aucune validation dans le code (pas d'occurrence « Artillery Witch » hors données) | règle / dispo | **fort** |
| Artillery Witch — mots-clés | HERETIC, ARTIFICIAL, **LIMITED POTENTIAL**, NEGATE FEAR, NEGATE GAS | sans Limited Potential (c2:272) | mot-clé | faible (campagne) |
| Artillery Witch — capacités | Abiotic Life (-1 dé de blessure vs GAS), Levitate | Abiotic Life `engine.js:357` (accroché au code `levitate`), Levitate codé | — | conforme |
| Infernal Bomb | **1 main**, 36", BLAST 3", IGNORE COVER, **IGNORE ELEVATED POSITION**, IGNORE LONG RANGE, INNATE, RELOAD, SCATTER, SHRAPNEL (HL p.12) | `data.js:24` : **2 mains**, blast 3, scatter/shrapnel/reload/ignoreCover/ignoreLong ; pas d'Ignore Elevated | stat / mot-clé | moyen |
| Infernal Bomb — Duck / Infernal Strike / Mighty Explosion | Duck : -1 dé si couvert ≥½" ; Infernal Strike : DEADLY sur la cible directe (ou si la dispersion tombe sur un socle) ; Mighty Explosion : mouvement forcé D3" (cible : à l'opposé de la Witch ; blast : à l'opposé du point), pas de Climb | texte c3:192 (ancienne formulation de Mighty Explosion) ; **aucune des trois n'est simulée** | règle | moyen |
| War Wolf | nom « War Wolf », 145, 0-1, 8", tir « - », +2, armure -3, 50mm ; HERETIC ARTIFICIAL FEAR NEGATE DIFFICULT TERRAIN TOUGH **UNPROMOTABLE** ; seule capacité : Loping Dash (HL p.13) | « War Wolf Assault Beast », capacité supplémentaire « Assault Beast », pas d'Unpromotable (c2:271) ; Loping Dash non simulé (absent de `actions.js:88`) | renommé / mot-clé / règle | moyen |
| Chainsaw Mouth | « Chainsaw Mouth » : **+1 DICE, +1 INJURY DICE**, IGNORE ARMOUR, INNATE, RISKY | « Chain Maw » : Risky + Ignore Armour seulement (arme générique créée depuis le kit, c2:271) | renommé + stat | **fort** |
| Shredding Claws | **+1 INJURY DICE**, CUMBERSOME, INNATE, RISKY | Risky + Cumbersome seulement (c2:271) | stat | **fort** |

### Armurerie (HL p.6-7)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | **40**, Limit 1 | **50**, limite 1 (c2:209) | coût | moyen |
| Incendiary Grenades | **10** | 15 (c2:229) puis 10 dans le doublon (c2:259) | coût | moyen |
| Hellbound Soul Contract | 5, Limit 3, « Heretic Troopers & Legionnaires only » | 5, limite 3, « Heretic Trooper only » (c2:236) | restriction (équivalent) | faible |
| Combat Helmet | stipulation « Headgear » | pas de stipulation | mot-clé | faible |
| Tartarus Claws | 15, Death Commando only ; 2 mains, CLEAVE 2, CRITICAL, CUMBERSOME ; Harrowing Assault : **une fois par tour**, mouvement 3" sans free strikes puis 2e Fight | coût/restriction ok (c2:234) ; profil `data.js:43` conforme (cleave 2) ; texte c3:116 = ancienne version (pas de « once per Turn ») ; **Harrowing Assault non simulé** | règle | moyen |
| Sacrificial Blade | 23, ELITE, Limit 2 ; 1 main, +2 INJURY MODIFIER, RISKY | `data.js:41` injM 2, risky | — | conforme |
| Blasphemous Staff | 2 gloire (l'encadré indique « 2 👑 », le tableau « 2 ☼ »), ELITE ; CRITICAL, FIRE ; Evil Power +1D hors Dash/tir/mêlée | 2G Elite (ex:22), `data.js:45` ; **Evil Power non simulé** | règle | faible |
| Anti-Materiel Rifle 3 gloire L1 ; Automatic Rifle 2 gloire L2 ; Submachine Gun 2 gloire ; Tormentor Chain 3 gloire L2 ; Hellblade 1 gloire L2 ; Troop Flag 1 gloire L1 | — | ex:20, 18, 19, 24, 21, 4 : identiques | — | conforme |
| Autres lignes (Pistol 6, Shotgun 10, Bolt-Action 10, Semi-Auto 15, Auto Shotgun 15, Flamethrower 30 L3, Grenade Launcher 30 L2, Heavy Flamethrower 55 L2, Silenced Pistol 15 Elite, mêlée standard, Frag 7, Gas 10, Trench Shield 10, Reinforced 40 Elite & Anointed, Standard 15, Binoculars 10 Elite, Gas Mask 5, Incendiary Ammunition 15 L1, Infernal Brand 5, Mountaineer Kit 3 L2, Musical Instrument 15 L1, Shovel 5, Unholy Relic 15, Unholy Trinket 15) | — | identiques (c2:206-242) | — | conforme |
| Objets de gloire de l'outil absents du tableau officiel | non listés p.6 : Sniper Scope, Rocket-Propelled Grenade, Knighthood, Demonic Aura Grenade, Mark of Cain, Battlefield Title, Executioner's Axe, Armour of Cobar, Trench Dog (3 variantes) | ex:6, 10, 13, 25, 26, 27, 31, 32, 39, 40, 43 | supprimé ? (voir Incertain) | à trancher |

### Variante supprimée : Heretic Naval Raiders (Raiding Party) (`fc_hereticlegion_fv_hereticnavalraidingparty`, c2:789-863)
Le compendium HL v1.1 ne contient plus que Trench Ghosts et Knights of Avarice ; les Naval Raiders sont une faction à part entière (compendium NR). L'outil supprime déjà cette variante au chargement (`extras.js:9-11`). Reste à purger les données du scrape (et les références `hereticnavalraidingparty` dans `extra.txt` / `merc.txt`). Type : supprimé. Impact : faible (déjà neutralisé).

---

## 2. Trench Ghosts (`fc_hereticlegion_fv_trenchghosts`, c2:864-940)

| Élément | Officiel (HL p.14) | Outil | Type | Impact |
|---|---|---|---|---|
| Barbed Wire Banshee | remplace le Chorister, même profil/coût ; +1 INJURY DICE aux jets pour les ennemis à 8" | unité dédiée (c2:881), « Death Wail » simulé `extras.js:154`, exclusivité validée `extras.js:339` | — | conforme |
| Enemies of All / Lost Souls | pas de mercenaires ; pas d'ARTIFICIAL ; pas de Hellbound Soul Contract ni d'Infernal Brand ; Anointed sans Infernal Brand, toujours 95 | Witch et War Wolf absents, contrats/brand retirés de l'armurerie ; le kit du scrape garde l'Infernal Brand (c2:883) mais il est retiré par `extras.js:42` | — | conforme |
| Semi-corporeal | -1 dé de blessure sur les attaques à distance | `extras.js:153` | — | conforme |
| Slow and Creeping | Dash à 3" ; -1D contre un ennemi en Retraite | `actions.js:93`, `actions.js:62` | — | conforme |
| Undead Horror | FEAR, NEGATE DIFFICULT TERRAIN, NEGATE GAS | `extras.js:42` | — | conforme |
| Sarcophagus Mine — coût/profil | 30, Heretic Troopers only, Limit 2 ; Armure -3, BLAST 3" ; aucun autre Battlekit | 30, limite 2 (c2:869), `weapons2.js:81` mod -3, validation `extras.js:341` | — | conforme |
| Sarcophagus Mine — Trigger | Trigger ACTION pendant l'activation **ou immédiatement** quand un ennemi finit un mouvement à 3" ; **détonation sans jet** ; touche tous les autres modèles à 3" en vue (SHRAPNEL, +1 dé à 1") ; porteur Hors de combat | ancien texte c3:204 : **jet risqué +1D** pour l'action ; simulé ainsi `extras.js:166,191` ; interruption sans jet `extras.js:193-200` ; détonation `extras.js:174-178` | règle | moyen |
| Tank Palanquin | 60, Heretic Priest only ; Armure -3, STRONG ; Bulky (50mm, pas de bouclier, bonus de charge D3") ; Death From On High (+3" de hauteur pour Elevated Position) ; **Standfast** (Down → Minor Hit) | 60 limite 1 (c2:901) ; `weapons2.js:82`, `extras.js:135` (50mm, strong, « Steadfast »), `actions.js:104` (D3), `extras.js:342` ; **Death From On High non simulé** | renommé (Steadfast→Standfast) / règle | faible |
| Armurerie héritée | comme HL | Machine Gun 50 (c2:869 liste) et Incendiary 15/10 : mêmes écarts que §1 | coût | moyen |

---

## 3. Knights of Avarice (`fc_hereticlegion_fv_knightsofavarice`, c2:941-1013)

| Élément | Officiel (HL p.15-16) | Outil | Type | Impact |
|---|---|---|---|---|
| Corrupt Merchants | 1 objet New Antioch + 1 objet Iron Sultanate à la création | `extras.js:90-94`, validation `extras.js:378-382` | — | conforme |
| Gas Bombs (règle) | les Artillery Witches remplacent Infernal Bombs par Gas Bombs | unité « Artillery Witches of Mammon » ; le kit liste **les deux** bombes (c2:1011), la 1re (gaz) est retenue | donnée | faible |
| Gas Bomb (profil) | 1 main, 36", **-1 INJURY DICE**, BLAST 3", GAS, IGNORE ARMOUR, IGNORE COVER, IGNORE ELEVATED… (suite tronquée dans le PDF) | `x_infernal_gas_bomb` : Ignore Armour, Gas, Reload, Scatter + blast 3, ignoreCover/ignoreLong, **2 mains**, **pas de -1 dé de blessure** (`extras.js:100-101`) | stat | moyen |
| Choking Gas | mouvement forcé D3" ; cible directe : **à l'opposé de la Witch** ; pas de Climb | ancien texte c3:193 (direction choisie par l'attaquant) ; non simulé | règle | faible |
| Artillery Witch dispo | 0-1 (+1 si Threshold ≥ 1000) | 0-2 sans validation (c2:1011) | dispo | **fort** |
| Goetic Warlocks | jusqu'à 2 comme mercenaires ; le 1er coûte 110 ducats | profil à 110 (0-1) + copie mercenaire 4 gloire max 2 (`extras.js:97-98`), plafond 2 (`extras.js:384`) | — | conforme sur le fond |
| Infernal Rivalry | pas de Death Commando | absent de la liste | — | conforme |
| Mammon's Chosen | modèle + Battlekit ≥ 80 sauf Wretched | `extras.js:383` | — | conforme |
| Preserve the Loot | pas de FIRE / SHRAPNEL ; Grenade Launcher : SHRAPNEL remplacé par -1 INJURY DICE, GAS, IGNORE ARMOUR | filtre `extras.js:95-96` ; `gasgl` `weapons2.js:15` (injD -1, gas, ignoreArmour) | — | conforme |
| Price of Greed | jet risqué ; jet de blessure sur un ennemi à 12" en vue ; +1 dé si critique ; +1 dé par -1 INJURY MODIFIER de la cible | texte act:14 identique ; **action manuelle, non simulée** (aucun code « greed ») | — | conforme (texte) |
| Worship Mammon | patron = **Bank of Mammon** | « Mammon » (c2:949) | renommé | faible |
| Coin Hammer | 20, Limit 2 ; 2 mains, +1 INJURY DICE, HEAVY ; Rune of Mammon (BLESSING MARKER si sang infligé) | 20/2 (c2:984), `weapons2.js:48` ; **Rune of Mammon non simulé** | règle | faible |
| Golden Calf Altar | 20, Limit 3 ; DEPLOYABLE, HEAVY ; Illusions 3" ; Place Altar | 20/3 (c2:983) ; aura affichée seulement (`ui.js:906`), effets non simulés | — | conforme (données) |
| Standard of Mammon | 25, Limit 1 ; HELD, LEADER ; Kneel Before Me | 25/1 (c2:982) ; simulé `items.js:26-33`, `actions.js:299` | — | conforme |
| **Tarnished Armour** | **50**, Limit 1 ; -2, NEGATE GAS ; Target of Wrath : tout ennemi **activé à 12"**, en vue et pouvant l'atteindre sans terrain dangereux/Climb/Jump, **doit charger comme première ACTION** | **25**, limite 1 (c2:981) ; `weapons2.js:83` (-2, negate gas) ; ancien texte c3:126 (contrainte sur le choix de cible de charge) ; **non simulé** | coût + règle | **fort** |
| Armurerie héritée | Machine Gun 40 | 50 (c2:952) | coût | moyen |

---

## 4. Heretic Naval Raiders (`fc_cf_hereticnavalraiders`, c2:492-566)

### Règles
Fast as Lightning (+1D au Dash, `actions.js:88`) et Unseen Advance (3 non-Élite, +10, `ex:106`, `extras.js:59`, `extras.js:377`) : conformes.

### Profils (NR, section « Warband Rules »)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Heretic Captain | 80, 1, +2/+2, HERETIC ELITE LEADER TOUGH, Puppet Master | identique (c2:497) | — | conforme |
| Abyssal Commando | 90, 0-1, +1/+2 ; Abyssal Armour (+5 sur Reinforced Armour : eau = terrain ouvert, Fade au contact de l'eau, à couvert) ; Fade ; Mist-Shrouded | identique (c2:498) ; Mist-Shrouded simulé (`factions.js:46` → `engine.js:500`) ; **Fade = action manuelle** (pas dans `ABIL_CODE`, contrairement à Hide) ; Abyssal Armour non simulé | simulation | moyen |
| Drowned Chorister | 65, 0-1 ; Leviathan Bell +10 ; Unholy Hymns | identique (c2:499) ; Leviathan Bell non simulé | — | conforme (données) |
| Heretic Raider / Legionnaire | 30, +10 | identique (c2:500 ; l'amélioration y figure deux fois) | donnée | faible |
| Wretched | nom « Wretched », 25, HERETIC (pas d'Unpromotable dans ce document) | « Raider's Wretched » (c2:501) | renommé | faible |
| Anointed Heretic Raiders | 95, 0-2, armure -2 incluse, INNATE | identique (c2:502) | — | conforme |
| Sea Hag | 100, 0-1 ; Abiotic Life, Levitate ; Infernal Mines +10 ; **pas** d'Artillery Witch Battery | 100, 0-1 mais capacité « Artillery Witch Battery » listée (c2:503) | règle en trop | faible |
| Infernal Bomb (Sea Hag) | 1 main ; mêmes mots-clés que HL sans INNATE ; Infernal Mine : marqueur, détonation à 3" ou par Detonate ACTION, 1 marqueur max | `data.js:24-25` (2 mains) ; **Infernal Mine non simulée** (aucun code de détonation hors Sarcophagus) | stat / simulation | moyen |

### Armurerie (NR, « Armoury Tables »)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | 50, Limit 1 (confirmé par la liste d'exemple) | 50 (c2:499 liste) | — | conforme |
| Incendiary Grenades | **10** | 15 puis 10 en doublon | coût | moyen |
| Submachine Gun | 25, Bayonet Lug, Shield Combo | 25 | — | conforme |
| **Hull Drill** | 20, **Abyssal Commando only** ; 1 main, CRITICAL, HELD, IGNORE ARMOUR, RISKY | 20, « **Death Commando only** » ; le correctif `extras.js:16` n'ajoute « Abyssal Commando » qu'aux Tartarus Claws ; le filtre par nom (`roster.js:31-35`) rend donc la Hull Drill inaccessible. Profil `data.js:44` conforme | restriction | **fort** |
| Tartarus Claws | 15, Abyssal Commando only | corrigé par `extras.js:16` | — | conforme |
| **Hellbound Soul Contract** | 5, Limit 3, « Heretic Raiders & Heretic Raider Legionnaires only » | « Heretic Trooper only » : aucun modèle des Naval Raiders ne correspond (`roster.js:31-35`) | restriction | moyen |
| Reinforced Armour | 40, « ELITE & Anointed Heretic Raiders only » | « Anointed Heavy Infantry, Elite only » (les Anointed l'ont en kit fixe) | restriction | faible |
| Binoculars | **absent** du tableau NR | présent via la liste en doublon (10, Elite only) | supprimé | faible |
| Boarding Axe | 10 ; ARMOUR PIERCING, CRITICAL, RISKY ; Boarding (+1D pour Climb) | `data.js:39` ; Boarding non simulé | — | conforme (profil) |
| Wrecker's Torch | 15, ELITE, Shield Combo ; 2 mains, ARMOUR PIERCING, BLOCK, CUMBERSOME, FIRE | `data.js:42` | — | conforme |
| Shark Tooth Talisman | 10 ; CONSUMABLE, **NEGATE FEAR** ; Blood Frenzy | 10, Consumable ; Blood Frenzy simulé (`items2.js:143,155`, `engine.js:487`) ; Negate Fear non appliqué (`items2.js:32` ne pose que le drapeau) | mot-clé | faible |
| Tormentor Chain | objet de gloire de campagne, 3 gloire, Limit 2 | ex:24 | — | conforme |
| Anti-Materiel Rifle 3 gloire, Automatic Rifle 2 gloire, Hellblade 1 gloire, Blasphemous Staff 2 gloire, Troop Flag 1 gloire | — | ex:20, 18, 21, 22, 4 | — | conforme |
| Reste du tableau | — | identique | — | conforme |

---

## 5. The Drowned Choir (`…_fv_drownedchoir`, c2:1909-1983)

| Élément | Officiel (NR) | Outil | Type | Impact |
|---|---|---|---|---|
| A Song Within the Deep | 1-3 Drowned Choristers dont 1 avec Leviathal Chorus (+20 : 40mm, LEADER, TOUGH, Dread Harmony) | Drowned Chorister 0-2 + « Leviathal Chorus Chorister » 85 (c2:1919-1920), validation `extras.js:344-348` ; Dread Harmony `engine.js:280` | — | conforme |
| A Wretched Chorus | Wretched 30, mêlée +0, +1 à 8" d'un Chorister | « Choir Wretched » 30, +0 (c2:1921), `engine.js:491` | — | conforme |
| Mounting Madness | +4" aux Unholy Hymns | `engine.js:275` | — | conforme |
| To No Purpose Save Their Own | pas de Captain, Commando, Sea Hag, Anointed | unités absentes | — | conforme |
| Armurerie | comme NR | mêmes écarts (Incendiary, Soul Contract, Binoculars) | coût / restriction | moyen |

## 6. Leviathan Shoal (`…_fv_leviathanshoal`, c2:1984-2057)

| Élément | Officiel (NR) | Outil | Type | Impact |
|---|---|---|---|---|
| Charge and Rend | pas plus d'armes à distance que de mêlée ; pas d'arme à distance HEAVY ; Sacrificial Blade Limit 4, aussi pour Anointed | validation `extras.js:371-376` ; MG/GL/Heavy Flamethrower retirés ; lame 23, limite 4 (c2 liste) ; AMR de gloire exclu (ex:20) | — | conforme |
| Chosen Sons | TOUGH au premier Anointed qui met un ennemi Hors de combat en mêlée | `engine.js:425` (une fois par camp) | — | conforme |
| Feeding Frenzy | +1D par modèle ensanglanté à 1", max +3 | `engine.js:490` | — | conforme |
| Only the Strong Survive | 0-4 Anointed dont 1 ELITE gratuit ; Captain STRONG ; pas de Chorister, Wretched, Sea Hag | fusion des deux profils en un seul 0-4 + option Elite (`extras.js:63-66`) ; Captain a aussi un mot-clé « Negate Heavy » (c2:1994) | mot-clé en trop | faible |
| Armurerie | comme NR | Incendiary 15/10, Hull Drill inaccessible, Soul Contract inaccessible | coût / restriction | moyen-fort |

---

## 7. Cult of the Black Grail (`fc_cultoftheblackgrail`, c2:274-333)

### Règles (BG p.6)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Terrifying | -1D aux tests de moral adverses sauf THE COURT / BLACK GRAIL | règle nommée « Morale » (c2:276) ; `actions.js:420` | renommé | faible |
| Marqueurs d'infection | jusqu'à 6 infection **et** 6 sang ; utilisables comme du sang, combinables ; non retirables par les effets visant le sang ; +1 à l'activation si le modèle en porte déjà | `engine.js:330-339`, `extras.js:207` | — | conforme |
| Composition (Order of the Fly) | 1 Lord of Tumours + 0-2 Plague Knights, ou 1-3 Plague Knights | scrape : Plague Knight 0-1 (c2:281) ; corrigé `hunger.js:25` + validation `hunger.js:50-54` | — | conforme |

### Profils

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Lord of Tumours (p.10) | 130, 0-1, +1/+4, 50mm ; Beelzebub's Touch, Crushing Blows (CLEAVE 2), Undead Fortitude | « Lord of Tumors », mêmes stats (c2:280) ; Undead Fortitude `engine.js:355` ; **Beelzebub's Touch et Crushing Blows non simulés** | orthographe / simulation | moyen |
| Plague Knight (p.11) | 60, +0/+2, armure obligatoire ; Ranks : Knight Companion of the Fly 5, Knight of the Rotten Cross 5 (Limit 1), Plague Almoner 10 | rangs ajoutés `extras.js:46-52` ; armure `hunger.js:49` ; Almoner `extras.js:118` ; Companion : +1D attribué automatiquement (tir si arme à distance, sinon mêlée) au lieu du choix du joueur (`extras.js:119`) | règle | faible |
| Corpse Guard (p.12) | 55, 0-3, +0/+1 ; Bodyguard (hors BLAST), Parasite Host | « Black Grail Bodyguard » `pilgrims.js:164`, Parasite Host `extras.js:224` | renommé | faible |
| Grail Thrall (p.13) | 25, 5", tir « - », mêlée -1 ; BLACK GRAIL FEAR NEGATE GAS **UNPROMOTABLE** ; aucun Battlekit, **1 Grail Strain** (2 si Threshold ≥ 1000) | 25, sans Unpromotable (c2:284) ; **Overwhelming Horde non simulé** (pas d'attaque à mains nues bonifiée ni de +1D par ami à 3") | mot-clé / simulation | moyen |
| **Grail Strains** | Bolgias Gut 10 (Burst : GAS, INFECTION, -1 dé, à 3", porteur Hors de combat, déclenchable en interruption) ; Hellfly Host 0 (6"/Flying, perd Undead Fortitude) ; Leech Grip 7 (mêlée +0, 1 sang sur retraite à 1") ; Tapeworm Throng 10 (-1D aux tirs à courte portée) | seul équivalent : unité séparée **« Fly Thrall »** 25, 6"/Flying sans Undead Fortitude (c2:285) ; les trois autres Strains n'existent pas | **nouveau** | **fort** |
| Heralds of Beelzebub (p.14) | 50, 0-4, 10"/Flying, 40mm ; Infected Proboscis (retire 1 sang si infection posée) ; Maddening Buzzing +10 (1 modèle, jets ennemis risqués à 8") | stats ok (c2:286) ; option « Maddening Buzz » 10, limite 1 (`extras.js:18-20`) **sans effet simulé** ; infection en mêlée `extras.js:136` | simulation | moyen |
| Grail Hounds (p.15) | nom « Grail Hounds », 55, 0-3, 8", +1, socle **30×60mm**, + **UNPROMOTABLE** ; Disease Carrier, Frightening Speed (+1D Dash, pas de demi-mouvement en se relevant), Infested Carcasses +5, Teeth & Claws | « Hounds of the Black Grail », socle 30mm, sans Unpromotable (c2:283) ; Disease Carrier `extras.js:208` ; Infested Carcasses `extras.js:21-23` ; **Frightening Speed non simulé** | renommé / base / mot-clé | faible-moyen |
| **Amalgam** (p.16) — profil | **150**, 0-1, **5"**, +0 / **+1**, armure **-1**, 60mm ; BLACK GRAIL FEAR NEGATE GAS TOUGH UNPROMOTABLE (**pas STRONG**) | **140**, **6"**, +0 / **+0**, armure **0**, mots-clés avec **Strong**, sans Unpromotable (c2:287) | coût / stat / mot-clé | **fort** |
| Amalgam — équipement | toujours **Gluttonous Arsenal** (Mêlée/16", ASSAULT, AUTOMATIC 3, CLEAVE 3, INNATE ; Putrid Spray = infection en mêlée) ; aucun autre Battlekit ; 1 Vile Corpus : **Bombardment Horde 20** (tir +1, mêlée +0, AUTOMATIC 3 remplaçable par BLAST 3" + SCATTER) | kit « Gluttonous Arsenal~16~2~Assault » mais texte « six bras », Trench Shield autorisé, et **Machine Gun 50 « Amalgam only »** dans l'armurerie (c2:288 liste) ; Putrid Spray `items2.js:39` | règle / supprimé / nouveau | **fort** |
| Amalgam — capacités | **Absorb** (nouveau), Corpulent (-2 dés aux jets de blessure), **Curse on Creation** (nouveau, campagne ≥1000 : 6 Thralls → 2e Amalgam), Trample, **Unstoppable** (pas de free strikes des socles ≤32mm ; peut Move/Charge s'il n'est engagé que par des ≤32mm) | « Six-Armed Monstrosity » (**supprimé**), Corpulent, Trample, Unstoppable (ancienne formulation « not allowed to make a Melee At… ») ; aucune n'est simulée | règle | **fort** |

### Armurerie (BG p.7-9)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Machine Gun | **absent** | 50, limite 1, Amalgam only | supprimé | moyen |
| Grail Devotee | 15 ou 2 gloire, **ELITE only**, Limit 2 (= 2 modèles, 2 dévots chacun, le 2e payé en gloire) ; +1 INJURY MODIFIER en mêlée par dévot | 15 / 2G, « Herald of Beelzebub, Elite only », limite 2 (c2 liste, ex:23) ; effet `engine.js:374` | restriction | faible |
| Compound Eyes Helmet | 10, ELITE & Heralds, Headgear, Limit 3 ; NEGATE SHRAPNEL ; +1D au tir | 10/3 ; +1D `engine.js:497` ; Negate Shrapnel non vu dans le code | mot-clé | faible |
| Parasite Grenades | 15 ; ASSAULT, **FUMBLE**, IGNORE COVER, IGNORE LONG RANGE ; Terrifying Hallucinations : mouvement forcé **jusqu'à 3", direction libre** | `weapons2.js:39` sans Fumble ; déplacement automatique de 3" vers un modèle de l'attaquant (`items2.js:78-80`) | mot-clé / règle | faible |
| Black Grail Shield | 20, ELITE ; -1 ; Power of the Black Grail (jet : -2D ou échec automatique du tir) | 20, `weapons2.js:86` ; **pouvoir non simulé** | simulation | moyen |
| Infested Rifle | 15 ; 18", ARMOUR PIERCING ; Semi-Sentient Bullets (critique → INFECTION) | `weapons2.js:16` ; Semi-Sentient non simulé | simulation | faible |
| Viscera Cannon | 50, ELITE, Limit 2 ; 24", +2 DICE, HEAVY ; Self Sacrifice | `weapons2.js:32`, `extras.js:218-223` | — | conforme |
| Putrid Shotgun 20 L2 (+1D, Assault, Infection, Shotgun) ; Corruption Belcher 30 L2 ; Beelzebub's Axe 30 Elite L1 (+2 dés, Heavy, Infection) ; Plague Blade 7 Elite L3 ; Blunderbuss 5 ; Musket 5 ; Bolt-Action 10 ; Pistol 6 ; Shotgun 10 ; mêlée standard ; Gas Grenades 10 ; Trench Shield 10 ; Reinforced 40 Elite ; Standard 15 ; Combat Helmet 5 ; Musical Instrument 15 L1 ; Unholy Trinket 15 ; Field Shrine 2 gloire ; Troop Flag 1 gloire | — | identiques (c2:279-333, ex:34, ex:4) | — | conforme |
| Objets de gloire de l'outil absents du tableau officiel | non listés p.7 : Cup of Filth, Locust Spitter, Armour of the Fly, Beelzebub's Embrace, Blessings of Beelzebub, RPG, Knighthood, Battlefield Title, Trench Dogs | ex:45, 48, 49, 50, 82, 10, 13, 27, 39, 43 | supprimé ? (voir Incertain) | à trancher |

---

## 8. Dirge of the Lost Hegemon (`…_fv_dirgeofthegreathegemon`, c2:1560-1623)

| Élément | Officiel (BG p.17-18) | Outil | Type | Impact |
|---|---|---|---|---|
| Nom de la variante | **Dirge of the Lost Hegemon** | « Dirge of the Great Hegemon » (clé et libellés, tests `/dirgeofthegreathegemon/` dans `extras.js`, `hunger.js`) | renommé | faible |
| **The Bereaved** — coût | **35**, tir +0 | **30** (c2:1578) ; « Fly Bereaved » 30 (c2:1579) | coût | **fort** |
| The Bereaved — Battlekit | armes à distance, grenades, **Trench Shield, Standard Armour**, Musical Instrument ou Troop Flag ; seule Strain : Hellfly Host | texte de kit : « ranged weapons, troop flags, or instruments, but nothing else » ; commentaire `hunger.js:26` : armes à distance, grenades, instrument, Troop Flag | règle | moyen |
| Fly Bereaved | n'existe plus comme profil : Bereaved + Strain Hellfly Host (0) | unité séparée | renommé | faible |
| Dishonoured | pas de Beelzebub's Axe ni de Black Grail Shield | absents de l'armurerie | — | conforme |
| The Executor | 1 obligatoire, profil Plague Knight, tir +1, LEADER TOUGH, 80 ; 0-2 Plague Knights en plus | identique (c2:1581, 1574) | — | conforme |
| The Fallen / The Lost | pas de Lord ni d'Amalgam ; 0-2 Hounds, 0-2 Heralds | identique | — | conforme |
| Hegemon's Last Blessing | Putrid Shotgun Limit 3 ; Viscera Cannon Limit 3 sans ELITE | identique | — | conforme |
| Hegemon's Will | Command Bereaved : retirer des infections d'ennemis ; par marqueur, un Bereaved à 18" exécute Charge / Fight / Move / Shoot ; 1 commande par tour et par Bereaved | simulé `extras.js:44`, `extras.js:165`, `extras.js:229-260` | — | conforme |
| **Broken Crown** | **20**, ELITE, Limit 1 ; Locus of Despair | **25** ; effet `items.js:42-45` | coût | moyen |
| Urn of the Bitter Ashes | 40, ELITE, Limit 1 ; -1D aux tirs visant le porteur ou un modèle à 3" | « Urn of Bitter Ashes » 40 ; `engine.js:498` | orthographe | faible |

---

## 9. The Great Hunger (`…_fv_thegreathunger`, c2:1705-1756, `hunger.js`)

### Résumé du « 1.0.2 CHANGELOG » officiel
1. Règles spéciales : Arcana Putrescere remplacé par **Eternal Appetence** (Agonised Churning, Ruinous Masticating, Spasmodic Wretching, Vile Craving) ; texte Butcher Knights modifié et **Knight Companion of the Feast** ajouté ; paragraphes Cradle of Filth / Cradle Thralls remplacés ; Desiccated Husks gagnent **More Worm Than Man** ; Excruciating Hunger modifié ; paragraphe Ravenous Infection retiré des règles spéciales et **The Great Maw** ajouté ; Spawn of Gluttony modifié.
2. Armurerie : Black Spot Rifle et Butcher Bayonet modifiés ; profils d'objets Devouring Jaws, Grasping Maw et Unending Starvation retirés ; **Cup of Filth et Foetid Palanquin ajoutés**.
3. Hunger Strains : section ajoutée (Devouring Jaws, Grasping Maw, Hellfly Host, Lockjaw Bite, Papillal Hide, Rotten Cutters, Unending Starvation).
4. Arcana Putrescere supprimé.
5. Profils : Matagot Hag (0-1 → **1**, dé de mêlée modifié, portée et gestion du blast de Cadre of Flesh, Mother's Call réécrit) ; entrée **Ravenous** ajoutée ; Gregori Gula (coût modifié, Gnashing and Tearing modifié, **Unholy Gut** ajouté).

L'outil est déjà largement aligné sur cette version (Strains, Eternal Appetence, Great Maw, Cradle). Écarts restants :

### Règles et profils

| Élément | Officiel (GH) | Outil | Type | Impact |
|---|---|---|---|---|
| Eternal Appetence (4 effets) | voir changelog | `hunger.js:84-124`, `engine.js:296`, `engine.js:503` | — | conforme |
| **Butcher Knights — rangs** | uniquement : **Butcher King 10** (1 gloire en fin de bataille), **Knight Companion of the Feast 5** (+1D aux Ravenous Infection des amis à 3"), **Knight of Twin Cleavers 5** (IGNORE OFF-HAND **et mêlée SHRAPNEL**) | seul « Knight of Twin Cleavers » 5, Ignore Off-hand sans Shrapnel (`hunger.js:31-33`) | nouveau / règle | moyen |
| Butcher Knights — socle | 32 ou 40mm ; Ravenous Infection gratuite | 32mm, capacité présente (c2:1722) | — | conforme |
| Cradle of Filth | 0-3 Cradle Thralls (profil Ravenous), hors Field Strength, INFILTRATOR, 2 gloire | « Cradle Ravenous » 2G, Infiltrator (merc:12), max 3 (`hunger.js:35`) | renommé | faible |
| Desiccated Husks | 0-2, profil Corpse Guard, mêlée CRITICAL, More Worm Than Man à la place de Bodyguard | « Dessicated Husk » (c2:1723) ; Critical `hunger.js:74`, `engine.js:351` ; **More Worm Than Man non simulé** | orthographe / simulation | faible |
| Excruciating Hunger | liste d'objets interdits | armurerie réduite conforme | — | conforme |
| The Great Maw | 0-1 si le coût des autres modèles ≥ 1000 ; profil Lord of Tumours sans LEADER | c2:1720 ; validation `hunger.js:56-60` | — | conforme |
| Spawn of Gluttony | 1 Matagot Hag ; pas de Lord, Corpse Guards, **Grail Thralls**, Heralds, Amalgam | unités absentes | — | conforme |
| **Strains — restrictions** | Devouring Jaws : **2 gloire**, ELITE only, Limit 1 ; Hellfly Host : 0, **Ravenous only** ; Papillal Hide 5 : **Ravenous et Hounds** ; Rotten Cutters 10 : **Matagot Hag et Ravenous** ; Unending Starvation 10 : **Hag, Great Maw, Husks, Ravenous** ; Grasping Maw 15 et Lockjaw Bite 15 : tous ; 1 Strain (3 pour Ravenous) | toutes les Strains proposées à **toutes** les unités non mercenaires (`hunger.js:34-38`) ; Devouring Jaws à `c:2` sans indicateur de gloire (`hunger.js:14`), donc compté 2 ducats ; maximum 1/3 validé (`hunger.js:56`) ; commentaire périmé « coût non indiqué » pour Hellfly Host (`hunger.js:10`) | restriction / coût | moyen |
| Strains — effets | voir ci-dessus | simulés `hunger.js:65-81`, `hunger.js:127-163`, `actions.js:9`, `actions.js:204` | — | conforme |
| Matagot Hag | 135, 1, 6", tir « - », mêlée +2, 60mm ; kit limité à Cup of Filth, Grail Devotees, Foetid Palanquin | identique (c2:1721) | — | conforme |
| Matagot Hag — capacités | Cadre of Flesh (3", le Ravenous encaisse ; BLAST : jet de la Hag en premier) ; Frenzied Followers (+1D Dash à 8") ; Mother's Call (Feast / Fight +1D / Follow, Ravenous à 8") ; Pestilent (attaque INFECTION + CRITICAL sans arme, +1 infection) | texte act:41 conforme ; **aucune n'est simulée** (Mother's Call = action manuelle ; sans arme, la Hag frappe avec « unarmed », `roster.js:144`) | simulation | **fort** |
| Ravenous | 35, 5", tir « - », mêlée +0, **25 ou 32mm** ; 3 Strains ; Gluttonous Horde (CRITICAL sans arme, +1D par ami à 3") ; Ravenous Infection (jet risqué, 1 infection à 1", fin d'activation) | 35, 25mm (c2:1725) ; Ravenous Infection `hunger.js:139-147` ; **Gluttonous Horde non simulé** | simulation | **fort** |
| Gregori Gula | 140, 0-2, 9"/Flying, mêlée +2, 60mm ; Dormant Hunger ; Gnashing and Tearing (+1 dé, INFECTION, CLEAVE 2 → **CLEAVE 3 après une charge**) ; Plague-Ridden Flesh (-2 dés sauf FIRE) | stats ok (c2:1719) ; **Dormant Hunger, Gnashing and Tearing, Plague-Ridden Flesh non simulés** | simulation | **fort** |
| **Unholy Gut / Vomitus** | option à **40 ducats** ; 8", **+1 INJURY MODIFIER, ASSAULT, INFECTION MARKERS** ; Torrent of Bile (ligne 8", pas de jet) ; Vile Ferment (2 infections → +1) | action offerte à **tout** Gregori Gula sans surcoût (`items2.js:142`) ; blessure sans +1, sans infection (`items2.js:241`) ; traité comme tir non-Assault (`items2.js:158`) ; ligne non arrêtée par le terrain plus haut | coût / stat / règle | **fort** |

### Armurerie

| Élément | Officiel (GH) | Outil | Type | Impact |
|---|---|---|---|---|
| Black Spot Rifle | 25, Bayonet Lug, Shield Combo, Limit 2 ; 18", +1 DICE, -1 INJURY DICE, ASSAULT, INFECTION ; Fresh Meat (charge gratuite d'un Ravenous/Hound à 12") | 25/2, `weapons2.js:9` ; **Fresh Meat non simulé** | simulation | moyen |
| Butcher Bayonet | 15, Shield Combo, Limit 2 ; +1 INJURY DICE, CUMBERSOME ; Twisted Addition ; Hack and Hew (critique à 11+ pour les amis à 3") | 15/2, `weapons2.js:47` ; **Hack and Hew non simulé** | simulation | moyen |
| Pestilent Fang | 15, Limit 2 ; +1 INJURY MODIFIER, HEAVY ; Gnashing Blow ; Rotten Splinters | 15/2, `weapons2.js:59` ; les deux règles non simulées | simulation | faible |
| Cup of Filth | 4 gloire, Matagot Hag only, Limit 1 ; 1 ELITE **ou jusqu'à 4 Ravenous** | 4G Hag only (ex:46) ; choix automatique : 1er Élite, sinon modèles nommés Thrall/Bereaved (`items2.js:116-119`), jamais des Ravenous | règle | faible |
| Foetid Palanquin | 4 gloire, Hag only ; Armure -1 ; Bile Clot | « Foetid **Palaquin** » 4G (ex:47), `weapons2.js:77` ; **Bile Clot non simulé** | orthographe / simulation | faible |
| Grail Devotee | 15 ou 2 gloire, ELITE only, Limit 2 | « Herald of Beelzebub, Elite only » | restriction | faible |
| Putrid Shotgun 20 L2, Shotgun 10, mêlée standard, Plague Blade 7 Elite L3, Parasite Grenades 15, Trench Shield 10, Reinforced 40 Elite, Standard 15, Combat Helmet 5, Field Shrine 2 gloire, Unholy Trinket 15 | — | identiques (c2:1717-1756, ex:34) | — | conforme |
| Blessings of Beelzebub | **absent** du document 1.0.2 (aucune notion de « Favoured Strain ») | 9G, Lord of Tumors only (ex:82), simulé `items2.js:243-251` | supprimé | faible |

---

## Conforme (en bref)

- **Heretic Legion** : tous les profils hors Artillery Witch / War Wolf (coûts, stats, mots-clés de jeu), Legionnaires, armurerie hors Machine Gun et Incendiary Grenades, objets de gloire listés au tableau.
- **Trench Ghosts** : toutes les règles de variante, coûts de Sarcophagus Mine et Tank Palanquin.
- **Knights of Avarice** : Corrupt Merchants, Preserve the Loot, Mammon's Chosen, Infernal Rivalry, Coin Hammer, Golden Calf Altar, Standard of Mammon (simulé).
- **Heretic Naval Raiders / Drowned Choir / Leviathan Shoal** : règles de faction et de variantes toutes simulées, profils et coûts, Machine Gun 50, SMG 25, objets propres (Boarding Axe, Wrecker's Torch, Hull Drill en profil).
- **Black Grail** : infection, Terrifying, composition Order of the Fly, Plague Knight Ranks, Lord / Corpse Guard / Heralds (stats), quasi-totalité des coûts d'armurerie.
- **Dirge** : Executor, limites, Hegemon's Will, Urn.
- **Great Hunger** : Eternal Appetence, effets des Strains, Great Maw, Cradle, stats de tous les profils, coûts d'armurerie.

## Incertain

1. **Objets de gloire de campagne** (Sniper Scope, RPG, Knighthood, Mark of Cain, Demonic Aura Grenade, Executioner's Axe, Armour of Cobar, Battlefield Title, Trench Dogs ; Cup of Filth / Locust Spitter / Armour of the Fly / Beelzebub's Embrace pour le Graal de base) : absents des tableaux d'armurerie des compendiums, qui listent pourtant d'autres objets à coût en gloire. Ils peuvent avoir été déplacés dans les règles de campagne ; à recouper avec le livre de règles v1.1 avant suppression.
2. **Gas Bomb (Knights of Avarice)** : la liste de mots-clés est coupée après « IGNORE ELEVATED » dans les deux extractions (fin de PDF) ; RELOAD / SCATTER / IGNORE LONG RANGE / INNATE sont probables mais non lus.
3. **Great Hunger, page Battlekit** : une colonne de droite est rognée dans le PDF (lettres isolées) ; un ou plusieurs encadrés (probablement Grail Devotee / Parasite Grenades / Plague Blade / Putrid Shotgun) n'ont pas pu être lus.
4. **Machine Gun** : 40 dans le compendium Heretic Legions, 50 dans celui des Naval Raiders (tableau et liste d'exemple). Lu des deux côtés ; l'incohérence est peut-être une coquille officielle.
5. **Blasphemous Staff** : « 2 👑 » dans l'encadré HL, « 2 ☼ » dans les tableaux HL et NR ; traité comme 2 gloire.
6. **Grail Devotee** : la phrase officielle sur le coût du second dévot est corrompue à l'extraction (« paid in 👑 instead of 👑 ») ; lecture retenue : payé en gloire (comme le texte c3:155 de l'outil).
7. **Textes tronqués du scrape** : règles `R|` (Light Troops, Order of the Fly, Butcher Knights, etc.) et capacités des lignes `U|` (Frightening Speed, Unstoppable, Corpulent, Six-Armed Monstrosity…) n'ont été comparées que sur leur début.
8. **Battlekit des Bereaved** : l'accès réel à Trench Shield / Standard Armour / grenades dépend de `allowCat` et `lock` calculés au chargement ; non exécuté, seulement lu.
9. **Chosen Sons** : l'outil l'accorde une seule fois par camp ; la phrase officielle peut aussi se lire « une fois par Anointed ».
10. **Mots-clés v1.1** (FUMBLE, INNATE, LIMITED POTENTIAL, UNPROMOTABLE, IGNORE ELEVATED POSITION, DEADLY) : effets définis dans le livre de règles, hors périmètre de cet audit.
11. **Compound Eyes Helmet (Negate Shrapnel) et Shark Tooth Talisman (Negate Fear)** : aucun code dédié trouvé, mais un mécanisme générique de mots-clés d'objets n'a pas été exclu.
