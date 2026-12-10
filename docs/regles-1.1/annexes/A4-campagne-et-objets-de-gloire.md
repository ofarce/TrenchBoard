# Audit v1.1 — Campagne et objets de gloire (pages 45 à 75)

Sources : texte v1.1 `rb/campaign_p45-75.txt` (+ version mise en page pour les tableaux p.65-66) ; outil : `factions.js`, `roster.js`, `items2.js`, `weapons2.js`, `engine.js`, `extras.js`, `court.js`, `ui.js`, lignes `AG|` / `EQ|` de `scrape/extra.txt` et `scrape/court3.txt`. Chemins relatifs à `/home/drums/code/Trenchboard`. Audit en lecture seule ; aucune hypothèse sur le contenu de la v1.0.

## 1. Périmètre implémenté dans l'outil

**Aucun système de campagne n'existe.** Pas de patron, trauma, cicatrices, expérience, promotions, compétences, exploration, quartermaster, Strongbox, Arsenal, seuil de bande ni points de victoire de campagne (aucune occurrence dans le code hors `compendium.js`). L'aide en jeu le dit explicitement : « Mercenaires, campagnes et variantes de factions non incluses » (`ui.js:1555`, texte en partie périmé : mercenaires et variantes existent désormais).

Ce qui existe et touche à la gloire :

| Élément | Où | Remarque |
|---|---|---|
| Lecture des lignes `AG` (objets payés en gloire) et rattachement aux armureries par faction | `factions.js:125-130` | 111 lignes `AG` dans `scrape/extra.txt` (1-96 objets à coût G, 116-129 Anchorite Shrine en ducats, 130 Crucifix papal). Mélange sans distinction les objets à coût ☼ des **armureries de liste** (Sniper Rifle, Machine Gun, Automatic Rifle, Troop Flag, Field Shrine, objets des variantes de la Court…) et les **Campaign Glory Items** des pages 65-66. |
| Coût en gloire d'une unité (suffixe `G`), mercenaires | `factions.js:92,103` ; lignes `MU` (19, dont mercenaires à 2G-5G) ; `extras.js:98` (Goetic Warlock 4 G) | `MU` = unités ajoutées à plusieurs factions (mercenaires surtout). Hors de ma partie (Mercenaries Compendium). |
| `GU` (42) = pouvoirs goétiques par faction ; `GM` (5) = nombre max de pouvoirs par profil (Praetor 2, Sorcerer 3, Hell Knight 1, Goetic Warlock 1, Sin Eater 1) | `factions.js:139-140` | Sert à Koraktor (+1 pouvoir) : `ui.js:261`, `roster.js:106`. |
| Objets de gloire sélectionnables librement dans la composition, affichés « n G » | `ui.js:226,229,257` | Aucun verrou « campagne / découverte d'exploration ». |
| Total de gloire de la bande + plafond « Limite de gloire » (0 = pas de contrôle) | `roster.js:74-80,129-130` ; `index.html:218` ; `ui.js:212,369,375` ; `engine.js:20` | Sauvegardé / synchronisé : `persistence.js:69,166`, `online.js:216`. Papal States : +11 G, -200 ducats, Crucifix offert (`roster.js:6-8`). |
| Objets en gloire exclus du coût en ducats et de certaines règles | `roster.js:26,58` ; `extras.js:53,94,322` ; `iron.js:22` ; `pilgrims.js:45,413` | |
| Valeur en points d'un mercenaire = gloire × 40 | `roster.js:156` | Convention maison pour le score, pas une règle. |
| Import d'un export Trench Companion avec objets hors armurerie (« exploration, butin ») | `roster.js:479,498` | |
| Glorious Deeds | `scenario.js:3,11` | Seulement comme points de victoire de scénario, sans effet de campagne. |

Effets d'objets de gloire réellement codés : Armour of the Fly (mouvement 8"/vol, -2, Negate Shrapnel), Ducal Winged Armour (10"/vol, -3), Beelzebub's Embrace, Blessings of Beelzebub (Hellfly Host seulement), Bestial Skin Cloak, Cruel Helmet, Cup of Filth, Piece of Silver, Restraining Muzzle, Smokescreen, Rocket-Propelled Grenade, Koraktor (+1 pouvoir), Trench Dog Ownership (5 variantes), profils d'armes (Kilij, Jawbone, Executioner's Axe, Locust Spitter, Masterworks Jezzail, Mobile Grand Cannon, Demonic Aura / Holy Grenade), armures (Cobar, Damascus). Le reste est affiché en texte seulement.

## 2. Écarts sur les éléments implémentés ou présents en données

Légende type : COÛT, RESTR (restriction/limite), PROFIL, RÈGLE, NOUVEAU, RENOMMÉ, IMPL (v1.1 identique aux données mais code incomplet/divergent). Impact : H = change la légalité ou le résultat d'une partie, M = effet réel mais rare, B = texte/cosmétique.

### 2.1 Tables de coût / restriction (p.65-66)

| v1.1 (page) | Outil | Type | Impact |
|---|---|---|---|
| Book of Battle Prayers : 4 ☼, Elite, limite 1 (p.65) | `extra.txt:28` : 7G | COÛT | H |
| Great Banner of New Antioch : 6 ☼, limite 1 (p.65) | `extra.txt:30` : 12G | COÛT | H |
| Smokescreen : 4 ☼, limite 1 (p.65) | `extra.txt:14` : 5G | COÛT | H |
| Mobile Sultanate Grand Cannon : 8 ☼, Brazen Bull, limite 1 (p.65) | `extra.txt:17` : 10G | COÛT | H |
| Armour of the Fly : 8 ☼, Elite, limite 1 (p.66) | `extra.txt:49` : 7G | COÛT | H |
| Ducal Winged Armour : 8 ☼, limite 1, réservée à un modèle ayant déjà Battlefield Title ou Knighthood (p.65 + note 1 p.66) | `extra.txt:29` : 8G, limite 1, aucune restriction | RESTR | H |
| Regimental Kaşık : 4 ☼, limite 1, « Janissaries & Veteran Yüzbaşı with Janissary only » (libellé du tableau à relire, p.65) | `extra.txt:83` : « Janissary only », nom « Regimental Kasik » | RESTR / RENOMMÉ | M |
| Masterwork Jezzail (p.65, p.72) | `extra.txt:11`, `weapons2.js:20`, `court3.txt:97` : « Masterwork**s** Jezzail » | RENOMMÉ | B (casse l'import par nom) |
| Cruel Helmet : stipulation « Headgear, Wretched only », limite 2, 2 ☼ (p.66) | `extra.txt:52,77` : « Wretched only » ; pas de notion « Headgear » | RESTR | M (cumul avec un autre couvre-chef) |
| Restraining Muzzle : 1 ☼, limite 3 ; note 2 : 3 achetées en ☼ **en plus** de 3 achetées en ducats (p.66) | `extra.txt:51,76` (1G, lim 3) + `comp2.txt:371` (10 ducats, lim 3) ; fusion par nom dans `factions.js:128-129` (si l'objet existe déjà en ducats, la version G n'est pas ajoutée) | RÈGLE | B (à vérifier : la version ☼ est probablement masquée) |
| **Trench Companion** : limite 1, 1-3 ☼, dans les 6 tables (p.65-66, fiche p.74) | 5 objets « Trench Dog … Ownership » : `extra.txt:39-43,73-75` (1G / 2G), `items2.js:255-256` | RENOMMÉ / RÈGLE | H (voir 2.3) |
| **Armoured Sanctum** : PILGRIM, limite 1, 7 ☼ (p.65, p.67-68) | absent | NOUVEAU | M |
| **Trenchant Galero** : PILGRIM, Elite, limite 1, 3 ☼ (p.65, p.75) | absent | NOUVEAU | M |
| **Writ of Absolution** : PILGRIM, Leader only, limite 1, 3 ☼ (p.65, p.75) | absent | NOUVEAU | M |
| **Altar of Torment** : THE COURT, Elite, limite 1, 6 ☼ (p.66, p.67) | absent | NOUVEAU | M |

Conformes (coût, limite, restriction, factions) : Battlefield Title 5 (NA, Heretic, Black Grail, Court), Knighthood 4 (NA, Sultanate, Heretic, BG, Court), Field Hospital 10 (NA, Sultanate), Resurrection Engine 11, Salvage Golem 4, Sniper Scope 2 / lim 2 (NA, Sultanate, Heretic), RPG 2 (lim 2 NA et Sultanate, lim 1 ailleurs), Donkey's Jawbone 4, Holy Grenade 2 / lim 3, Horn of Joshua 9, Damascus Armour 5, Kilij 2 / lim 2, Armour of Cobar 8, Demonic Aura Grenade 3, Executioner's Axe 6, The Mark of Cain 4, Beelzebub's Embrace 12, Blessings of Beelzebub 9, Cup of Filth 4, Locust Spitter 6, Bestial Skin Cloak 6, Koraktor 8, Lordship of This World 9, Piece of Silver 12.

### 2.2 Profils et règles (cartulaire p.67-75)

| v1.1 (page) | Outil | Type | Impact |
|---|---|---|---|
| Rocket-Propelled Grenade : portée 36", +1 INJURY DICE, Consumable, Ignore Armour, Reload ; projection D6" (p.73) | `items2.js:210` : portée **24"**, mots-clés `consumable` seul (ni Ignore Armour, ni +1 dé, ni Reload) alors que `extra.txt:8,10` donne déjà 36 / Ignore Armour / Reload ; projection codée `items2.js:229` | PROFIL (IMPL) | H |
| Masterwork Jezzail : 2 mains, 36", +1 DICE, Critical (pas de +1 dé de blessure au profil) (p.72) | `weapons2.js:20` : `dice:1, injD:1, critical` | PROFIL | H |
| Masterwork Jezzail — Enhanced Bullets (pas de risque de toucher un ami à 1" ; jet > 7 : blessure sur l'ennemi le plus proche à (jet-7)") | texte identique `court3.txt:97` ; non codé | IMPL | M |
| Holy Grenade : 8", Assault, Blast 2", **Fumble, Ignore Cover, Ignore Long Range**, Shrapnel ; +1 dé de blessure contre BLACK GRAIL / DEMONIC (p.70) | `weapons2.js:37` et `extra.txt:36` : Assault, Shrapnel seulement (les grenades standard de `data.js:27-29` ont ignoreCover/ignoreLong) ; Spirit of Vengeance non codé | PROFIL | H |
| Demonic Aura Grenade : Assault, Blast 3", **Fumble**, Ignore Armour, Ignore Cover, Scatter ; Deadly Light = double les BLOOD MARKERS + ignore les lignes de vue dans 3" (p.69) | `weapons2.js:36` : mot-clé `deadly` (3D6 de blessure, `engine.js:369,403`) à la place du doublement des marqueurs ; pas de Fumble | PROFIL / RÈGLE | H |
| Cruel Helmet : mots-clés HEAVY, NEGATE SHRAPNEL ; Gruesome Weight : déployé À terre ; cible d'une **Torture ACTION** au tour 1 avant activation → +1 **SIN MARKER** au tortionnaire (p.69) | `court3.txt:182` et `engine.js:620` : cible de **toute attaque** → +1 **BLOOD MARKER** sur le porteur ; `extra.txt:52` : Heavy seul, Negate Shrapnel non appliqué (`items2.js:21`) | RÈGLE / PROFIL | H |
| Koraktor : pouvoir pris dans la liste générique de la Court **ou de n'importe quelle variante** ; ignore les stipulations (non-Sorcerer, Limit) ; pas de 1 ☼ pour apprendre ; mot-clé INNATE (p.71) | `court3.txt:184` : ignore le Péché de dédicace / non-Sorcerer ; `ui.js:261`, `roster.js:106` : +1 pouvoir, à vérifier que la liste proposée s'ouvre aux variantes et que les limites sont levées | RÈGLE | M |
| Lordship of This World : la pièce de terrain déplacée doit finir entièrement sur le champ de bataille et pas sur vos modèles (plus de contrainte « à plus de 1" d'un autre décor ») (p.72) | `court3.txt:185` contient « more than 1'' from any other terrain pieces » ; non codé | RÈGLE | B |
| Mobile Sultanate Grand Cannon — Unstoppable Object : forced move D6" en ligne droite, **même À terre** ; pas de clause d'arrêt dans le texte (p.72) | `court3.txt:101` : « pushed », s'arrête sur modèle / infranchissable ; effet codé seulement pour la batterie du train (`engine.js:672`, `train.js:251`), pas pour `mgrandcannon` (`weapons2.js:21`) | RÈGLE / IMPL | M |
| Regimental Kaşık : « tant qu'un **modèle** ami avec le Kaşık est sur le champ de bataille » ; compte comme Musical Instrument pour Mehterân ; mot-clé LEADER (p.72) | `court3.txt:222` : « friendly **Janissary** with » ; non codé | RÈGLE | B |
| Horn of Joshua : Injury Roll pour chaque modèle **en contact** avec le décor ; ceux qui étaient dessus chutent (p.70) | `court3.txt:177` : « on or in contact » ; non codé (et l'outil n'a pas de hauteurs) | RÈGLE | B |
| Sniper Scope : l'arme « Rifle » choisie gagne Ignore Long Range ; la lunette est ensuite **retirée de l'Arsenal** (p.73) | `court3.txt:95` : « cannot be reallocated » ; aucun effet codé (Ignore Long Range non appliqué) | RÈGLE / IMPL | M |
| Damascus Armour : -2, Impervious ; +1 Battle Scar avant Unfit for Duty (p.69) | `weapons2.js:75` -2 ; mot-clé Impervious présent en données (`extra.txt:12`) mais aucune occurrence « impervious » dans le code | IMPL | M (relève du mot-clé, partie règles de base) |
| Ducal Winged Armour — Standfast : À terre traité comme Touche légère (p.70) | `extras.js:131` ne code que le vol ; `steadfast` n'est posé que pour le Tank Palanquin (`extras.js:135,159`) | IMPL | H |
| Armour of Cobar : Lead to Death (1 Blessing par ami hors de combat), Weight of Sins (-1 dé au Dash, pas de bouclier) (p.67) | `weapons2.js:71` : seulement -3 | IMPL | M |
| Armour of the Fly — Sucked Dry (attaque gratuite +1 dé → 1 Blood Marker) (p.67) | non codé | IMPL | M |
| Locust Spitter — Devouring Swarm (rebonds sur 18" - portée) (p.71) | profil conforme `weapons2.js:18` ; rebond non codé | IMPL | M |
| Great Banner — Rally to the Flag (choisir réussite ou fuite au test de moral) (p.70) | `items2.js:23` pose `greatBanner` mais le drapeau n'est lu nulle part ; l'objet est pourtant classé « déjà géré » (`items2.js:7`), donc sans action manuelle | IMPL (bogue) | H |
| Blessings of Beelzebub : 4 souches Favoured (Bolgias Gut, Hellfly Host, Leech Grip, Tapeworm Throng) (p.68) | `items2.js:243-251` : seul Hellfly Host a un effet | IMPL | M |
| Book of Battle Prayers (Speak a Blessing, pas de Dash), The Mark of Cain (Retribution), Knighthood, Battlefield Title, Field Hospital, Resurrection Engine, Salvage Golem | textes équivalents dans `court3.txt:174,169,99,173,100,179,170` ; non codés (les 5 derniers sont purement « campagne ») | — | — |
| Kilij, Donkey's Jawbone, Executioner's Axe, Beelzebub's Embrace, Bestial Skin Cloak, Cup of Filth, Piece of Silver, Smokescreen, Restraining Muzzle | conformes (`weapons2.js:49,50,55`, `items2.js:215`, `court.js:358-373`, `items2.js:113-135`, `engine.js:310-313,479,518`) | — | — |

### 2.3 Trench Companion (p.74) contre « Trench Dog Ownership »

| v1.1 | Outil | Type |
|---|---|---|
| Un seul objet, 1 ☼ ; +1 ☼ pour former un Fireteam maître + compagnon (Loyal Beast) ; +1 ☼ pour un entraînement spécial | 5 objets distincts à 1G / 2G (`extra.txt:39-43`), pas d'option Fireteam | RÈGLE |
| Profil : 8"/Infantry, pas de tir, mêlée +0, armure 0, socle 25 mm, aucun Battlekit, UNPROMOTABLE | profils repris de la Red Brigade (`items2.js:257-270`) : Trench Dog conforme | — |
| Agile : +1 dé pour Climb, Jump, **Diving Charge**, Dash | Four Paws : Climb, Jump, Dash (`actions.txt:7`) | RÈGLE (B) |
| Compte pour l'Initiative, le **Field Strength** et les jets de survie, pas pour le moral | hors moral (`items2.js:269`) | — |
| Guardian (pas BLACK GRAIL / COURT) : pas d'Infiltrator à 12" | Guard Dog proposé à NA / Heretic / Pilgrim / Sultanate (conforme) ; règle anti-infiltration non trouvée dans le code | IMPL |
| Hellbeast (bandes Fallen) : Negate Fire ; attaques +1 DICE et GAS (Black Grail, Knights of Avarice) ou FIRE (autres) | « Hellhound » = profil Attack Dog (+1D mêlée) + Negate Fire (`items2.js:256,265`) ; ni GAS ni FIRE sur les attaques | IMPL / RENOMMÉ |
| Martyrdom Companion (PILGRIM) : porte un Martyrdom Device | « Martyrdom Dog » = Trench Dog simple, sans engin (`items2.js:255`) | IMPL |
| Mercy Companion (NA) : Medi-kit + traîne un ami À terre à demi-mouvement | profil Mercy Dog de la Red Brigade (à vérifier pour le « drag ») | à vérifier |

### 2.4 Règle générale

| v1.1 | Outil | Type | Impact |
|---|---|---|---|
| Les Campaign Glory Items ne s'obtiennent **qu'en campagne**, après une découverte d'exploration qui les donne ou les débloque (plafond 5 / 8 / 12 ☼ selon le lieu) (p.64-65) | sélectionnables dans toute composition, limités seulement par « Limite de gloire » (`roster.js:129`) | RÈGLE | M (choix de conception : conserver comme mode « bande expérimentée », mais le signaler) |
| Objets d'exploration : Saintly Relic (Elite ; Tough, perd Infiltrator, l'ennemi ignore le couvert), Skull Relic (Held ; Infiltrator), Screaming Skull (Held ; +2 dés au moral, +1 ☼ par partie), Lock of Samson's Hair (Strong, +1 dé de blessure en mêlée), Angelic Instrument (Fanfare 8") (p.61-63) | `extra.txt:58-65` : lignes `AG` à 0G **sans faction** (donc jamais rattachées) : Saint's Reliquary, Patron's Reliquary, Skull Relic, Screaming Skull, Lock of Samson's Hair, Communicant Vat, Failed Savior ; aucun texte `EQ` ni effet codé, sauf Angelic Instrument (`actions.js:87`) | RENOMMÉ (Saint's Reliquary → Saintly Relic) / IMPL | B |
| « Patron's Reliquary », « Communicant Vat », « Failed Savior » | introuvables dans le PDF v1.1 complet (0 occurrence) | à confirmer (contenu web hors livre ?) | B |

## 3. Contenu v1.1 non couvert par l'outil

| Bloc (pages) | Contenu résumé | Effort estimé |
|---|---|---|
| **Patrons** (45-50) | 10 patrons, choisis à la création, filtrés par mot-clé de faction : Antipope of Avignon (BG), Bank of Mammon (Heretic), Diabolic Circle (Court), Infernal Noble (Heretic + Court), Learned Saint (NA + Pilgrim), Order of the Fly (BG), Saint of the Salt (Pilgrim), Sublime Gate (Sultanate), Temporal Lord (NA), Warrior Saint (NA + Pilgrim + Sultanate). Chacun offre 6 compétences (≈60 au total) : bonus de combat, nouvelles ACTIONS, effets d'avant-partie, effets économiques (réductions, ☼ ou ducats en fin de partie). | Données seules : 1 j. Effets en jeu : 5-8 j (une quinzaine d'ACTIONS nouvelles). |
| **Structure de campagne** (50-52) | 11 parties + finale « The Great War » ; points de victoire de campagne 15 / 7 / 10 ; regroupement (partie manquée), retardataires (4 XP par partie du meneur), dissolution ; tables de scénario par phase (parties 1-3, 4-8, 9-11, d6 ; 6 = le joueur en retard choisit). Scénarios cités : Claim No Man's Land, Hunt for Heroes, The High Ground, Relic Hunt, Supply Raid, Armoured Train, Trench Warfare, Dragon Hunt, From Below, Fields of Glory, Don't Breathe, The Great War. | 1-2 j (suivi + tirage) ; dépend des scénarios disponibles (l'outil a Supply Raid, Armoured Train, Don't Breathe, tranchées). |
| **Seuil de bande / Field Strength** (51-52) | Table sur 12 parties : seuil 700 → 1800 ducats (+100 par partie), effectif 10 → 20 puis 22 ; la Force alignée doit respecter les deux ; les modèles-objets (compagnon, sanctuaire) ne comptent pas dans l'effectif. | 0,5 j (réutilise `DUCAT_LIMIT` + un plafond d'effectif). Gain rapide. |
| **Points de gloire et Glorious Deeds** (52) | ☼ dépensés au Quartermaster (Battlekit / modèles à coût ☼, Glory Items, mercenaires), thésaurisables ; chaque Glorious Deed = 1 ☼ + 1 dé de promotion + 1 XP pour un Elite. | 0,5 j une fois le roster persistant en place. |
| **Trauma** (53-54) | Troupes : d6, 1-2 = retiré. Elites : D66 sur 22 résultats (mort, capturé avec rançon, 14 blessures permanentes à effet de jeu, convalescence, vol d'équipement, 41-63 rétablissement, 3 résultats positifs) ; Battle Scar à chaque mise hors de combat, Unfit for Duty à la 3e ; blessure en double = relance. | Table + suivi : 1-2 j. Effets en partie des blessures (jets risqués, -1 dé, déploiement contraint, Possessed…) : 3-4 j. |
| **Promotions et expérience** (55) | Réserve de dés de promotion (1 + 1 par Glorious Deed), répartition équitable, 6 = promu Elite, 6e dé raté = 6 automatique, maximum 6 Elites ; XP : 1 par partie + 1 si Glorious Deed ; jets d'avancement aux cases 2, 4, 7, 10, 13, 17 ; on choisit 2 tables, 2D6 sur chacune, on garde 1 compétence. | 1-2 j (interface de roster). |
| **Tables de compétences** (56-57) | 4 tables 2D6 (Melee & Strength, Ranged, Stealth & Speed, Wildcard), 2 et 12 = compétence de patron ; ≈36 compétences génériques, surtout des modificateurs de dés, de mots-clés ou « une fois par partie ». | Données : 0,5 j. Effets : 4-6 j (beaucoup se branchent sur les modificateurs existants). |
| **Renforts** (58) | Optionnel : vide l'Arsenal et le Strongbox, recrute jusqu'au seuil de la prochaine partie, supprime l'exploration. | 0,5 j. |
| **Exploration** (58-63) | 3 à 6 dés selon le nombre de parties, 1 relance (+1 si victoire), 7 Exploration Skills modificatrices ; 3 tables de lieux (Common ≈12 entrées, Rare ≈12, Legendary ≈12) avec choix multiples : objets gratuits, ☼, ducats, déblocage d'achat de Glory Items (≤5, ≤8, ≤12 ☼), recrues, effets permanents ; butin = jet × 10 ducats ; un lieu ne se découvre qu'une fois. | 3-4 j (beaucoup de cas particuliers, dont objets uniques à coder). |
| **Quartermaster / Roster** (63-64) | Retraite (2 cicatrices), recrutement, achat en ducats ou ☼, revente à moitié prix arrondi au supérieur, Arsenal, réallocation (sauf objets inamovibles ou achetés à prix réduit), création / dissolution de Fireteams. | 2-3 j : suppose un roster persistant (Strongbox, ☼, Arsenal, journal), aujourd'hui absent — c'est le prérequis de tout le reste. |

Ordre conseillé si l'on ajoute la campagne : (a) roster persistant + seuil / effectif + ☼ ; (b) trauma + XP / promotions en simple suivi ; (c) exploration et quartermaster ; (d) effets en jeu des compétences, blessures et patrons. Total réaliste : 3-4 semaines ; version « carnet de campagne » sans effets automatisés : environ 1 semaine.

## 4. Points incertains

- Restriction exacte de Regimental Kaşık : le tableau p.65 est mal extrait (« Janissaries & Veteran Yüzbaşı with Janissary only ») ; à relire sur le PDF.
- Trench Companion : « 1-3 ☼ » interprété comme 1 de base + 1 (Fireteam) + 1 (entraînement) ; cohérent avec la fiche p.74 mais non dit en toutes lettres dans le tableau.
- Mots-clés FUMBLE, INNATE, IMPERVIOUS, UNPROMOTABLE, BLESSED (n), « Headgear », « Faithful / Fallen Warbands » : définis hors des pages 45-75 ; non vérifiés ici (aucune occurrence de `fumble` ni `impervious` dans le code).
- Restraining Muzzle en ☼ : à tester dans l'interface (la fusion par nom de `factions.js:128-129` semble écarter la version gloire quand la version ducats existe).
- Koraktor : comportement réel de la liste de pouvoirs dans `ui.js:261` face aux nouvelles libertés v1.1 non testé.
- Les objets à coût ☼ des armureries de liste (Sniper Rifle, Machine Gun, SMG, Automatic Rifle, Anti-Materiel Rifle, Hellblade, Blasphemous Staff, Tormentor Chain, Troop Flag, Field Shrine, Holy Relic, Holy Icon Shield, Martyrdom Pills, Bells of Warding, Takwin Anqa Bird, Grail Devotee, Tabot, Red Banner, Cthonic Vessel, Iron Maiden Flail, objets des variantes de la Court, Foetid Palaquin, Crucifix papal) ne figurent pas dans les pages 45-75 : à comparer par l'audit des listes de bande, pas ici.
- Mercenaires payés en ☼ (lignes `MU`) : renvoyés par la v1.1 au « Mercenaries Compendium », hors périmètre.
- Mercy Dog / Guard Dog : je n'ai lu que le début des capacités dans `scrape/comp2.txt:1701-1702` ; l'implémentation du « drag » et de l'anti-infiltration n'a pas été retrouvée par recherche de nom, sans lecture exhaustive du moteur.
