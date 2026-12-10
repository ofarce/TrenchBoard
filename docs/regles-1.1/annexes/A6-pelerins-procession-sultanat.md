# Audit compendiums v1.1 (déc. 2026) vs Trenchboard — Trench Pilgrims, Procession of the Sacred Affliction, Sultanat

Sources officielles : `txt/Trench-Pilgrims-Compendium.txt` (marqué « Version 1.1 »), `txt/Procession-of-the-Sacred-Affliction-Compendium.txt` (aucune mention de version trouvée), `txt/The-Sultanate-of-the-Iron-Wall-Compendium.txt` (« Version 1.1 »).
Côté outil : `scrape/comp2.txt` (lignes citées `c2:N`), `scrape/extra.txt` (`ex:N`), `scrape/pilgrim.txt`, `scrape/court3.txt` (lignes `EQ|`), `scrape/merc.txt`, et le code (`pilgrims.js`, `iron.js`, `engine.js`, `items*.js`, `weapons2.js`).

Conventions : d = ducats, G = gloire. « Bloc 1 / bloc 2 » : chaque armurerie de `comp2.txt` contient deux séries de lignes `A|` à la suite (la 2e répète une partie des objets, parfois à un autre prix) ; `factions.js:121` empile les deux sans dédoublonnage.
Pages : seules celles du compendium Trench Pilgrims sont repérables (sommaire) ; pour les deux autres, la section est citée.

Remarque de périmètre : les compendiums ne contiennent ni mercenaires, ni objets de gloire « génériques » (livre de règles). Les écarts sur ces éléments sont listés en « Incertain ».

---

## 1. Trench Pilgrims (fc_trenchpilgrim)

### 1.1 Règles de bande
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Règles spéciales | Aucune (p.6) | Aucune ligne `R|` (c2:135) | — | conforme |

### 1.2 Profils
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| War Prophet — coût | 90 d (p.8) | 80 d (c2:197 ; idem variantes c2:1085, 1160, 1236 ; pilgrim.txt `REL md_warprophet cost=80`) | coût | fort |
| War Prophet — Loudspeakers | Jet risqué +2D ; mouvement forcé jusqu'à 3'' vers l'ennemi visible le plus proche, **en grimpant, sautant et en traversant le terrain dangereux** ; compte comme charge à 1'' | Ancien texte sans la clause grimper/sauter/dangereux (pilgrim.txt `ab_loudspeakers`) ; simulation `pilgrims.js:272-282` : pas en ligne droite (`stepToward`, s'arrête au premier obstacle), modèles à terre exclus | règle | moyen |
| War Prophet — Laying on of Hands | Réussite 1 sang, critique 3 sang, allié à 6'' ; la phrase « peut se soigner lui-même » n'apparaît plus dans le compendium TP | Ancien texte avec auto-soin (pilgrim.txt `ab_layingonhands`) ; simulation `pilgrims.js:283-290` inclut le Prophète dans les cibles | règle | faible (voir Incertain) |
| War Prophet — Memento Mori, stats, mots-clés | 6''/+2/+2/0/32 mm ; PILGRIM, ELITE, LEADER | identique (c2:197) ; simulé `pilgrims.js:147` | — | conforme |
| Communicant — mots-clés | PILGRIM, ELITE, **LIMITED POTENTIAL**, REGENERATE 1, STRONG, TOUGH (p.9) | Pilgrim, Elite, Strong, Tough, Regenerate 1 (c2:199) ; « potential:1 » seulement dans pilgrim.txt | mot-clé | faible (campagne) |
| Communicant — Bodyguard | Nommée « Bodyguard » ; inutilisable contre les attaques touchant plusieurs modèles (BLAST **ou Flame Cannon**) | « Pilgrim Bodyguard », exclusion BLAST seulement (pilgrim.txt `ab_bodyguard_pilgrim`) ; simulation `pilgrims.js:161-170` | renommé / règle | faible |
| Communicant Cross | Équipement Headgear : INNATE, NEGATE FEAR, NEGATE GAS, NEGATE SHRAPNEL | `equipment:Communicant Cross` sans mots-clés dans le kit (c2:199) ; effet non trouvé dans le code hors compendium.js | mot-clé | moyen (voir Incertain) |
| Castigator — nouvelle capacité **Path of Righteousness** | Les PILGRIM amis qui commencent un Dash à 6'' d'un Castigator ne sont pas obligés de finir leur Dash au plus près d'un ennemi visible (p.10) | Absente (c2:198 : Enforced Orthodoxy + Whip of God) | nouveau | moyen (dépend d'une règle de Dash forcé absente de l'outil, voir Incertain) |
| Castigator — Whip of God | Peut cibler un allié à 1'' **et ajouter −1 dé de blessure** à ce jet ; D6 mis de côté si l'allié est mis hors de combat | Ancien texte sans le −1 dé (pilgrim.txt `ab_whipofgod`) ; simulation `pilgrims.js:307-313` : attaque normale, pas d'option −1 dé | règle | moyen |
| Castigator — Zealot Strength | STRONG pour +5 d (pas de changement de socle mentionné) | +5 d, « socle 32 mm » (déjà 32 mm) (c2:198) | — | conforme |
| Castigator — Enforced Orthodoxy, stats, coût 50, 0-1 | identiques | c2:198 ; `pilgrims.js:300-306` | — | conforme |
| Trench Pilgrim / Martyr Penitent | 30 d ; Martyr : mêlée +1, −1 dé de blessure subi, résurrection 45 d ; Zealot Strength 1 max, +5 d, socle 32 mm (p.11) | 30 d, upgrades identiques (c2:200) ; la résurrection est retirée du constructeur (`pilgrims.js:29`) | — | conforme (campagne non simulée) |
| Stigmatic Nun — coût | **60 d** (p.12) | **50 d** (c2:202, 1089, 1164, 1242) | coût | fort |
| Stigmatic Nun — reste | 0-4 ; 8''/+1/+1/0/25 mm ; PILGRIM, REGENERATE 1 ; Agile ; Blessed Stigmata ; pistolets/pistolets auto/Warcross seulement | identique ; `pilgrims.js:181`, `185` | — | conforme |
| Ecclesiastic Prisoner — Martyrdom Device | **25 d** (jusqu'à 4) ; **améliorable en Minenhelm pour 10 d** (p.13) | 35 d (c2:201 ; `A|Equ|Martyrdom Device|35|4`) ; pas de Minenhelm hors factions Procession « cf » | coût / nouveau | fort |
| Ecclesiastic Prisoner — Iron Capirote | Aucun : « ne peut avoir aucun autre Battlekit » | Kit imposé `equipment:Iron Capirote` (c2:201) | supprimé | moyen (Negate Fear/Shrapnel indus) |
| Ecclesiastic Prisoner — mots-clés | PILGRIM, **UNPROMOTABLE** | Pilgrim | mot-clé | faible (campagne) |
| Martyrdom Device — profil | BLAST 3'', CONSUMABLE, SHRAPNEL. Action « Detonate » : tous les **autres** modèles à 3'' **et en ligne de vue** sont touchés par une attaque à distance **SHRAPNEL** ; +1 dé de blessure à 1'' ; le prisonnier lance 4D6 ; rachat 25 d | Ancien texte (court3 `EQ|Martyrdom Device`) : pas de LdV, pas de SHRAPNEL, rachat 35 d. Simulation `pilgrims.js:331-340` : tous les modèles à 3'' sans test de LdV, `kw:[]` (pas d'éclats) | règle | fort |
| Minenhelm (nouveau chez TP) | INNATE ; Last Act : +1 dé supplémentaire à 1'' (total +2), prisonnier tué automatiquement ; **Minenhelm Slam : supprime le −1D de Feeble Flailing** | Présent seulement pour les Procession « cf » ; texte « peut attaquer sans arme » (scrape/actions.txt:43) ; simulation `pilgrims.js:175` applique toujours −1D à mains nues | nouveau / règle | moyen |
| Anchorite Shrine — mots-clés | PILGRIM, FEAR, **NEGATE SHRAPNEL**, STRONG, TOUGH, **UNPROMOTABLE** (p.14) | Pilgrim, Fear, Tough, Strong (c2:203) ; le Negate Shrapnel n'existe que dans `pilgrim.txt` (`ignore_element`) et dans `pilgrims.js:145/226` (après/pendant la roue) | mot-clé | moyen (voir Incertain) |
| Anchorite — Catherine Wheel | 1 main, **+1 DICE**, DEADLY, HEAVY, INNATE, RISKY | `melee:Catherine Wheel~0~1~Heavy+Risky+Deadly` (c2:203) : pas de +1D | stat | moyen |
| Anchorite — Bonebreaker Mace | 1 main, **+1 INJURY DICE**, INNATE, RISKY | `melee:Bonebreaker Mace~0~1~Risky` : pas de +1 dé de blessure | stat | moyen |
| Anchorite — Symphony of Slaughter | **Absente** de l'entrée officielle (seule capacité : Broken on the Wheel) | Capacité listée (c2:203), texte d'aide `pilgrims.js:63` | supprimé | moyen (voir Incertain : la double attaque relève peut-être désormais des règles générales) |
| Anchorite — Broken on the Wheel | En campagne, le Battlekit de la victime va à **l'Arsenal** de la bande ; reste identique | Ancien texte « redistribuer aux modèles » ; simulation `pilgrims.js:139-146, 219-228` conforme pour la partie jeu | règle | faible (campagne) |
| Anchorite — Tir | « − » | 0D (c2:203) | — | conforme |

### 1.3 Armurerie (p.6-7)
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Incendiary Grenades | 10 d | 15 d (bloc 1, c2:~158) puis doublon à 10 d (bloc 2) | coût | moyen |
| **Great Flail/Scourge** | 15 d, Limit 1 ; 2 mains, +1 DICE, +1 INJURY DICE, CUMBERSOME, HEAVY | Absent de l'armurerie TP (présent seulement chez les Procession « cf » ; profil `weapons2.js:53` conforme) | nouveau | moyen |
| Machine Gun | 2 G (sans limite) | `AG` 2G pour TP et Cavalcade (ex:2) | — | conforme |
| Sniper Rifle 2 G ; Submachine Gun 2 G (Bayonet Lug, Shield Combo) | idem | ex:1, ex:19 | — | conforme |
| Holy Icon Shield | ELITE only, Shield Combo, 2 G | 2G, Elite only (ex:33) | — | conforme |
| Field Shrine 2 G ; Holy Relic ELITE 2 G ; Troop Flag Limit 1, 1 G | idem | ex:34, ex:5, ex:4 | — | conforme |
| Punt Gun | 20 d, Limit 2 ; 2 mains, 18'', +1 DICE, +1 INJURY DICE, HEAVY, SHOTGUN, SHRAPNEL ; Overcharge (STRONG ou au contact d'un allié : BLAST 3'' + RELOAD, 1 sang sur le tireur, fin d'activation) | 20 d, Limit 2 ; `weapons2.js:24` dice+1/injD+1, heavy, shrapnel ; texte Overcharge dans court3 ; aucune simulation d'Overcharge trouvée | — / règle non simulée | faible |
| Warcross | 5 d ; grenade 8'', ASSAULT, IGNORE LONG RANGE | « War-Cross » 5 d, `weapons2.js:40` | renommé (graphie) | faible |
| Iron Capirote | 7 d, Headgear ; NEGATE FEAR, NEGATE SHRAPNEL | 7 d (c2:~153) | — | conforme (effet : voir Incertain) |
| Anti-Tank Hammer | ELITE only, Limit 3, 35 d | idem | — | conforme |
| Autres lignes (Automatic Pistol 20 L2, Blunderbuss 5, Bolt-Action 10, Flamethrower 30 L2, Musket 5, Pistol 6, Semi-Auto 15, Shotgun 10, Bayonet 2, Flail 5, Great Hammer 10, Great Sword 12, Misericordia 15 L1, Polearm 7, Sword 4, Club 3, Knife 1, Molotov 5, Trench Shield 10, Reinforced 40 ELITE, Standard 15, Blessed Icon 15, Gas Mask 5, Incendiary Ammo 15 L1, Martyrdom Pills 20 L3, Medi-kit 5, Mountaineer 3 L1, Musical Instrument 15 L1) | — | identiques (c2:137-170) | — | conforme |

---

## 2. Cavalcade of the Tenth Plague (fc_trenchpilgrim_fv_cavalcadeofthetenthplague) — p.15

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Blood of the Lamb | Les Castigators peuvent subir **1 Battle Scar de plus** avant d'être Unfit for Duty ; **jusqu'à 1 Stigmatic Nun peut avoir STRONG pour +5 d** | « Les Castigators ont TOUGH gratuitement + accès au Sacrificial Lamb » (c2:1092) ; `pilgrims.js:37` ajoute `tough` au Castigator | règle | fort (TOUGH à retirer, option STRONG de Nonne à ajouter) |
| Only the Righteous (nouvelle règle nommée) | Tout modèle PILGRIM (Anchorite inclus) sauf Ecclesiastic Prisoners peut avoir un Sacrificial Lamb à 5 d | Contenu fusionné dans l'ancien Blood of the Lamb ; `A|Equ|Sacrificial Lamb|5|0||` sans restriction (c2:~1130) | renommé | faible |
| Stolen Communicants | Communicant = **5 G** | **3 G** (c2:1096 ; merc.txt:5 `Communicant|3G`) | coût | moyen |
| **Hyssop Weave** | 10 d, ELITE & Stigmatic Nuns, Limit 3 ; action Purifying Rite : transfère 1 marqueur de bénédiction à un PILGRIM ami à 6'' en LdV | Absent | nouveau | moyen |
| Sacrificial Lamb | 5 d, CONSUMABLE ; premier marqueur de sang ignoré | 5 d ; simulé `pilgrims.js:127, 232` | — | conforme |
| Day of His Wrath | Remplace Laying on of Hands ; jet risqué ; réussite : blessure IGNORE ARMOUR sur 1 ennemi à 3'' ; critique : +1 dé | identique ; `pilgrims.js:292-298` | — | conforme |
| Favour of the Lord | 1 bénédiction par tour | `pilgrims.js:238-244` | — | conforme |
| Heaven Awaits ; The Unclean (0-2 prisonniers) | idem | c2:1095, 1097 ; prisonnier 0-2 (c2:1163) | — | conforme |
| Profils hérités | Écarts de la section 1 (War Prophet 90, Nun 60, Martyrdom Device 25 + Minenhelm, capirote des prisonniers, Castigator, Anchorite) | War Prophet 80 (c2:1160), Nun 50 (c2:1164)… | coût / règle | fort |

---

## 3. War Pilgrimage of Saint Methodius (fc_trenchpilgrim_fv_warpilgimageofsaintmethodius) — p.16-17

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Anchorite Cloister | Jusqu'à 2 Anchorites ; **ils ne sont pas obligés de finir leur Dash au plus près d'un ennemi visible** | « jusqu'à deux Anchorite Shrines » seulement (c2:1168) | règle | faible à moyen (voir Incertain) |
| Anchorite Armoury | Tir +0 DICE au lieu de « − » ; armes à distance d'Anchorite ; 2 pièces de Battlekit d'Anchorite max | Texte « au lieu de −1 DICE » (c2:1167) ; profil +0D (c2:1243) ; limite 2 pièces validée `pilgrims.js:419-421` | — | conforme (texte cosmétique) |
| Gunsmith Monks | La règle n'existe plus sous ce nom : les lignes sont dans l'armurerie de variante (Automatic Rifle 40 d Bayonet Lug Limit 1 ; Machine Gun 50 d Limit 2 ; SMG 30 d Bayonet Lug/Shield Combo Limit 1), MG et SMG **remplaçant** celles de l'armurerie TP | Règle `R|Gunsmith Monks` (c2:1174) + lignes aux mêmes prix/limites (c2:~1180-1200) | renommé | faible |
| Autocannon | 55 d ; 2 mains (1 main sur Anchorite), 48'', +1 INJURY DICE, AUTOMATIC 3, HEAVY, INNATE ; Full Auto : AUTOMATIC 5 + RISKY + RELOAD | « Auto Cannon » 55 d (ex:121) ; `weapons2.js:8` auto 3, injD 1, heavy ; aucune simulation du mode Full Auto trouvée | renommé (graphie) / règle non simulée | faible |
| Gas Censer | 50 d ; 2 mains, **6''**, GAS, IGNORE ARMOUR, INNATE, RELOAD ; Cloud of Gas | 50 d, portée 0 dans la ligne (ex:122) ; nuage simulé `pilgrims.js:347-353` | stat (portée du tir normal) | faible |
| Trench Mortar | 40 d ; 6''-36'', +1 INJURY DICE, BLAST 3'', FIRE, HEAVY, IGNORES COVER, SCATTER, INNATE ; pas de cible à moins de 6'' | 40 d (ex:120) ; `weapons2.js:31` conforme ; portée minimale : non vérifiée dans le code | — | conforme (min. 6'' : Incertain) |
| Punt Gun d'Anchorite 10 d ; Anti-Materiel Rifle 40 d ; Heavy Flamethrower 45 d | idem | ex:117-119 | — | conforme |
| Gas Filters 5 ; Grand Anchorite 15 L1 ; Hallowed Anchorite 10 L1 ; Holy Diesel Engine 10 ; Piston Legs 10 ; Sacred Geometry 10 L1 ; Wrathful Cherub Face 20 | idem (Gas Filters : INNATE, NEGATE GAS) | ex:123-129 (« Gas Filter » ; EQ sans texte dans court3) ; simulations : `items2.js:25` + `actions.js:58` (Grand Anchorite), `actions.js:90` (Diesel), `pilgrims.js:99` (Geometry), `:259/342` (Piston Legs), `:196-203` (Cherub) | — | conforme (effet Negate Gas du Gas Filter : Incertain) |
| Hallowed Anchorite | Retire UNPROMOTABLE et permet la promotion ELITE | Texte « peut être promu ELITE » | règle (lié au nouveau mot-clé) | faible |
| Wrathful Cherub Face | Ennemi sans FEAR commençant son activation à 1'' : doit faire Retreat **et ne peut faire aucune action à jet risqué tant qu'il est à 1''** | `pilgrims.js:196-203` : retraite forcée seule | règle partiellement simulée | faible |
| Chaste Order | Nonnes : Standard Armour obligatoire, 3 max | c2:1169 ; `pilgrims.js:416-417` | — | conforme |
| Communicant Heresy, Followers of St Methodius, Mortal Sin, Treasure in Heaven | idem | c2:1170-1173 | — | conforme |
| Profils hérités | War Prophet 90, Nun 60, Castigator (Path of Righteousness, Whip −1 dé), Anchorite (mots-clés, armes de mêlée) | 80 (c2:1236), 50 (c2:1242)… ; l'Anchorite Methodius de l'outil a en plus un `Combat Helmet` imposé (c2:1243), absent du compendium | coût / règle / supprimé | fort |

---

## 4. Procession of the Sacred Affliction — variante de Trench Pilgrims (fc_trenchpilgrim_fv_processionofthesacredaffliction)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Variante elle-même | **N'existe plus** dans le compendium Trench Pilgrims v1.1 (seules variantes : Cavalcade, Methodius). La Procession est une faction à part (compendium dédié) | Faction-variante complète avec 7 règles (c2:1014-1090 : Face Thy Fears, Hammer and Anvil, Melee-Focused, Punishing Millstones, Reliquary Armoury, Wrath of God, Zealot Strength) ; code dédié `pilgrims.js:22, 31-34, 39, 402-410` | supprimé | fort (doublon à retirer ou à marquer « héritage ») |

---

## 5. Procession of the Sacred Affliction (fc_cf_processionofthesacredaffliction)

### 5.1 Règles de bande
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Punishing Millstones | +1 dé de blessure en mêlée sur cible à terre (total +2) ; s'applique à toute la bande, variantes incluses | idem (c2:416) ; `pilgrims.js:85-88, 133` (exclut mercenaires **et Ecclesiastic Prisoners**, exclusion qui venait de l'ancienne variante TP et ne figure pas dans le compendium) | règle | moyen |
| Wrath of God | Jusqu'à 1 **Lazarist Castigator, Leper-Pilgrim** ou Martyr Penitent, 15 d ; jamais de marqueur de sang, NEGATE FEAR, pas de roue, ni arme à distance ni armure, socle 32 mm | Texte « Castigator, Trench Pilgrim » (c2:417) ; code correct `pilgrims.js:20-22, 97, 126, 395-398` | renommé (texte) | faible |
| Bayonet Flamethrowers | Bayonet Lug sur les Flamethrowers | c2:418 ; `pilgrims.js:89-91` | — | conforme |

### 5.2 Profils
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Lazarist Prophet — disponibilité | **1 obligatoire** | « 0-1 » (c2:485 ; pilgrim.txt `min=0 max=1`) | règle | moyen |
| Lazarist Prophet — reste | 90 d ; Gift of the Sacrament (sang **ou infection**, 1 / 3) ; Loudspeakers (ancienne rédaction, sans la clause grimper/sauter) ; Memento Mori | 90 d ; `pilgrims.js:286-288` ne retire que des marqueurs de **sang** (pas d'infection) | règle partiellement simulée | faible |
| Lazarist Communicant | 100 d, 0-1 ; « Cross or Helm » = compte comme **Iron Capirote + Gas Mask** ; **pas de Martyrdom Pills** ; Bodyguard (exclusion BLAST / Flame Cannon) | 100 d ; `Communicant Cross` sans effet décrit (c2:486) ; l'exclusion des Martyrdom Pills n'existe que dans pilgrim.txt (ctx), pas dans la ligne `U|` | règle | moyen (voir Incertain) |
| Lazarist Castigator | 50 d, 0-1 ; Whip of God **avec −1 dé de blessure optionnel** ; Zealot Strength +5 d | c2:487 ; simulation sans le −1 dé (`pilgrims.js:307-313`) ; upgrade Zealot Strength en double (« Limit 3 ») | règle | moyen |
| Leper-Pilgrims | 30 d ; Martyr Penitent 45 d ; Zealot Strength : 3 modèles max dans la bande, socle 32 mm | c2:488 : upgrades en double (Limit 1 et Limit 3), dédoublonnés et limite 3 dans `pilgrims.js:29-33, 403-405, 424` | — | conforme (donnée brute sale) |
| Stigmatic Nun | 60 d, 0-4 | 60 d (c2:489) | — | conforme |
| Ecclesiastic Prisoner | 20 d ; Martyrdom Device 25 d (×4), Minenhelm +10 d ; **pas d'Iron Capirote** ; Minenhelm Slam (rédaction PSA : peut attaquer sans arme) | 25 d / 10 d OK ; kit imposé `equipment:Iron Capirote` (c2:490) | supprimé | moyen |
| Martyrdom Device (PSA) | BLAST 3'', SHRAPNEL ; LdV requise ; attaque SHRAPNEL | Simulation sans LdV ni SHRAPNEL (`pilgrims.js:335-336`) | règle | fort |
| Anchorite Shrine | Mots-clés avec NEGATE SHRAPNEL ; armes : Bonebreaker +1 INJURY DICE, Catherine Wheel +1 DICE ; pas de Symphony of Slaughter ; victime = Leper-Pilgrim ou prisonnier | c2:491 (mêmes écarts qu'en 1.2) ; `pilgrims.js:220` accepte bien Leper-Pilgrims | stat / mot-clé / supprimé | moyen |

### 5.3 Armurerie
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Incendiary Grenades | 10 d | 15 d (bloc 1, c2:~441) + doublon 10 d | coût | moyen |
| Blessed Millstone | 5 d, **Leper-Pilgrims only**, Limit 2 | « Trench Pilgrim only » dans la ligne ; corrigé par `pilgrims.js:40` | renommé (donnée) | faible |
| Holy Icon Shield | 20 d, Shield Combo (pas de restriction ELITE) | 20 d, Impervious (c2:~450) | — | conforme (Shield Combo non listé) |
| Holy Icon Armour | 30 d ; −1 INJURY MODIFIER, IMPERVIOUS | 30 d ; `weapons2.js:78` mod −1 | — | conforme |
| Great Flail/Scourge 15 d L3 ; Punt Gun 20 d L1 ; Anti-Tank Hammer 35 d L3 (sans ELITE) ; Ragged Vestments 10 d ; Penitent's Phylactery 12 d L2 ; Bells of Warding 2 G ELITE L1 ; Sniper Rifle 2 G ; SMG 2 G ; Field Shrine 2 G ; Holy Relic 2 G ; Troop Flag 1 G | idem | c2:420-480, ex:1, 4, 5, 19, 34, 63 ; simulations `pilgrims.js:98, 133, 152, 154, 182` | — | conforme |
| Blessed Millstone — libération | Mouvement retrouvé +1'' supplémentaire | `pilgrims.js:154` : +2 (−1 annulé, +1 bonus) | — | conforme |
| Iron Capirote, Machine Gun | Absents de l'armurerie PSA | Absents (c2:420-480) | — | conforme |

---

## 6. The Knights of Saint Lazarus (…_fv_theknightsofsaintlazarus)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Blessed Armoury | Automatic Pistol 15 d, Great Sword 7 d ; pas d'arme à distance > 15 d ni en gloire | 15 d / 7 d (c2:~1800) ; filtre `pilgrims.js:45` | — | conforme |
| Knightly Order | 1-3 Leper-Knights (entrée Castigator, armure obligatoire, mêlée +2, Knightly Code) | Leper Knight 50 d, 1-3, +2D (c2:1835) ; `pilgrims.js:155-158, 414` | — | conforme |
| Sacred Code | 1-6 Nonnes ; pas de Communicant ni de Castigator ; pas de Retreat volontaire | Nonne 1-6 (c2:1832) ; `pilgrims.js:92` | — | conforme |
| Followers of Saint Lazarus | Patron Temporal Lord possible | c2:1764 | — | conforme |
| Lazarist Prophet | 1 obligatoire | « 0-1 » (c2:1829) | règle | moyen |
| Hérités | Prisonnier sans capirote, Incendiary Grenades 10 d, Anchorite, Martyrdom Device (LdV + SHRAPNEL) | mêmes écarts qu'en section 5 | divers | moyen |

## 7. Procession of the Blessed Flock (…_fv_processionoftheblessedflock)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Dishevelled Procession | 0-2 Nonnes ; ni Anchorite ni Leper-Pilgrims | Nonne 0-2 (c2:1905), unités absentes ; règle orthographiée « Disheveled » | — | conforme |
| Flagellant Flock | Prisonniers : Tir −1 DICE ; accès Musket, Blunderbuss, Warcross, Flail, Ragged Vestments, Trench Shield | −1D + liste autorisée (c2:1906) | — | conforme |
| Guidance | Communicant hors de 6'' d'un Castigator : tous ses jets deviennent risqués | `pilgrims.js:109, 193-195` | — | conforme |
| Scavenged Armoury | Pas d'Automatic Pistol, Semi-Auto, Sniper, SMG, Incendiary Grenades, Reinforced Armour | Lignes absentes de l'armurerie (c2:~1846) ; AG Sniper/SMG non attribués à FLOCK | — | conforme |
| Shepherds and Lambs | 1-3 Castigators, 1-6 Communicants (1 Castigator pour 2), Communicants sans ELITE | c2:1907-1908 ; `pilgrims.js:425-427` | — | conforme |
| Lazarist Prophet | 1 obligatoire | « 0-1 » (c2:1904) | règle | moyen |

---

## 8. Iron Sultanate (fc_ironsultanate)

### 8.1 Règles de bande
Aucune règle spéciale des deux côtés (conforme).

### 8.2 Profils (section « Elite / Troops Warband Entries »)
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Yüzbaşı — nom | « Yüzbaşı » | « Yüzbaşı Captain » (c2:62) | renommé | faible |
| Yüzbaşı — coût | **75 d** | 70 d (c2:62 ; Silahdar c2:788 : 70 d) | coût | fort |
| Yüzbaşı — mots-clés | SULTANATE, ELITE, LEADER, NEGATE FEAR, **STRONG**, TOUGH | Sultanate, Elite, Tough, Leader, Negate Fear (pas de Strong) | mot-clé | moyen |
| Yüzbaşı — **Janissary Veteran** | Option +5 d donnant Mehterân (+1D au Dash à 4'' d'un Musical Instrument, total +2D) | Absent | nouveau | moyen |
| Yüzbaşı — Mubarizun | +1 dé de blessure contre une cible TOUGH | Texte présent (c2:62) ; aucune simulation trouvée dans le code hors compendium.js | règle non simulée | moyen |
| Jabirean Alchemist | 55 d, 0-1, 6''/+2/+1 ; Mastery of the Elements (FIRE/GAS/SHRAPNEL sur toutes ses armes **à distance et de mêlée**, appliqué **après les effets AMMUNITION**) ; Elemental Change (jet risqué) | 55 d, mêmes stats (c2:63) ; texte tronqué dans le scrape ; aucune simulation trouvée (action proposée en « manuelle » via `actions.js:243`) | règle (texte précisé) | faible |
| Sultanate Assassin | 85 d, 0-1, 6''/+1/+2 ; Temporal Assassin ; Time Slip (redéploiement à 6'', cas retraite et SCATTER précisés) | 85 d (c2:64) ; aucune simulation trouvée | — | conforme en données |
| Azeb | 25 d, 6''/+0/−1 ; Light Skirmishers +5 d | c2:65 (« Skirmisher − 5 ») | — | conforme |
| Sultanate Sapper | 50 d, 0-2 ; Shovel INNATE ; Defuse Mine, Fortify, Forward Positions, Set Mine ; SULTANATE, NEGATE MINED | c2:66 (+ entrée descriptive « Detonating Mines ») ; Fortify codé (`factions.js:45`, `actions.js:224`) | — | conforme |
| Lion of Jabir — mots-clés | SULTANATE, ARTIFICIAL, **LIMITED POTENTIAL** | Sultanate, Artificial (c2:67) | mot-clé | faible (campagne) |
| Lion of Jabir — reste | 60 d, 0-2, 8''/−/+1, 50 mm ; Agile, Artificial Life, Pin, Teeth and Claws ; Royal Lion : CLEAVE 2 +5 d, FEAR +5 d | Options nommées « Ferocious Claws » / « Fierce and Brave » à 5 d | renommé | faible |
| Janissary — capacité | **Mehterân** seulement (+1D au Dash près d'un Musical Instrument) ; **plus de Counter-Charge** | Counter-Charge (c2:68) | règle | moyen |
| Janissary — reste | 55 d, 0-6, 6''/+1/+1, 32 mm, SULTANATE, STRONG | identique | — | conforme |
| Brazen Bull — coût | **115 d** | 100 d (c2:69, 706, 787) | coût | fort |
| Brazen Bull — mots-clés | SULTANATE, ARTIFICIAL, FEAR, **LIMITED POTENTIAL, NEGATE SHRAPNEL**, STRONG, TOUGH | Sultanate, Strong, Tough, Fear, Artificial | mot-clé | moyen |
| Brazen Bull — **Living Battering Ram** | Après une charge finie à 1'' d'ennemis : jet de réussite par ennemi à 1'' (−1D si socle ≥ 40 mm) ; réussite = ennemi à terre | Absent (c2:69 : Artificial Life + Trample) | nouveau | fort |
| Brazen Bull — Trample, Battlekit | Trample (mêlée sans arme, IGNORE ARMOUR, cible à terre) ; armes HEAVY uniquement, pas de Shovel sauf Marid | idem (`ranged:kw_heavy…`) | — | conforme |

### 8.3 Armurerie (section « Armoury Tables » + « Iron Sultanate Battlekit »)
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Alaybozan | **10 d**, Sappers only, Shield Combo ; 2 mains, 12'', **SHOTGUN**, SHRAPNEL | 9 d (c2:3) ; `weapons2.js:6` sans mot-clé shotgun | coût / mot-clé | moyen |
| Machine Gun | Limit 1, **40 d** | 50 d, Limit 1 | coût | moyen |
| Incendiary Grenades | Jabirean Alchemist only, **10 d** | 15 d (bloc 1) | coût | faible |
| Gas Grenades | Limit 4, 10 d | Présentes seulement dans le bloc 2 (10 d, Limit 4) | — | conforme |
| Halberd-Gun | **30 d**, ELITE only, **Shield Combo, Limit 2** ; 2 mains, 24''/mêlée, **+1 INJURY DICE**, ASSAULT, BLOCK, CUMBERSOME, **HEAVY** | 20 d, Elite only, sans limite ; mots-clés Assault+Cumbersome+Block ; `weapons2.js:33` type « r » uniquement, sans injD ni heavy | coût / limite / stat / mot-clé | fort |
| Flame Cannon | 60 d, Brazen Bull, Limit 1 ; 1 main, 12'', **ASSAULT**, FIRE, HEAVY, IGNORE ARMOUR ; Greek Fire : viser un point visible à 12'', les modèles ne bloquent pas la LdV, blessure pour chaque modèle touché par la ligne, **plus tout allié à 1'' d'un ennemi touché** | 60 d, L1 ; mots-clés sans Assault ; ancien Greek Fire (ligne arrêtée par terrain plus haut que le tireur, pas de clause alliés) ; `weapons2.js:14` : 2 mains, traité comme `flamethrower` | mot-clé / règle / stat (mains) | moyen |
| M.U.R.A.D. Bombard | 50 d, BB, L1 ; 1 main, 36'', **+1 DICE**, BLAST 3'', HEAVY, SCATTER ; Echoing Blast | 50 d ; `weapons2.js:19` blast 3, scatter, heavy, **sans +1D** ; Echoing Blast : aucune simulation trouvée | stat | moyen |
| Siege Jezzail | 30 d ; 30'', +1 INJURY DICE, HEAVY | `weapons2.js:28` | — | conforme |
| Sniper Rifle | ELITE & Janissaries, Limit 2, 35 d | idem | — | conforme |
| Assassin's Dagger | 15 d ; +1 INJURY MODIFIER, CRITICAL ; Slashing Attack | `weapons2.js:43` ; Slashing Attack non simulée (non trouvée) | — | conforme en données |
| Titan Zulfiqar | 30 d, BB ; 1 main, +2 INJURY MODIFIER, CRITICAL, HEAVY | `weapons2.js:63` | — | conforme |
| Alchemist Armour | 50 d, ELITE, L1 ; −2 INJURY MODIFIER, NEGATE FIRE, NEGATE GAS ; −1 dé de blessure contre FIRE/GAS même avec IGNORE ARMOUR | `weapons2.js:70` mod −2, negate fire/gas | — | conforme (clause −1 dé : non vérifiée) |
| Marid Shovel | 15 d, BB ; HEAVY ; couverture au départ en terrain ouvert ; **utilisable comme Trench Club** | Ancien texte : utilisable comme arme de mêlée **à 2 mains** (court3 `EQ|Marid Shovel`) | règle | faible |
| Alchemical Ammunition 3 d (AMMUNITION +1 DICE) ; Corrosive Ammunition 10 d L5 (AMMUNITION ARMOUR PIERCING) | Utilisables avec Alaybozan, Halberd-Gun, Jezzail, Siege Jezzail ; la phrase sur la non-réallocation en campagne a disparu | court3 EQ : ancienne rédaction avec interdiction de réallocation | règle (campagne) | faible |
| Cloak of Alamut | 25 d, ELITE, L1 ; −1D supplémentaire si la cible a le modificateur de couvert | `engine.js:496` | — | conforme |
| Wind Amulet 10 d L2 (+3'' une fois par partie) | idem | `items.js:12, 51-59` | — | conforme |
| Alchemical Fire 10 d ELITE L3 ; Al-inbīq Kit 15 d Alchemist only ; Takwin Anqā Bird 2 G ELITE L1 ; Holy Relic 2 G ; Troop Flag 1 G ; Binoculars 10 ELITE ; Combat Helmet 5 ; Gas Mask 5 ; Medi-kit 5 ; Mountaineer 3 L2 ; Musical Instrument 15 L1 ; Shovel 5 ; Jezzail 7 ; Musket 5 ; Pistol 6 ; Shotgun 10 ; Flamethrower 30 L3 ; mêlée standard ; Frag 7 ; Trench Shield 10 ; Reinforced 40 (ELITE & Janissaries) ; Standard 15 | idem | c2:3 (blocs 1 et 2), ex:3, 4, 5 ; `engine.js:432`, `items2.js:20, 37, 86, 148` | — | conforme |

---

## 9. Assassins of Alamut (outil : « Fidai of Alamut - The Cabal of Assassins », fc_ironsultanate_fv_fidaiofalamut)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Nom de la variante | **Assassins of Alamut** | « Fidai of Alamut - The Cabal of Assassins » (c2:567) ; règles rédigées « Fida'i of Alamut Warband » | renommé | faible |
| Art of Assassination — Hallucinogen Disguise | **10 d** | 20 d (ex:97) | coût | moyen |
| Art of Assassination — Mirage of Time 15, Secret Paths 10, Thunderbolt of Alamut 20 | idem | ex:98-100 ; `iron.js:64-67, 121-137, 148-178` | — | conforme |
| Golden Khanjar | 20 d, **Master Assassin & Sultanate Assassins**, Limit 2 ; 1 main, +1 INJURY MODIFIER, CLEAVE 2 | 20 d, L2, « Sultanate Assassin only » (c2:~569) ; Master Assassin rattaché par `extras.js:108` ; `weapons2.js:52` conforme | — | conforme |
| Bow of Alamut | 50 d, L1 ; 2 mains, 40'', ASSAULT, CRITICAL, IGNORE ARMOUR ; Temporal Slipstream | `weapons2.js:11` ; Slipstream : simulation non trouvée | — | conforme en données |
| Hashashin Leaf | 5 d, L4, CONSUMABLE ; STRONG pour la partie | `items.js:8` | — | conforme |
| Dervishes | 0-4 ; entrée Janissary, pas de Reinforced Armour, STRONG remplacé par IGNORE OFF-HAND WEAPON ; **Counter-Charge : +1D en mêlée si le modèle a fait une action de Charge plus tôt dans l'activation** ; Whirling Dervishes : −1D aux tirs qui le ciblent | Dervish 55 d 0-4 (c2:634) ; mot-clé ajouté `iron.js:14` ; ancien Counter-Charge (« si la première action de l'activation est une Charge ») ; aucune simulation trouvée des deux capacités | règle (condition élargie) | faible |
| Dervish — Mehterân | L'entrée Janissary v1.1 n'a plus que Mehterân ; le texte de variante ne dit pas si le Dervish le conserve | Non présent | — | Incertain |
| Master Assassin | 95 d, LEADER, TOUGH, obligatoire | c2:630 | — | conforme |
| Alamut Alone, Assassin Acolytes (3 Azebs INFILTRATOR +10 d), Flock of Assassins (0-2), Killing Squad (1 Fireteam) | idem | c2:568-574, 632 | — | conforme |
| Hérités | Machine Gun 40 d, Alaybozan 10 d + SHOTGUN, Halberd-Gun 30 d L2 | 50 / 9 / 20 (c2:~576) | coût | moyen |

---

## 10. Defenders of the Iron Wall (fc_ironsultanate_fv_defendersoftheironwall)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Silahdar — coût et mots-clés | Entrée Yüzbaşı → **75 d**, STRONG inclus ; option Janissary Veteran disponible | 70 d, Strong présent (c2:788) | coût | fort |
| Silahdar — Rapid Redeployment | Remplace Mubarizun : après le déploiement des deux bandes et avant les Infiltrators, redéployer n'importe quel modèle ami | Champ capacités vide dans la ligne `U|` (c2:788) ; aucune simulation trouvée | règle absente de la fiche | moyen |
| Anqā Guard | 10 d, **Silahdar & Sultanate Sappers only** | 10 d sans restriction dans le scrape ; `iron.js:36` restreint à **Silahdar seul** | restriction | moyen |
| Explosive Charges | 35 d, **Silahdar & Sappers only**, Limit 1 ; le terrain miné doit pouvoir être retiré du champ de bataille (l'ancienne exclusion « objectif de scénario » a disparu) | 35 d, L1 ; `iron.js:36` : Silahdar seul ; ancien texte (court3) | restriction / règle | moyen |
| Iron Wall Kalkan | 30 d, **Brazen Bull only**, Limit 1 ; COVER ; Othismos est désormais une **ACTION** remplaçant Move/Dash/Charge, avec jet de blessure si l'ennemi est poussé contre un terrain > ½'' | 30 d, L1, **sans restriction** (c2:~720) ; ancien Othismos (pendant un Move) ; `weapons2.js:90` | restriction / règle | moyen |
| Banner of Desert Wind — Sandstorm | 30 d, L1 ; −1 Mouvement pour les modèles commençant leur activation à **12''** d'un porteur ennemi debout | Ancien texte 24'' (court3) ; `engine.js:189-190` : **24''** | règle / stat | moyen |
| Sultanate Grand Cannon | 60 d, Limit 2 ; **1 main**, 48'', **+2 INJURY MODIFIER**, DEPLOYABLE, HEAVY, IGNORE ARMOUR ; batterie (1 tir/tour par un servant à 1'', sans mouvement), Reposition!, Unstoppable Object (recul forcé D6'') | `weapons2.js:29` : **2 mains**, **injD:2 (+2 dés de blessure)** ; batterie `iron.js:27-33` ; version portée réservée au Brazen Bull `iron.js:37` ; Unstoppable Object `engine.js:672` | stat | moyen |
| Marksmanship of the Iron Wall | +2D au lieu de +1D en position élevée | Règle affichée (c2:716) ; simulation non trouvée par recherche de nom | — | Incertain |
| Sappers Corps | 0-4 Sappers ; +1D pour grimper une paroi abrupte | Sapper 0-4 (c2:786) | — | conforme en données |
| Siege Jezzail Teams | +1D si allié à 1'' | `engine.js:481` | — | conforme |
| Janissary Officers | 0-2 Janissaries ELITE (capacité désormais Mehterân) | Janissary Officer 0-2, Counter-Charge (c2:790) | règle | moyen |
| Sipahi | 1 Sipahi Automaton Cavalry à 110 d (entrée Mamluk Faris, mot-clé SULTANATE) | 110 d, 0-1, **sans mots-clés** (c2:789) | mot-clé | faible |
| Far from the Sublime Gate | Pas de Lions, Yüzbaşı, Assassins ; pas de Cloak of Alamut ni Wind Amulet | Unités et objets absents (c2:~720) | — | conforme |
| Hérités | Brazen Bull 115 d + Living Battering Ram + mots-clés ; Machine Gun 40 ; Alaybozan 10 ; Halberd-Gun 30 L2 ; Incendiary Grenades 10 | 100 / 50 / 9 / 20 / 15 | coût / nouveau | fort |

---

## 11. House of Wisdom (fc_ironsultanate_fv_houseofwisdom)

| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Alchemists | 1-2 Alchemists ; Alchemist Armour Limit 2 | Ligne `U|` « 0-1 » (c2:702) corrigée en 1-2 par `iron.js:19` ; Alchemist Armour L2 (c2:~646) | — | conforme |
| Secrets — School of Medicine | 15 d ; jet +1D ; retire 2 sang ou 1 infection (soi ou ami à 1'') ou relève un ami à 1'' ; pas de Medi-kit | Nommé « Medicine » (ex:101) ; `iron.js:70, 89-118` | renommé | faible |
| Secrets — Cartography & **Geometry** | 20 d ; 2 modèles (socle ≤ 32 mm) INFILTRATOR | « Cartography and **Geography** » (ex:102) ; `iron.js:121-133` | renommé | faible |
| Secrets of Takwin 20 ; Chemistry & Alchemy 25 ; Philosophy, Poetry and Theology 20 | idem | ex:103-105 ; `iron.js:69, 76-87, 148-166` | — | conforme |
| Kavasses | 3 Azebs max, mêlée −1 → +0 pour +5 d, perdent Light Skirmisher | Upgrade « Kavass » 5 d L3 (c2:707) ; `iron.js:68` ; perte de Skirmisher : non vérifiée | — | conforme (Incertain sur l'exclusion) |
| Noble Guardians | 0-2 Fāris (entrée Janissary + ELITE ; capacité désormais Mehterân) | Fāris 55 d 0-2, Counter-Charge (c2:706) | règle | moyen |
| Pride of Jabir (0-3 Lions) ; Private Venture | idem | Lion 0-3 (c2:705) | — | conforme |
| Takwin Homunculus — mots-clés | SULTANATE, ARTIFICIAL, **LIMITED POTENTIAL** | Sultanate, Artificial (c2:708) | mot-clé | faible |
| Takwin Homunculus — profil et formules | 40 d, 0-2 (1 par Alchemist) ; Additional Arm 15, Elemental Resistance 40, Enslaved Mind 10, Gargantuan Size 20, Hawk Eyes 10, Human Hands 10, Hypnotic Eyes 15, Inhuman Strength 15, Massive Size 30, Regenerative Tissue 25, Seal of Solomon 10, Startling Speed 10, Terrifying Appearance 10, Two Heads 5, Wings 30 | Tous présents aux mêmes coûts (c2:708) ; validation `iron.js:50-52` | — | conforme |
| Unité « Golem » | **Inexistante** dans le compendium | `MU|fc_ironsultanate_fv_houseofwisdom|Infantry|Golem|40|Unlimited` avec « Golem's Limit : 50 d d'améliorations » (ex:113) | supprimé | moyen |
| Fire Shield | 20 d, Shield Combo, Limit 2 ; −1 INJURY MODIFIER, NEGATE FIRE ; −1 dé contre FIRE | 20 d L2 ; `weapons2.js:87` mod −1 (negate fire non visible dans cette ligne) | — | conforme (Incertain sur Negate Fire) |
| Elixir of Al-Khidr | 10 d, L1, CONSUMABLE ; TOUGH pour la partie, pas pour ARTIFICIAL | « Elixer » (graphie) ; `items.js:9` | renommé (graphie) | faible |
| Weapon Collections | 1 objet de l'armurerie New Antioch + 1 de Trench Pilgrims à la création | `iron.js:20-22` | — | conforme |
| Hérités | Brazen Bull 115 d + Living Battering Ram ; Machine Gun 40 ; Alaybozan 10 ; Halberd-Gun 30 L2 ; Incendiary Grenades 10 ; Lion LIMITED POTENTIAL | 100 / 50 / 9 / 20 / 15 | coût / nouveau | fort |

---

## Conforme (en bref)

- Trench Pilgrims : stats de tous les profils, coûts Castigator 50, Communicant 100, Trench Pilgrim 30, Prisonnier 20, Anchorite 140 ; quasi toute l'armurerie de base (hors Incendiary Grenades et Great Flail) ; objets de gloire MG / Sniper / SMG / Holy Icon Shield / Field Shrine / Holy Relic / Troop Flag.
- Cavalcade : Day of His Wrath, Favour of the Lord, Heaven Awaits, The Unclean, Sacrificial Lamb (5 d, effet simulé).
- Methodius : coûts et limites de toutes les armes et pièces d'Anchorite, Chaste Order, Mortal Sin, Treasure in Heaven, Communicant Heresy, prix MG 50 / Automatic Rifle 40 / SMG 30.
- Procession (faction « cf ») et ses deux variantes : coûts des profils (Prophet 90, Nun 60, Device 25, Minenhelm 10), toute l'armurerie spécifique (Millstone, Phylactery, Ragged Vestments, Holy Icon Armour/Shield, Bells of Warding, Great Flail L3, Punt Gun L1), Punishing Millstones, Wrath of God, Bayonet Flamethrowers, Knightly Code, Guidance, Shepherds and Lambs, Blessed Armoury, Scavenged Armoury.
- Sultanat : stats de tous les profils ; coûts Alchemist 55, Assassin 85, Azeb 25, Sapper 50, Lion 60, Janissary 55 ; Jezzail, Siege Jezzail, Sniper Rifle, Titan Zulfiqar, Assassin's Dagger, Alchemist Armour, Cloak of Alamut, Wind Amulet, munitions, objets de gloire Takwin Anqā Bird / Holy Relic / Troop Flag.
- Variantes Sultanat : Master Assassin 95, Golden Khanjar, Bow of Alamut, Hashashin Leaf, arts Mirage / Secret Paths / Thunderbolt ; Sipahi 110, Siege Jezzail Teams, Sappers 0-4 ; tous les coûts de formules du Homunculus, Secrets (hors noms), Fire Shield, Elixir, Weapon Collections.

## Incertain

1. **Dash forcé des Pilgrims** : Path of Righteousness (Castigator) et Anchorite Cloister (Methodius) lèvent une obligation de finir le Dash au plus près d'un ennemi visible. Cette obligation n'est écrite dans aucun des trois compendiums lus (probablement une règle du livre v1.1 ou liée à un mot-clé) ; rien d'équivalent trouvé dans l'outil. À recouper avec l'audit des règles générales.
2. **Version du compendium Procession** : aucune mention « Version 1.1 » trouvée ; il diverge du compendium Trench Pilgrims v1.1 sur Loudspeakers (pas de clause grimper/sauter), Minenhelm Slam (pas de suppression du −1D), mots-clés (pas de UNPROMOTABLE / LIMITED POTENTIAL / INNATE / CONSUMABLE), Martyrdom Device (« tous les modèles » au lieu de « tous les autres »). Impossible de dire lequel fait foi pour les profils partagés.
3. **Symphony of Slaughter** : absente des deux compendiums ; la double attaque de l'Anchorite (deux armes 1 main INNATE) relève peut-être des règles générales v1.1 d'armes en main faible. À vérifier dans le livre de règles avant de supprimer.
4. **Laying on of Hands** : la phrase d'auto-soin a disparu du compendium TP alors que Gift of the Sacrament (PSA) la conserve ; le Prophète étant lui-même « un modèle ami à 6'' », l'effet pratique n'est pas tranché.
5. **Doublons d'armurerie** (bloc 1 / bloc 2 de `comp2.txt`) : je n'ai pas déterminé quel prix l'interface applique quand un objet figure deux fois (Incendiary Grenades 15 puis 10). L'écart de coût signalé suppose que la première occurrence l'emporte.
6. **Effets d'équipement portés par compendium.js** (non lu, conformément à la consigne) : Iron Capirote, Communicant Cross (Negate Fear/Gas/Shrapnel), Gas Filter (Negate Gas), Negate Shrapnel de base de l'Anchorite, Negate Fire du Fire Shield, clause « −1 dé contre FIRE/GAS » de l'Alchemist Armour. Aucune ligne `EQ|` pour Iron Capirote / Communicant Cross dans `scrape/court3.txt` et aucun code dédié trouvé hors compendium.js ; conformité non établie.
7. **Capacités du Sultanat sans simulation trouvée** (recherche par nom dans tous les .js hors compendium.js et fichiers 3D) : Mubarizun, Mastery of the Elements, Elemental Change, Time Slip, Temporal Assassin, Counter-Charge, Whirling Dervishes, Artificial Life, Pin, Trample, Set/Defuse Mine, Forward Positions, Slashing Attack, Echoing Blast, Temporal Slipstream, Othismos, Rapid Redeployment, Marksmanship of the Iron Wall. Elles semblent n'être qu'affichées (ou proposées en action manuelle, `actions.js:243`). Si elles sont codées sous un autre identifiant, je ne l'ai pas vu.
8. **Objets de gloire de l'outil absents des armureries des compendiums** : Pilgrims/Procession — Rocket-Propelled Grenade 2G, Holy Grenade 2G, Donkey's Jawbone 4G, Horn of Joshua 9G, Trench Dogs (ex:10, 36-42) ; Sultanat — Sniper Scope 2G, Kilij 2G, RPG 2G, Masterworks Jezzail 4G, Damascus Armour 5G, Knighthood 4G, Field Hospital 10G, Mobile Sultanate Grand Cannon 10G, Regimental Kasik 4G, Trench Dogs (ex:6-17, 83). Ils viennent probablement des tables d'exploration/gloire du livre de règles ; hors périmètre des compendiums, donc ni confirmés ni infirmés.
9. **Mercenaires** (Sister of Saint Cosmas, Witchburner, Scripture Guardian, Observer, Communicant Anti-Tank Hunter, Mendelist Ammo Monk, Mamluk Faris) : non couverts par ces trois compendiums.
10. **Dervish et Mehterân / Janissary Officers et Fāris** : ces unités « utilisent l'entrée Janissary », dont la seule capacité v1.1 est Mehterân ; le compendium donne explicitement Counter-Charge aux seuls Dervishes. J'en déduis que Janissary Officers et Fāris perdent Counter-Charge, mais ce n'est pas écrit noir sur blanc.
11. **Trench Mortar** : portée minimale de 6'' et Gas Censer en tir normal (6'') non vérifiées dans le moteur.
12. **Numéros de page** : seuls ceux du compendium Trench Pilgrims sont fiables (sommaire) ; l'extraction des deux autres ne conserve pas la pagination.
