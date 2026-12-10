# Audit Battlekit générique + création de bande — Trench Crusade v1.1 vs Trenchboard

Source officielle : livre v1.1, p. 33-44 (Battlekit, Starting a Warband) + glossaire des mots-clés p. 24-27 pour interpréter les profils.
Côté outil : `data.js`, `weapons2.js`, `factions.js`, `roster.js`, `engine.js`, `actions.js`, `items.js`, `items2.js`, `extras.js`, `pilgrims.js`, `court.js`, `pride.js`, `ui.js`, et `scrape/comp2.txt` (lignes `A|`).
Les numéros de ligne renvoient à l'état actuel du dépôt (lecture seule, rien n'a été modifié).

Remarque transversale : le scrape contient déjà certains mots-clés v1.1 (`Shotgun`, `Impervious`, `Held`, `Leader`) mais `KWMAP` (`factions.js:13-14`) ne les reconnaît pas et les profils « en dur » de `data.js` / `weapons2.js` priment (via `NAME2ID`). Ils sont donc perdus.

---

## 1. Objets : écarts

### 1.1 Armes à distance

| Objet | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Mot-clé PISTOL (Pistol, Automatic Pistol, Silenced Pistol) | Portée 12"/Melee. PISTOL : pendant un Fight ou une frappe gratuite, l'arme peut faire une attaque à distance unique contre une cible à 1" à la place d'une attaque de mêlée (p. 27, p. 34-35) | `data.js:8-10` : mot-clé `pistol` présent mais aucun code ne le lit (`doFight`, `actions.js:189-216`, n'utilise que `u.melee`). Seul usage : Gunslinger (`extras.js:139`) | règle spéciale non appliquée | fort |
| Mot-clé SHOTGUN (Shotgun, Automatic Shotgun, Heavy Shotgun) | Le malus de longue portée devient -1 INJURY DICE au lieu de -1 DICE (p. 27) ; profils p. 34-35 | `data.js:14-16` : pas de mot-clé ; `engine.js:499` applique -1D au toucher à longue portée pour toute arme. `shotgunVariant` (`engine.js:566`) n'est que visuel/sonore. Le scrape a pourtant `…+Shotgun` | mot-clé absent / règle non appliquée | fort |
| Heavy Shotgun | 2 mains, 12", +1 DICE, +1 INJURY DICE, HEAVY, SHOTGUN ; « Tungsten-orichalcum Alloy Shot » : +1 INJURY DICE supplémentaire à courte portée (p. 35) | `data.js:16` : `dice:1, injD:1, heavy` fixe ; pas de bonus courte portée, pas de SHOTGUN | règle spéciale non appliquée | moyen |
| Submachine Gun | 2 mains, 16", ASSAULT ; « Quick Bursts » : deux actions Shoot dans la même activation si les deux utilisent le SMG (p. 35) | `data.js:17` profil OK ; `doShoot` pose `u.used.shoot = true` (`actions.js:167`), un seul tir par activation | règle spéciale non appliquée | fort |
| Sniper Rifle | 2 mains, 48", +1 DICE, CRITICAL, RISKY ; « Bull's Eye » : sur un critique, la blessure gagne IGNORE ARMOUR (p. 35) | `data.js:19` profil OK ; aucune trace de Bull's Eye (`injuryRoll`, `engine.js:364`, ne regarde que les mots-clés de l'arme) | règle spéciale non appliquée | moyen |
| Silenced Pistol | 1 main, 12"/Melee, ASSAULT, PISTOL ; « Silent » : +1 DICE si le tireur est au contact d'un terrain d'au moins ½" de haut situé entre lui et la cible (p. 35) | `data.js:10` profil OK ; Silent absent | règle spéciale non appliquée | faible |
| Tormentor Chain | 1 main, 10", ASSAULT, IGNORE COVER, IGNORE LONG RANGE, SHRAPNEL. « Dragged Forwards » : la blessure est toujours une touche légère (sans jet) ; si la cible est sur socle ≤ 40 mm, mouvement forcé jusqu'à 12" en ligne droite vers l'attaquant. « Deadly Embrace » : les ennemis à 1" du porteur ne peuvent pas battre en retraite (p. 36) | `weapons2.js:30,125` profil OK. `engine.js:658-662` : 2 marqueurs de sang fixes (ne tient pas compte de NEGATE SHRAPNEL sur le 2e), traction sans test de taille de socle. `canRetreat` (`actions.js:781`) ne bloque que sur la capacité de modèle nommée « Barbed Embrace », pas sur la possession de l'arme | règle spéciale partiellement appliquée | moyen |
| Automatic Rifle | 2 mains, 24", ASSAULT, AUTOMATIC 2 ; « Focused Fire » : les 2 attaques visent le même ennemi (p. 34) | `data.js:13` ; `doShoot` tire `auto` fois sur la même cible (`actions.js:176-181`) | conforme (voir §3) | — |
| Pistol / Automatic Pistol : portée de mêlée | 12"/Melee (double usage) | profils `t:'r'` uniquement | cf. ligne PISTOL | — |

### 1.2 Armes de mêlée

| Objet | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Anti-Tank Hammer | 2 mains, +1 INJURY DICE, CRITICAL, IGNORE ARMOUR, RISKY ; « Dangerous » : 1 marqueur de sang sur le porteur quand son attaque de mêlée réussit (réussite ou critique) (p. 36) | `weapons2.js:42` : `kw:['critical','ignoreArmour','risky']`, pas de `injD`, pas de Dangerous | stat (+1 dé de blessure manquant) + règle spéciale non appliquée | fort |
| Flail/Scourge | 1 main, +1 DICE ; « Unwieldy » : le +1 DICE ne s'applique pas en arme de main faible (p. 36) | `weapons2.js:51` `dice:1` ; `engine.js:472` ajoute toujours `w.dice`, puis -1D main faible (`engine.js:515`) | règle spéciale non appliquée | faible |
| Bayonet | 2 mains, CUMBERSOME ; « Fixed Bayonets » : exige une arme à distance à Bayonet Lug ; ne compte pas dans le nombre d'armes de mêlée (p. 36) | Arme générée `x_bayonet` (Cumbersome + Shield Combo, depuis le scrape) ; lug vérifié (`roster.js:86`). Mais la baïonnette occupe un emplacement `melee1/melee2` : impossible d'avoir 2 armes à 1 main + baïonnette (`melee3` réservé au Desecrated Saint, `ui.js:248`) | règle partiellement appliquée | moyen |
| Shovel (utilisée comme arme) | Équipement ; peut servir d'arme de mêlée à 2 mains à la place des autres (p. 41) | `data.js:46`, `court.js:359-361` (choix d'arme) | conforme | — |

Conformes en profil : Great Hammer/Maul, Great Sword/Axe, Hellblade, Misericordia (Despatch), Polearm, Sword/Axe, Trench Club, Trench Knife (voir §3).

### 1.3 Grenades

| Objet | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Mot-clé FUMBLE (Frag, Gas, Incendiary, Molotov) | Si le jet de réussite vaut 2 ou moins, l'attaquant se touche lui-même (attaque réussie contre lui) (p. 25, p. 38) | `data.js:27-29`, `weapons2.js:38` : mot-clé absent, aucun code « fumble » | mot-clé absent | moyen |
| Incendiary Grenades | 8", ASSAULT, FIRE, FUMBLE, IGNORE COVER, IGNORE LONG RANGE ; « Liquid Fire » : critique = IGNORE ARMOUR (p. 38) | `data.js:29` : profil sans FUMBLE ni Liquid Fire | règle spéciale non appliquée | moyen |
| Molotov Cocktail | 6", -1 INJURY DICE, ASSAULT, FIRE, FUMBLE, IGNORE COVER, IGNORE LONG RANGE ; « Liquid Fire » idem (p. 38) | `weapons2.js:38` : profil sans FUMBLE ni Liquid Fire | règle spéciale non appliquée | moyen |
| Frag Grenades | 8", ASSAULT, BLAST 2", FUMBLE, IGNORE COVER, IGNORE LONG RANGE, SHRAPNEL (p. 38) | `data.js:27` : tout sauf FUMBLE | mot-clé absent | moyen |
| Gas Grenades | 8", -1 INJURY DICE, ASSAULT, BLAST 3", FUMBLE, GAS, IGNORE ARMOUR, IGNORE COVER, IGNORE LONG RANGE (p. 38) | `data.js:28` : tout sauf FUMBLE | mot-clé absent | moyen |
| Satchel Charge (dispersion) | SCATTER : l'adversaire choisit la direction de la déviation (p. 27) | `engine.js:625-628` : direction aléatoire | règle simplifiée (hors périmètre strict, signalé) | faible |

### 1.4 Boucliers et armures

| Objet | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Holy Icon Shield | Bouclier, -1 INJURY MODIFIER, IMPERVIOUS : IGNORE ARMOUR n'annule pas le modificateur de cet objet (p. 39, p. 26) | `weapons2.js:89` : `mod:-1` seulement ; `engine.js:364-365` : IGNORE ARMOUR met toute l'armure à 0, bouclier compris. Scrape : `Impervious` présent mais non lu | mot-clé non appliqué | moyen |

Trench Shield, Standard Armour, Reinforced Armour : conformes.

### 1.5 Équipement

| Objet | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Troop Flag | LEADER (+1 DICE aux tests de moral si un porteur debout est sur la table), HELD (p. 41, p. 26) | Seul effet codé : seuil de critique de la Cathedra of Pride (`pride.js:41`). Le moral ne regarde que `u.kw.has('leader')` issu du profil (`actions.js:419`) ; l'objet n'ajoute pas le mot-clé | mot-clé non appliqué | moyen |
| Mot-clé HELD (Troop Flag, Musical Instrument) | L'objet occupe une main : le porteur ne peut avoir/utiliser qu'une arme à 1 main OU un bouclier, jamais d'arme à 2 mains (p. 26) | Aucune validation (`roster.js` ne contient aucun test « held ») | règle de composition non appliquée | moyen |
| Holy Relic | BLESSED 1 : 1 marqueur de bénédiction au premier déploiement (p. 40, p. 24) | Présent dans le scrape (lignes `AG`), aucun code ne donne la bénédiction | règle non appliquée | moyen |
| Field Shrine | DEPLOYABLE ; terrain infranchissable sur socle 40 mm posé dans la zone de déploiement ; au moral, chaque sanctuaire ami ajoute 3 modèles « valides » (max 9) ; détruit dès qu'il est touché ou pris dans un BLAST (p. 40) | Présent dans le scrape (`AG`), aucun effet codé (ni `moralePhase`, `actions.js:405-420`, ni déploiement) | règle non appliquée | moyen |
| Dum-Dum Bullets | AMMUNITION (CRITICAL), CONSUMABLE (p. 40) | Achetables (scrape, presets `roster.js:382-384`), aucun effet codé | règle non appliquée | moyen |
| Tracer Bullets | AMMUNITION (+1 DICE), CONSUMABLE (p. 41) | Absent du scrape et du code | absent | faible |
| Armour-Piercing Bullets | AMMUNITION (ARMOUR PIERCING), CONSUMABLE. AMMUNITION : une seule arme à distance choisie au déploiement ; interdite sur une arme BLAST/FIRE/GAS/SHRAPNEL ; un seul type de munition par arme (p. 24, p. 39) | `extras.js:121` + `engine.js:365` : perce-armure sur tous les tirs `t:'r'` du porteur, sans choix d'arme ni exclusion (ex. Blunderbuss SHRAPNEL, lance-flammes) | règle simplifiée | faible |
| Incendiary Ammunition | AMMUNITION (FIRE), CONSUMABLE ; mêmes contraintes AMMUNITION (p. 40) | `engine.js:601-603` : FIRE sur toute arme `t:'r'` sans BLAST ni FIRE ; n'exclut pas GAS/SHRAPNEL, pas de choix d'arme, cumul possible avec AP Bullets | règle simplifiée | faible |
| Infernal Brand | INNATE, NEGATE FIRE (p. 40) | Acheté en armurerie : aucun effet (`EQUIP` ne le connaît pas, `data.js:58-63` ; commentaire « sans effet modélisé », `factions.js:63`) | mot-clé non appliqué | moyen |
| Martyrdom Pills | CONSUMABLE ; au déploiement : NEGATE FEAR + -1 INJURY DICE sur les attaques subies. « Risky Dose » : le Bloodbath contre ce modèle coûte 1 marqueur de moins ; interdit aux socles > 32 mm (p. 40) | `pilgrims.js:136,231` : NEGATE FEAR et -1 dé OK. Coût du Bloodbath non réduit (`engine.js` `bbCost` ne lit que `att.almoner`) ; pas de contrôle de taille de socle | règle partiellement appliquée | moyen |
| Blessed Icon / Unholy Trinket | CONSUMABLE ; « Talisman » : une fois par partie, le joueur *peut* annuler la fin d'activation d'un jet risqué raté (p. 39, p. 41) | `pilgrims.js:120-124` : déclenché automatiquement au premier échec, sans choix | règle simplifiée | faible |
| Mountaineer Kit | +1 DICE aux jets risqués d'escalade d'une paroi (p. 41) | Achetable, aucun effet (pas de jet d'escalade trouvé dans `actions.js`/`engine.js`) | règle non appliquée | faible |
| Medi-kit | Action Treat : jet risqué ; réussite = retirer 1 marqueur de sang (soi ou ami à 1") OU relever un ami à terre à 1" (p. 41) | `actions.js:232,252-256` : conforme, mais si la cible est à terre l'outil la relève d'office (pas de choix « retirer du sang ») et le soigneur peut se cibler lui-même pour se relever | règle simplifiée | faible |
| Headgear (stipulation) | Un seul couvre-chef par modèle (p. 43) | Uniquement pour la Cathedra of Pride (`pride.js:10,33`) ; aucun marquage Headgear dans le scrape (Combat Helmet + Gas Mask cumulables partout) | règle de composition non appliquée | faible (voir Incertain) |

### 1.6 Objets de l'outil absents du Battlekit générique v1.1

Ils proviennent des compendiums de faction (à faire vérifier par l'audit des listes) :
- Distance : Bombe/Mine infernale, Alaybozan, Arquebuse, Auto Cannon, Black Spot Rifle, Bows of Alamut/Lethe, Corruption Belcher, Flame Cannon, Gas Grenade Launcher, Infested Rifle, Jezzail (+ variantes), Locust Spitter, M.U.R.A.D Bombard, Grand Cannon, Ophidian Rifle, Punt Gun, Putrid Shotgun, Sacred Cannonade, Serpent Assault Gun, Trench Mortar, Viscera Cannon, Halberd-Gun, Gas Censer (`data.js:24-25`, `weapons2.js:6-34`).
- Grenades : Demonic Aura Grenade, Holy Grenade, Parasite Grenade, War-Cross.
- Mêlée : Boarding Axe, Sacrificial Blade, Wrecker's Torch, Tartarus Claws, Hull Drill, Blasphemous Staff et tout `weapons2.js:43-65` sauf Anti-Tank Hammer, Bayonet, Flail/Scourge.
- Armures : Machine Armour, Engineer Body Armour et toutes celles de `weapons2.js:69-84`. Boucliers : Black Grail, Fire, Heavy Ballistic, Iron Wall Kalkan.
- « Mains nues » (`data.js:32`) : convention interne.

Objets du livre absents de l'outil : Tracer Bullets (aucune trace). Field Shrine, Holy Relic, Dum-Dum Bullets, Mountaineer Kit, Infernal Brand existent comme lignes d'armurerie mais sans effet.

---

## 2. Création de bande : écarts

| Règle | v1.1 officiel | Outil | Type d'écart | Impact |
|---|---|---|---|---|
| Bouclier + arme à distance à 2 mains | Interdit sauf si l'arme ET le bouclier ont Shield Combo (p. 33, p. 43) | `roster.js:99` ne teste que `melee1`. Un bouclier avec Bolt-Action Rifle, Machine Gun, etc. passe la validation ; l'UI (`ui.js:250`) ne filtre pas | validation manquante | fort |
| Shield Combo côté bouclier | Les deux objets doivent porter la stipulation | Seule l'arme est testée (`roster.js:99`). Dans le scrape, seul le Heavy Ballistic Shield porte `Shield Combo` ; le Trench Shield n'en a pas, donc l'outil autorise Trench Shield + Polearm/Shotgun/SMG | validation incomplète (voir Incertain) | moyen à fort |
| Bouclier + deux armes à distance à 1 main | Avec bouclier : au plus une arme de mêlée à 1 main et une arme à distance à 1 main (p. 33) | `ranged2` autorisé dès que les deux armes sont à 1 main (`roster.js:90`, `ui.js:245`), sans test de bouclier | validation manquante | moyen |
| Bouclier + 2 armes de mêlée à 1 main | Idem : une seule | `alternativeMelee` (`roster.js:54`) accepte bouclier + deux armes à 1 main comme « alternatives » (choix au combat) ; `roster.js:100` ne bloque donc pas | écart de validation | moyen |
| Une arme de mêlée à 2 mains OU deux à 1 main | Limite stricte (baïonnette exclue du décompte) (p. 33, p. 36) | `alternativeMelee` autorise n'importe quelle arme à 2 mains + une autre arme (ex. Great Sword + Trench Knife), portées en alternative (`roster.js:54,97`) | validation trop permissive | moyen |
| STRONG et bouclier / CUMBERSOME | STRONG : une arme de mêlée à 2 mains utilisée comme 1 main. CUMBERSOME reste à 2 mains même pour un STRONG (mais compatible avec un bouclier Shield Combo) (p. 25, p. 27) | `roster.js:99` : `strong` lève toute restriction bouclier, y compris pour une arme Cumbersome | validation incomplète | faible |
| HEAVY : un seul objet | Un modèle ne peut pas avoir plus d'un objet HEAVY (p. 26) | `roster.js:101` compte `ranged, melee1, melee2, gren` : oublie `ranged2`, `melee3`. Les modèles STRONG sont totalement exemptés (STRONG = NEGATE HEAVY dans le livre : lecture défendable, voir Incertain) | validation incomplète | faible |
| HELD | Voir §1.5 | aucune validation | validation manquante | moyen |
| Headgear | Voir §1.5 | uniquement Pride | validation manquante | faible |
| Gloire à la création | Les bandes n'ont en général pas de gloire à la création ; les mercenaires s'achètent uniquement en gloire, en campagne (p. 42) | `GLORY_LIMIT = 0` par défaut (`engine.js:20`) mais le test est `gloryCap > 0 && glory > gloryCap` (`roster.js:124-125`) : avec 0, aucune limite, mercenaires et objets de gloire sont gratuits et illimités | validation (valeur 0 = illimité) | moyen |
| Minimum de modèles | Aucun minimum générique : autant ou aussi peu de modèles que voulu, hors entrées obligatoires (p. 44) | « Au moins 3 modèles » (`roster.js:126`) | règle propre à l'outil | faible |
| Alignement Faithful / Fallen | Une bande ne peut pas inclure de modèles de l'alignement opposé (mercenaires compris) (p. 42) | Pas de notion d'alignement ; la disponibilité des mercenaires vient des listes par faction du scrape (lignes `MU`) | non modélisé explicitement (voir Incertain) | faible |
| Améliorations achetables | Une seule fois par modèle, définitives (p. 44) | Limites par bande (`ulim`, `roster.js:94`) ; l'unicité par modèle n'est pas validée dans `validate` (non vérifié côté UI) | incertain | faible |
| Ducats restants / Strongbox, remplacement des objets LIMIT, Quartermaster | Règles de campagne (p. 42-44) | Hors périmètre de l'outil (parties uniques) | non modélisé | faible |

---

## 3. Conforme

- Profils (type, portée, mains, mots-clés) : Anti-Materiel Rifle, Automatic Pistol (hors effet PISTOL), Automatic Rifle (+ Focused Fire de fait), Blunderbuss, Bolt-Action Rifle, Flamethrower, Grenade Launcher, Heavy Flamethrower, Machine Gun, Musket, Pistol (hors effet PISTOL), Semi-Automatic Rifle.
- Mêlée : Great Hammer/Maul (+1 modificateur, HEAVY), Great Sword/Axe, Hellblade, Misericordia (Despatch : `engine.js:364`), Polearm (BLOCK : `engine.js:493`), Sword/Axe, Trench Club, Trench Knife (-1 DICE).
- Satchel Charge : 6", +1 dé de blessure, BLAST 3", CONSUMABLE (retirée après usage, `actions.js:185`), HEAVY, IGNORE ARMOUR, IGNORE COVER, SCATTER ; pas d'ASSAULT ni d'IGNORE LONG RANGE des deux côtés.
- Trench Shield (-1), Standard Armour (-1), Reinforced Armour (-2), cumul bouclier + armure.
- Combat Helmet (NEGATE SHRAPNEL), Gas Mask (NEGATE GAS), Binoculars (16", sauf zone de déploiement propre : `actions.js:567`), Hellbound Soul Contract (`items.js:36-40`), Unholy Relic (FEAR, `court.js:356`), Musical Instrument (+1D au Dash à 4", `actions.js:85`), Shovel (Dug In + arme à 2 mains), Martyrdom Pills (partie « Inured to Pain »), Medi-kit (jet risqué, effets).
- Création : budget 700 ducats (`roster.js:4-5`, réglable), maximum 6 ÉLITES (`roster.js:112`), entrées min/max par modèle (`roster.js:104`), LIMIT par objet à l'échelle de la bande (`roster.js:85`), restrictions « X only » / « ELITE only » par nom ou mot-clé (`roster.js:33-38`), Bayonet Lug exigé pour la baïonnette (`roster.js:86`), un seul type de grenade, une armure, un bouclier, pas de doublon d'équipement (UI `ui.js:229`, import `roster.js:561`), deux armes à distance seulement si toutes deux à 1 main, mercenaires payés en gloire et sans Battlekit additionnel (`factions.js:108`, `roster.js:57`).

## 4. Incertain

- **Stipulations Bayonet Lug / Shield Combo / Headgear par objet** : les profils des p. 34-41 ne listent pas les stipulations (elles figurent dans les Armoury Tables des listes de bande ; seul exemple cité p. 43 : Bolt-Action Rifle = Bayonet Lug). L'outil s'appuie sur le scrape (lug : bolt, semi, arifle, shotgun, ashotgun, smg, musket… `weapons2.js:67` ; Shield Combo : Shotgun, Auto/Heavy Shotgun, SMG, Blunderbuss, Polearm, Bayonet). À confronter aux armureries v1.1 ; en particulier savoir si le Trench Shield porte Shield Combo en v1.1.
- **Heavy Shotgun à courte portée** : lecture retenue = +1 dé du mot-clé puis +1 supplémentaire à courte portée (texte « Add +1 INJURY DICE … at Short Range »). Possible que la règle ne fasse que répéter le mot-clé.
- **STRONG et limite d'un seul objet HEAVY** : STRONG donne NEGATE HEAVY ; l'exemption totale de l'outil est plausible mais non explicite p. 26-27.
- **Tormentor Chain, 2 marqueurs de sang** : cohérent avec touche légère (1) + SHRAPNEL (1) ; l'écart ne porte que sur NEGATE SHRAPNEL et la taille de socle.
- **Medi-kit sur soi-même à terre** : le livre parle d'un « modèle ami » à terre ; l'auto-relèvement n'est pas clairement exclu.
- **Unicité des améliorations par modèle** : non vérifiée dans l'UI (au-delà de `validate`).
- **Texte extrait** : dans la version « ordre de lecture », les tableaux des p. 34-35 sont entremêlés ; les profils ont été relus dans la version mise en page (l. 2545-3176). Le « 24" » accolé à Anti-Materiel Rifle (l. 2578) appartient au Bolt-Action Rifle ; l'AMR est bien à 36".
