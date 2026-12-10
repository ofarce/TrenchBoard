# Audit scénarios — Trench Crusade v1.1 (p. 76-98) vs Trenchboard

Source règles : `/tmp/claude-1000/s/737551965241/scratchpad/rb/scenarios_p76-98.txt` (lu en entier) + version « mise en page » pour les cartes.
Code lu : `scenario.js`, `train.js`, `supply.js`, `breathe.js`, `looters.js`, `trenchlines.js` (intégralement) ; extraits de `ui.js`, `actions.js`, `engine.js`, `unitpanel.js`, `online.js`, `ai-tactics.js`, `docs/*.md`.
Les chemins sont relatifs à `/home/drums/code/Trenchboard/`. Aucune hypothèse sur ce que disait la v1.0.

## 1. Tableau de correspondance

| # | Scénario officiel v1.1 | Page | Dans l'outil | id / fichier | État |
|---|---|---|---|---|---|
| I | Claim No Man's Land | 79 | Oui | `claim` — scenario.js:12, 28-60, 303-311, 341-369 | Jouable, écarts (hauts faits, contrôle, infiltrateurs) |
| II | Hunt for Heroes | 80 | Non | — | Absent |
| III | Relic Hunt | 81 | Non | — | Absent |
| IV | Trench Warfare | 82-83 | Code présent, **désactivé** | `trench` — scenario.js:13, 17 (`SCN_LIST` sans `trench`), 333-336, 420-476 | Non sélectionnable ; écarts importants |
| V | Armoured Train | 84-85 | Oui | `train` — train.js, train3d.js | Jouable, écarts (hauts faits, actions du porteur, sortie) |
| VI | Dragon Hunt | 86-88 | Non | — | Absent |
| VII | Supply Raid | 89-90 | Oui | `supply` — supply.js | Jouable, écarts (3 hauts faits, bords) |
| VIII | From Below | 91-92 | Non | — | Absent |
| IX | Fields of Glory | 93 | Non | — | Absent (l'archétype Trench Lines existe : trenchlines.js) |
| X | Don't Breathe | 94-95 | Oui | `breathe` — breathe.js, docs/DONT-BREATHE.md | Jouable, écarts (zones, mot-clé GAS, largeur tranchées) |
| XI | The High Ground | 96-97 | Non | — | Absent |
| XII | Great War | 98 | Non | — | Absent (le plus proche : `skirmish`) |

Scénarios de l'outil **sans équivalent dans les 12 scénarios v1.1** :
- `looters` « The Looters » (looters.js, scenario.js:8) : multijoueur 3-8 bandes, initiative par cartes, « All Out War » — pas dans le livre v1.1 (p. 76 liste 12 scénarios, aucun multijoueur).
- `skirmish` « Escarmouche libre » (scenario.js:14) : 6 tours, moral actif, vainqueur aux ducats ennemis hors de combat (scenario.js:399, actions.js:450). Maison ; proche de XII Great War mais différent (voir §4).

Nommage : online.js:131 et 388, LISEZMOI.txt appellent le scénario `claim` « Claim the Battlefield » ; nom v1.1 = « Claim No Man's Land » (scenario.js:12 est correct).
Textes UI : plusieurs descriptions disent « Scénario du compendium » (scenario.js:10-13) ; scenario.js:10 se termine par une phrase orpheline (« Anciennement non gérées pour l'instant. »).

Scénarios en ligne (WebRTC) : seuls `claim` et `skirmish` (online.js:131, 213, 388).

## 2. Règles générales du format de scénario (p. 76-78)

### Écarts

| Règle v1.1 (paraphrase, page) | Outil (fichier:ligne) | Impact |
|---|---|---|
| Chaque Haut Fait ne peut être accompli **qu'une fois par partie**, par le premier joueur qui remplit la condition (p. 78). | Clés par camp : `claim:${side}:${key}` scenario.js:350-357 ; idem train.js:19-26, supply.js:111-120, breathe.js:11-14, scenario.js:374-375, looters.js:133. Seul « Hold Your Ground » est exclusif. Texte UI « une fois… » ui.js:76. | **Fort** : les deux camps peuvent marquer le même haut fait ; jusqu'à 2× plus de VP de hauts faits que prévu. Touche tous les scénarios. |
| « Infiltrators must deploy normally » = les INFILTRATOR peuvent se déployer dans leur zone **ou jusqu'à 6″ en dehors** (p. 77). | Claim et Train : le mot-clé est supprimé et Flanking annulé (ui.js:390, 399) → déploiement strictement dans la zone. UI : « Infiltrateurs : interdits » ui.js:630-631, scenario.js:11-12. | Moyen : avantage de 6″ manquant ; la suppression du mot-clé peut aussi désactiver d'autres règles qui s'y réfèrent. |
| Modèles qui se déploient « après » : après tous les autres modèles des deux camps ; l'ordre d'alternance continue (exemple p. 77 : le camp qui n'a pas posé le dernier modèle commence les infiltrateurs). | Chaque phase (normaux / Flanking / Infiltrators) repart de `G.attacker` (actions.js:604-611). | Faible : ordre du premier infiltrateur parfois inversé. |
| Déploiement standard : jet d'opposition, le vainqueur choisit sa zone ; le joueur avec le plus de modèles pose en premier, jet d'opposition si égalité (p. 77). | Zone : option UI « Aléatoire / gauche / droite » (ui.js:391-392, 629) sauf Don't Breathe (jet, ui.js:581). Premier à poser = `G.attacker` = plus gros effectif, hasard si égalité (scenario.js:18-25, actions.js:608). | Faible (choix de zone par option au lieu d'un jet). |
| Les VP de hauts faits sont comptés en fin de partie dans tous les scénarios qui en ont (p. 79, 85, 90…). | Claim : +1 VP immédiat (scenario.js:359) ; Train/Supply : recalcul projeté. Trench/Breathe/Looters : fin de partie. | Nul sur le résultat final ; affichage seulement. |
| Format conseillé partie isolée : 700 ducats / Field Strength 10, ou 800 ducats / FS 12 / 6 gloire (p. 76). | Limite ducats 700 et gloire 0 par défaut (index.html:217-218) ; pas de notion de Field Strength trouvée dans les fichiers lus. | Faible (à recouper avec l'audit « bande »). |
| Choix de l'archétype de terrain propre à chaque scénario, souvent par jet d'opposition (p. 86, 89, 91, 96, 98). | Dispositions proposées librement par scénario (trenchlines.js:93-99). | Voir chaque scénario. |

### Non applicable / non géré
- « Victory or Death » (tous scénarios) : campagne uniquement, 0 VP → l'outil n'a pas de campagne ; rien à faire en partie isolée.
- Récompenses de hauts faits en campagne (XP, dé de promotion, gloire, p. 78) : pas de campagne.
- Informations secrètes écrites (p. 77) : déjà géré pour les leurres de mines (scenario.js:421, 430-438) ; à réutiliser pour Marks/Assets et Top Priority.
- « On Scenarios & Immersion » (p. 78) : accord optionnel entre joueurs, rien à coder.

## 3. Scénarios présents dans l'outil

### I. Claim No Man's Land (p. 79) — `claim`

Écarts :

| Règle v1.1 | Outil | Impact |
|---|---|---|
| Hauts faits : Bloodletting, Hold Your Ground, Lord of War, Resist and Bite, Suicidal Bravery (+ Victory or Death campagne). | `CLAIM_DEEDS` contient en plus **Sniper** et **Cast Them Down** (scenario.js:342, 344 ; détection scenario.js:385 ; déclaration manuelle ui.js:82-87). | Moyen : 2 hauts faits à retirer (2 VP possibles par camp). |
| Bloodletting : 6e marqueur de **sang ou d'infection** posé par une attaque amie. | Seul le sang déclenche : la branche infection de `giveBlood` sort avant `claimOnBlood` (engine.js:339-341 ; scenario.js:364-366 ; description scenario.js:345). | Faible à moyen (factions à infection). |
| Contrôle : plus de modèles amis **sur (ou dans)** la pièce de terrain que d'ennemis. | `claimControl` : un camp seul sur la ruine contrôle ; sinon comparaison des modèles « sur ou à 1″ » (scenario.js:302-311). Un camp peut donc contrôler sans aucun modèle sur la ruine, et l'égalité « sur » est tranchée par les modèles à 1″. | Moyen : change des scores à 2 VP/tour ; l'IA s'appuie dessus (ai-tactics.js:230). |
| Infiltrateurs : déploiement normal = zone + 6″ (règle générale p. 77). | Mot-clé supprimé, zone stricte (ui.js:399). | Moyen. |
| Archétype : No Man's Land uniquement. | Dispositions `claimrandom`, `decimated`, `trenchlines` proposées (trenchlines.js:96). | Faible (options en plus ; à étiqueter « variante »). |
| Chaque haut fait une seule fois, premier arrivé. | Par camp (voir §2). | Fort. |

Conforme : table 36″ avec 24″ entre deux zones de 6″ (actions.js:545, ui.js:383) ; 5 objectifs, les 5 premières pièces sont des ruines posées sur les objectifs et toute la ruine est l'objectif (scenario.js:29-36, 63-77) ; 4 tours (ui.js:393) ; 2 VP par objectif contrôlé en fin de tour (scenario.js:405-407) ; victoire immédiate si plus d'ennemi ou fuite (actions.js:494-495) ; Hold Your Ground exclusif au premier test réussi (scenario.js:346, actions.js:428) ; Lord of War par tour et par modèle (scenario.js:386-390) ; Suicidal Bravery (scenario.js:367-369) ; Resist and Bite (scenario.js:391).

### IV. Trench Warfare (p. 82-83) — `trench` (désactivé, scenario.js:17 ; docs/TRENCH-LINES.md le confirme)

Écarts :

| Règle v1.1 | Outil | Impact |
|---|---|---|
| Durée : jet de l'attaquant fin du **tour 5** (1-2 = fin), sinon fin au **tour 6**. | Jet fin du tour 4, maximum 5 tours (actions.js:503, ui.js:393 ; textes scenario.js:3, 13). | Fort. |
| 12 mines, dont **6 actives et 6 leurres**. | 4 leurres, 8 actives (scenario.js:430-437). | Fort. |
| Attaquant = bande la plus nombreuse ; jet d'opposition seulement à égalité. | Toujours un jet d'opposition quand l'option est « auto », le vainqueur choisit (ui.js:575-579, libellé ui.js:623). | Moyen. |
| Le défenseur **choisit** : moitié des ducats **ou** moitié du nombre de modèles. | Seule la moitié du budget est imposée (ui.js:580, 616, 624 ; scenario.js:26). | Moyen. |
| Tranchées : 3 sections d'au moins 8″ de long et **4″ de large**, aux emplacements de la carte (dans la zone du défenseur). | 3 sections de 9 / 9,5 / 8,5″ × **1,8″** à 8,5″ du bord défenseur (scenario.js:333-336). | Moyen (surface occupable bien moindre). |
| Carte : zone du défenseur de 12″ de profondeur (cote « 12″ » sous la zone), aucun terrain dans les zones. | Zones de 6″ en haut/bas (actions.js:545) ; les tranchées sont donc hors de la zone du défenseur. | Moyen ; voir Incertain pour les cotes exactes. |
| Leurre révélé : le marqueur peut être retiré. | Marqué `revealed`, non retiré (scenario.js:443-444). | Nul en pratique. |
| Hauts faits : une seule fois, premier arrivé. | Par camp (scenario.js:374-375). | Fort. |

Conforme : liste des 5 hauts faits (scenario.js:470-476) et leur détection (scenario.js:395-397, 448) ; VP tranchées défenseur 1/2, attaquant 2/3, longueur ≥ 6″ (scenario.js:4, 410-417) ; hauts faits comptés en fin de partie (scenario.js:452-456) ; déclenchement à 3″, arrêt si à terre/HdC, exception FLYING (scenario.js:439-451) ; infiltrateurs autorisés, attaquants à 12″ max de leur zone (actions.js:561, 569) ; pas de terrain dans les zones (scenario.js:291).

### V. Armoured Train (p. 84-85) — `train`

Écarts :

| Règle v1.1 | Outil | Impact |
|---|---|---|
| Hauts faits : King of the Hill, Meat-Grinder, No Stone Left Unturned, Over the Enemy Line, Supply Run (+ Victory or Death). | `TRAIN_DEEDS` contient en plus **Hold Your Ground** (train.js:17). | Moyen : à retirer. |
| Meat-Grinder : **un** ennemi mis hors de combat avec la batterie. | Exige **3** éliminations par le même modèle (train.js:16, 154-157). | Moyen. |
| No Stone Left Unturned : **un même modèle** déverrouille deux wagons différents. | Compté par camp (`T.unlocked[u.side]`, train.js:100). | Moyen. |
| King of the Hill : un modèle termine **3 activations consécutives** sur remblai/pont à 3″ d'un wagon. | Évalué en fin de tour (train.js:158-161 ; description « 3 tours » train.js:14). | Faible. |
| Porteur de caisse : seules actions possibles Move ou Retreat (plus Drop/Escape). Détruire / piller exigent d'être à 1″ d'un marqueur de caisse ou d'une porte ouverte, pas de porter. | Le porteur peut détruire ou piller la caisse portée (train.js:86, 110-111) et se voit proposer ce choix gratuitement en fin d'activation (train.js:144-151). | Moyen : conversion en VP trop facile. |
| Drop Crate : c'est une ACTION qui **met fin à l'activation** ; la caisse peut être donnée à un ami à 1″ ; pas au contact d'un ennemi. | Lâcher / passer ne terminent pas l'activation (train.js:106, 108-109, 126-135) et sont aussi proposés gratuitement en fin d'activation (train.js:148-149). | Moyen. |
| Escape : le modèle doit toucher un bord du plateau **situé dans une zone de déploiement** ; c'est une action volontaire. | N'importe quel bord (`touchesEdge`, train.js:75, 83, 137) ; sortie **automatique** en fin d'activation (train.js:146). | Moyen : sorties possibles par les bords haut/bas hors zones. |
| Le modèle sorti compte toujours dans la bande pour les tests de moral. | Les modèles `escaped` sont exclus du total (actions.js:414). | Faible à moyen (seuil de moral atteint plus tôt). |
| Remblais 12″ × **20″**, côtés d'environ 5″ de haut en **terrain dégagé (Open)**. | Remblais 12″ × 19″, pont 10″ (train.js:3, 43-47) ; talus de 6″ en **terrain difficile** hors emprise (train.js:8, 45). | Moyen (vitesse d'accès au train). |
| Batterie : « +2 INJURY MODIFIER », DEPLOYABLE, HEAVY, IGNORE ARMOUR, portée 48″. | `injD:2` (dés de blessure) au lieu d'un modificateur ; le moteur distingue `injD` et `injM` (train.js:235 ; engine.js:366, 404). Pas de DEPLOYABLE. | Moyen : voir Incertain sur le sens exact du mot-clé. |
| Batterie : utilisable par tout modèle à 1″ qui n'a pas bougé pendant son activation (aucune limite par tour dans le texte du scénario). | Un seul tir par tour, et interdit si le tireur ou le canon est au contact d'un ennemi (train.js:237-243, tip train.js:90). | Faible à moyen. |
| Infiltrateurs : déploiement normal = zone + 6″. | Mot-clé supprimé (ui.js:390, 399). | Moyen. |
| Hauts faits : une seule fois, premier arrivé. | Par camp. | Fort. |

Conforme : plateau 48″ × 48″ (ui.js:383) ; 3 wagons 4″ × 8″ avec une porte au centre de chaque côté (train.js:7, 48) ; batterie sur le wagon central, portée/vue mesurées depuis la batterie (train.js:78, 244-250) ; Unstoppable Object D6″ (train.js:252-255) ; D3 caisses à la première porte ouverte (train.js:99) ; Unlock = jet de réussite à 1″ (train.js:95-101) ; porter sans jet, détruire/piller sur jet, pillage = 1 BLESSING (train.js:113-124) ; caisse lâchée si le porteur est ciblé en mêlée, à terre ou HdC (engine.js:451, 639) ; 5 tours (ui.js:393) ; VP 1/2/3 + 1 par haut fait (train.js:31-35) ; Over the Enemy Line et Supply Run (train.js:137-140) ; victoire immédiate (actions.js:494-495).

### VII. Supply Raid (p. 89-90) — `supply`

Écarts :

| Règle v1.1 | Outil | Impact |
|---|---|---|
| Daring Raid (attaquant) : un modèle **à 1″ d'un ennemi** détruit un marqueur. | Toute destruction par l'attaquant (supply.js:78, 105). | Moyen (haut fait quasi gratuit). |
| Rampage (attaquant) : **un même modèle** détruit 2 marqueurs différents. | Compté par camp (`c.by = u.side`, supply.js:77-78, 106). | Moyen. |
| Save the Supplies (défenseur) : **3** marqueurs ou plus intacts en fin de partie. | Seuil **4** (actions.js:446 ; supply.js:109). | Moyen. |
| Marqueurs à plus de 6″ de **tout** bord du plateau. | Contrôle seulement haut/bas (6″) et 1″ pour gauche/droite (supply.js:10 ; texte supply.js:40). | Faible à moyen : un marqueur peut être collé au bord arrière du défenseur. |
| Archétype : No Man's Land ou Decimated Ruins (jet d'opposition). | `nml`, `decimated` **et** `trenchlines` au choix (trenchlines.js:97, ui.js:640). | Faible. |
| Victoire immédiate s'il n'y a plus de modèle ennemi sur le plateau **après le déploiement des renforts**. | Un camp qui a encore des réserves n'est jamais « anéanti » (actions.js:371, supply.js:184). | Faible : cas où un camp n'a plus personne sur table après l'arrivée des renforts mais garde des réserves. |
| Renforts : au contact d'un bord du plateau, entièrement dans la zone. | Uniquement le bord arrière gauche/droit (supply.js:144, 151-152). | Faible. |
| Le joueur choisit quels modèles il déploie (max 6 / 6+D3). | Les modèles au-delà de la limite, dans l'ordre du roster, partent en réserve (supply.js:139-142). | Faible (pas de choix pour l'humain). |
| Hauts faits : une seule fois, premier arrivé. | Par camp (peu d'effet ici : hauts faits réservés à un rôle, sauf Hold Your Ground déjà exclusif). | Faible. |

Conforme : attaquant = plus gros effectif, jet à égalité (scenario.js:18-25, ui.js:575-579) ; 6 marqueurs posés en alternance, défenseur d'abord (supply.js:41-42) ; > 6″ des autres marqueurs, > 1″ de l'infranchissable, un seul dans la zone du défenseur, aucun à 12″ de la zone attaquante (supply.js:11-16) ; destruction par tir HEAVY ou mêlée quelconque sur jet réussi (supply.js:65-79) ; déploiement 6 / 6+D3 (supply.js:136-138) ; renforts D3 à chaque début de tour, alternés, vainqueur du jet d'abord, > 8″ des ennemis, report au camp restant (supply.js:166-183, actions.js:480) ; infiltrateurs autorisés ; 4 tours (ui.js:393) ; VP attaquant 1/caisse détruite, défenseur 2/caisse intacte, 1/ennemi HdC, 1/haut fait (supply.js:128-133) ; Stop Them! y compris « partiellement dans la zone » (supply.js:125, scenario.js:382) ; Hold Your Ground.

### X. Don't Breathe (p. 94-95) — `breathe`

Écarts :

| Règle v1.1 | Outil | Impact |
|---|---|---|
| Carte : attaquant **10″**, zone de mines **20″**, défenseur **18″** (cotes 10/20/18 = 48″). | Deux zones de 12″ (actions.js:545) ; bande de mines de 12″ située entre 12″ et 24″ du bord défenseur (breathe.js:28). La doc et l'UI signalent une « disposition de repli » (docs/DONT-BREATHE.md, ui.js:548, breathe.js:30). | Fort : géométrie complète à refaire (zones, bande de mines, position tranchées/bunkers). |
| Choking Mines : explosion comme MINED mais la blessure a le mot-clé **GAS au lieu de SHRAPNEL**. | Blessure avec `kw:['shrapnel']` (breathe.js:91 ; docs/DONT-BREATHE.md « avec Éclats »). | Moyen : masque à gaz vs casque (data.js:60-63), sang lié au mot-clé (engine.js:431-432). |
| Tranchées : 6 sections d'au moins 8″ de long et **4″ de large**. | 6 sections de 8″ × **1,8″** (breathe.js:33). | Moyen. |
| VP défenseur : tranchée d'au moins **6″** occupée (1, ou 2 sans attaquant). | Seuil **8″** pour le défenseur, 6″ pour l'attaquant (breathe.js:171-172 ; unitpanel.js:165). | Nul avec les sections actuelles (toutes de 8″) ; à aligner. |
| Plusieurs mines déclenchées par un même mouvement : le **défenseur choisit l'ordre**. | Ordre du tableau (breathe.js:86). | Faible. |
| Detonate Demo Charge est une ACTION du modèle (il peut attendre un ou plusieurs tours). | Déclenchement possible **hors de l'activation** du porteur via des boutons (breathe.js:218-241). | Faible à moyen ; voir Incertain. |
| Hauts faits : une seule fois, premier arrivé. | Par camp (breathe.js:11-14). | Fort. |

Conforme : 48″ × 48″, No Man's Land (ui.js:383, 416) ; attaquant = plus gros effectif, jet à égalité (scenario.js:22-24, ui.js:575) ; 6 tranchées, 4 bunkers sur bâtiments intacts (breathe.js:33-34) ; 12 mines à gaz, ≥ 8 dans la zone de mines, ≤ 4 dans la zone du défenseur, 4 leurres secrets (breathe.js:60-66, scenario.js:430-437) ; déclenchement à 3″, FLYING, remplacement par un nuage (breathe.js:84-96) ; nuage : +1 sang à 6″ à la pose et à l'activation (breathe.js:78-82, 97-101) ; détonation par arme BLAST/FIRE ou gabarit BLAST (breathe.js:127-143) ; explosion à 3″, +2 dés de blessure, FIRE, recul D3″ arrêté par modèles/obstacles (breathe.js:102-126) ; déploiement 6 / 6+D3 et renforts (supply.js:136-183, actions.js:480, 595) ; infiltrateurs attaquants pas à 8″ d'un bunker (actions.js:563) ; charges pour les ELITE attaquantes (ui.js:402), pose au contact sans jet, explosion IGNORE ARMOUR à 3″, porteur HdC = plus de détonation (breathe.js:147-165) ; jet de fin au tour 5 puis tour 6 (actions.js:503, ui.js:393) ; VP attaquant 2/3 par tranchée, 2 par bunker détruit dans le tour, 4 par bunker contrôlé à 1″ et 1 par haut fait en fin de partie (breathe.js:167-186) ; 5 hauts faits identiques (breathe.js:4-10) ; victoire immédiate sans clause de renforts (actions.js:371).

## 4. Scénarios absents : effort et mécaniques nouvelles

| Scénario | Effort | Réutilisable | Mécaniques nouvelles |
|---|---|---|---|
| **XII Great War** (p. 98) | **Petit** | `skirmish` (scenario.js:14, 399) | 5 tours au lieu de 6 ; « To the Death » (aucun test de moral ni fuite) ; VP = coût du modèle HdC ÷ 10 (ducats) + × 3 (gloire), arrondi au supérieur, équipement inclus ; pas de hauts faits ; infiltrateurs libres ; archétype NML / Decimated / Trench Lines. Vérifier que le coût en gloire par modèle est disponible (roster.js:156 convertit les mercenaires). |
| **II Hunt for Heroes** (p. 80) | **Moyen** | Objectifs-ruines de Claim (3 au lieu de 5), contrôle, saisie secrète (comme les leurres) | Force : maximum d'ELITE ; 3 objectifs (cotes 10″ / 7″ sur la carte) ; Marks (jusqu'à 3 ELITE ennemies) et Asset (1 ELITE amie) secrets, révélation ; score par tour 1 VP par objectif à 1″ d'un ami + 1 VP par objectif contrôlé ; fin : 2 VP/Mark éliminé, 3 VP si Asset en vie ; infiltrateurs pas à 8″ d'un objectif ; 5 tours ; hauts faits Death From Above (Diving Charge), High Risk High Reward, Kill their Leaders, Linebreaker, Sharpshooter. Dépend de la présence de « Diving Charge » dans le moteur (non trouvé par grep dans engine.js/actions.js). |
| **III Relic Hunt** (p. 81) | **Moyen** | Déploiement limité + renforts de Supply Raid (supply.js:136-183) | 6 reliquaires à positions fixes, retrait de 1-2 fin du tour 1 et 3-4 fin du tour 2 ; action Claim Reliquary (jet, à 1″, une fois par tour par reliquaire) ; max 6 modèles déployés avec socle ≥ 40 mm comptant double ; « To the Death » ; VP 1/reliquaire (max 4/tour) tours 1-3, 2/reliquaire au tour 4 ; hauts faits Blood Sacrifice, Implacable Control, Protect the Relic, Relic Hunter, Resist and Bite ; victoire immédiate évaluée après renforts. |
| **IX Fields of Glory** (p. 93) | **Moyen** | Archétype Trench Lines (trenchlines.js), suivi des éliminations | Aucun objectif : uniquement des hauts faits, avec bonus (+1 pour Elite Hunter, Personal Revenge, Risk It All ; +2 pour Trench Raider) ; 9 détections : Diving Charge, 2 ELITE tuées, charge sans ligne de vue en début d'activation, Bloodbath de vengeance, 3 éliminations, 2 jets risqués réussis dans une activation, cible sur terrain difficile/dangereux, capture d'une tranchée ≥ 6″ à 8″ de la zone ennemie. 4 tours, infiltrateurs libres. |
| **VIII From Below** (p. 91-92) | **Moyen à gros** | Portage/dépôt de caisses du Train (train.js:113-151), zones | Chaque joueur divise par deux ses ducats ou son nombre de modèles ; 3 fosses d'ichor (≤ 5″, terrain difficile, pas de terrain à 1″) ; Volatile Reaction (+1 sang par action au contact, jet de blessure en fin d'activation ou si poussé dedans) ; 6 échantillons par fosse, portage multiple ; actions Take / Trade / Steal (sur ennemi à terre) / Secure (bord le plus long dans une zone) ; échantillons lâchés à la mort ; infiltrateurs pas à 6″ d'une fosse ; carte 28″ entre zones ; 5 tours ; hauts faits For Science, Ichor Frenzy, Sadistic Wretch, Splash Back, Vial Thief. |
| **XI The High Ground** (p. 96-97) | **Gros** | Objectifs de Claim, niveaux du Train (train.js:204-222) | 5 objectifs sur décors d'au moins 5″ de haut (le plus haut au centre), parois franchissables comme terrain dégagé ; contrôle avec priorité au modèle **le plus haut** ; objectif prioritaire secret (3 VP si contrôlé, 3 VP si l'on contrôle celui de l'adversaire) ; 1 VP par élimination en Diving Charge ; hauts faits liés aux chutes et à la hauteur (Back to the Mud, Castle Raider / Defended Obstacle, Down with You, King of the Hill sur les 5 objectifs) ; infiltrateurs pas à 3″ d'un objectif ; 5 tours ; table ≥ 36″. Nécessite une élévation générique (étages, chute, Diving Charge) : dans le code lu, l'élévation n'existe que pour le Train et « Cast Them Down » est déclaré à la main (scenario.js:344). |
| **VI Dragon Hunt** (p. 86-88) | **Gros** | Peu | Modèle **neutre** ennemi des deux camps ; jet d'activation neutre (6 sur D6) après chaque activation à partir du tour 2, activations multiples ; arrivée au tour 2 au centre d'un bord hors zones ; IA de proie (dernier attaquant, sinon le plus proche), déplacement puis attaque ou l'inverse ; profil : mouvement 10″, +3 dés tir/mêlée, armure -3, socle 120-300 mm, FEAR, REGENERATE 1 ; Crushed (écrase les modèles), Siege Weapon (détruit les décors ≤ 4″ × 4″), Living Battlefield (monter sur le dragon, jets risqués, chute), Tail Swipe, Inexorable, Undying (3 marqueurs) puis Defiant ; armes Teeth and Claws et Fire Breath (AUTOMATIC 2, cibles différentes) ; fin aléatoire tour 4/5 ; VP 4 par marqueur Undying, 6 pour la mise HdC, 1 par ennemi HdC (max 4/tour) ; 5 hauts faits dont Dragon Slayer. Carte 28″ entre zones ; archétype NML ou Trench Lines. |

Rappel : **IV Trench Warfare** est déjà codé mais désactivé ; le remettre en service = **petit à moyen** (durée 5/6, 6 leurres, choix moitié ducats/moitié modèles, largeur 4″ et zone défenseur 12″, règle d'attaquant).

## 5. Incertain (à vérifier avant de corriger)

- **Claim — position des 5 objectifs** : la carte v1.1 ne donne en texte que 24″, 6″ et « MIDPOINT ». L'outil place l'objectif central à (18 ; 17,85) et les autres à 12/24 × 8,3/28,2 (scenario.js:29). Non vérifiable sans l'image.
- **Armoured Train — position des wagons et profondeur des zones** : cotes extraites 8″/4″ (wagons), 6″ (×2), 12″, 20″. Lecture probable : wagons extérieurs à 6″ des bords (outil : 4″, train.js:48) et pont de 8″. La profondeur des zones de déploiement n'est pas lisible dans le texte (outil : 6″ gauche/droite). À confirmer sur l'image p. 84.
- **Armoured Train — « +2 INJURY MODIFIER »** : le sens exact du mot-clé relève du glossaire (hors de ma partie). Si c'est un bonus fixe au total, `injD:2` (train.js:235) est faux et doit devenir `injM:2`.
- **Armoured Train — limite d'un tir de batterie par tour et DEPLOYABLE** : la limite de l'outil n'est pas dans le texte du scénario ; elle peut venir du mot-clé DEPLOYABLE (glossaire non lu).
- **Armoured Train — Unstoppable Object** : v1.1 dit « à l'opposé du modèle attaquant » alors que portée et vue se mesurent depuis la batterie ; l'outil pousse depuis le canon (train.js:246-255).
- **Armoured Train — échelles** : escalade des wagons sans jet risqué (p. 84) ; je n'ai pas vérifié le traitement de l'escalade dans le moteur (wagons « franchissables », engine.js:115).
- **Trench Warfare — carte** : cotes « 24″ » et « 12″ » ; lecture probable : zone défenseur 12″ contenant les 3 tranchées, les 24″ restants pour la zone de mines et la zone attaquante. Répartition exacte non lisible. La bande de mines de l'outil (scenario.js:422-425) est déclarée « sans illustration ».
- **Mines (Trench Warfare, Don't Breathe)** : l'explosion suit le mot-clé MINED du glossaire ; l'outil ne blesse que le modèle déclencheur (scenario.js:446-447, breathe.js:91). Conformité à recouper avec l'audit des mots-clés.
- **Don't Breathe — Detonate « at any time during the game »** : formulé comme une ACTION ; l'outil l'autorise hors activation (breathe.js:218-241). Interprétation à trancher.
- **Don't Breathe — positions exactes des 6 tranchées et 4 bunkers** dans la zone de 18″ : seulement visibles sur l'image.
- **Supply Raid — « plus de 6″ des autres marqueurs »** : l'outil mesure de centre à centre (supply.js:11) ; bord à bord non précisé.
- **Field Strength / campagne** (Armoured Train : FS 15 en campagne) : sans objet tant qu'il n'y a pas de campagne.
