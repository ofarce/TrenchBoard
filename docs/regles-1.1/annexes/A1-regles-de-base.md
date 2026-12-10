# Audit règles de base — Trench Crusade v1.1 (p. 9-32) vs Trenchboard

Source officielle lue intégralement : `rb/core_p09-32.txt` (Core Rules p. 9-11, Comprehensive Rules p. 12-23, Keywords Glossary p. 24-27, Terrain p. 28-32).
Code lu intégralement : `engine.js`, `actions.js`, `data.js`, `weapons2.js`, `trenchlines.js` ; lu partiellement (passages concernés) : `ui.js`, `unitpanel.js`, `roster.js`, `factions.js`, `scenario.js`. `ai-tactics.js` : survolé par recherche, aucune hypothèse de règle de base trouvée (les heuristiques IA de règle sont dans `engine.js`/`actions.js`).

Types : **A** = l'outil contredit la règle ; **B** = règle absente ; **C** = simplification/approximation ; **D** = texte d'aide seulement.

---

## 1. Écarts de règle

### 1.1 Séquence du tour, initiative, moral

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| T1 | Initiative : on compte les modèles sur le champ de bataille qui ne sont ni Down ni Out of Action (p. 9, p. 16). | `initiativePhase` compare `alive(0).length` et `alive(1).length` ; `alive` n'exclut que morts/réserve/échappés, donc les modèles à terre sont comptés (actions.js:375-376, engine.js:23). | A | moyen | Filtrer `!u.down` dans le décompte d'initiative. |
| T2 | Une bande Shaken doit seulement refaire un Morale Check au tour suivant ; aucun autre effet n'est décrit (p. 11, p. 23). Le mot « Shaken » n'apparaît nulle part ailleurs dans le PDF v1.1. | Une bande Ébranlée voit **tous ses jets de réussite devenir risqués** (engine.js:282 ; message actions.js:433 ; aide ui.js:1550). | A | fort | Supprimer le passage en « risqué » lié à `shaken` (et les exceptions associées : Philosophy, etc.). |
| T3 | « Sounding the Retreat » : après un Morale Check raté, le joueur peut choisir de fuir immédiatement (et perdre) au lieu de devenir Shaken (p. 23). | Aucun choix proposé : échec = Ébranlée (actions.js:432-433). | B | faible | Ajouter un choix « sonner la retraite » après un échec. |
| T4 | La victoire immédiate n'est prévue que si la bande adverse fuit ; sinon le scénario décide après le dernier tour (p. 23). | Fin de partie immédiate dès qu'un camp n'a plus aucun modèle sur le plateau (`sideDead`, actions.js:366, 371, 495). | C | faible | À conserver comme convention ou à soumettre au test de moral/scénario ; à documenter. |
| T5 | Tâches de début/fin de tour : l'ordre est choisi par le joueur qui a l'initiative ; activités simultanées idem (p. 16, p. 23). | Ordre codé en dur (pilTurnStart, hungerTurnStart, ironTurnStart… avant même l'initiative, actions.js:480-484). | C | faible | Sans objet tant que les effets ne se croisent pas ; à noter. |
| T6 | Le joueur qui a l'initiative choisit qui active en premier (p. 9, p. 16). | Conforme pour l'humain ; l'IA choisit toujours de jouer en premier (actions.js:380). | C | faible | Heuristique IA éventuelle. |

### 1.2 Jets de réussite et marqueurs

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| J1 | À **chaque** jet de réussite d'un modèle portant des BLOOD MARKERS, l'adversaire peut en dépenser un ou plusieurs (‑1 DICE chacun), sans limite autre que le stock (p. 11, p. 14). | Dépense proposée uniquement si `o.attack` (jets d'attaque) : jamais sur Dash, terrain dangereux, actions spéciales risquées, etc. (engine.js:297). Plafond de 3 par jet (engine.js:300). | A | fort | Ouvrir la dépense à tous les jets de réussite d'un modèle et retirer le plafond de 3. |
| J2 | C'est l'**adversaire** du modèle qui décide de dépenser le sang (p. 14). | La question est adressée au camp du lanceur : `askFor(u.side, …)` (engine.js:300), alors que le test IA vise bien l'adversaire (engine.js:299). Sans effet en « hot-seat », mais en ligne la décision va au mauvais joueur. | A | moyen (multijoueur) | Passer le camp adverse (`o.opp.side` ou propriétaire adverse) à `askFor`. |
| J3 | BLESSING MARKERS : dépense libre (« one or more ») sur un jet de réussite ou de blessure (p. 11, p. 14). | Plafond de 3 par jet de réussite (engine.js:306) et de 3 par jet de blessure (engine.js:397). | A | faible | Retirer les plafonds (`Math.min(u.bless, 3)`). |
| J4 | Maximum 6 BLESSING MARKERS par modèle (p. 14). | Les gains font `bless++` sans plafond (actions.js:251 et tous les gains d'objets/capacités) ; seul le sang est plafonné à 6 (engine.js:340). | A | faible | Centraliser le gain de bénédiction avec `Math.min(6, …)`. |
| J5 | Jets forcés hors activation : aucune dépense de MARKERS pour ajouter des ‑DICE (p. 15, « Out of Activation Abilities »). | Pas de règle générale ; géré au cas par cas (`noBlood`). | C | faible | Ajouter un drapeau générique pour les actions imposées par l'adversaire. |

### 1.3 Actions et mouvement

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| M1 | Hauteurs : escalade (jet risqué, p. 19), saut de trou (jet risqué, largeur ≤ ½ Mvt, p. 20), Jump Down gratuit, chute ≥ 3″ = jet de blessure avec +1 INJURY DICE par tranche de 3″ (p. 10, p. 20), chute depuis un rebord quand on est mis Down à 1″ d'un bord (p. 23). | Rien de tout cela n'est simulé (plateau 2D) ; simplification annoncée dans l'aide (ui.js:1555). Les murs de ruines sont infranchissables au lieu d'être escaladables (scenario.js:241-243, engine.js:98). | B | fort | Chantier « niveaux » : attribuer une hauteur aux pièces, puis escalade/saut/chute. |
| M2 | Diving Charge : charge avec saut ≥ 3″, jet risqué, +1 DICE à la prochaine attaque de mêlée ou chute (p. 10, p. 22). | Absent. | B | moyen | Dépend de M1. |
| M3 | Terrain dangereux : jet risqué quand le modèle est **activé dedans** ou y **entre** ; échec = **jet de blessure** (avec les mots-clés éventuels du terrain) et fin d'activation (p. 25). | Jet seulement à l'entrée pendant un trajet (`di > 0`, actions.js:35-36) : pas de jet si le modèle commence son activation dedans. Échec = +1 sang fixe et mis **À terre** d'office, sans jet de blessure (actions.js:41). | A | moyen | Faire un `injuryRoll` (arme fictive « barbelés ») sur échec et tester aussi à l'activation dans la zone. |
| M4 | Un modèle au contact (≤ 1″) peut se déplacer s'il reste à 1″ de chaque ennemi avec lequel il était engagé (p. 17). | Bouton Déplacer désactivé dès qu'on est au contact (ui.js:694). | C | faible | Autoriser les cases restant à ≤ 1″ de tous les ennemis engagés. |
| M5 | Dash : mouvement normal, il ne peut ni charger ni **retraiter** (p. 9, p. 17). | Dash non désactivé au contact (ui.js:695) ; la zone atteignable ne bloque que les cases à ≤ 1″ d'un ennemi (engine.js:160) : un modèle engagé à ~0,6-1″ peut sortir du contact par un Dash sans Retraite ni frappe gratuite. | A | faible | Interdire au Dash de quitter la zone de 1″ (ou le désactiver au contact sauf M4). |
| M6 | Free strike : déclenché dès qu'un modèle cesse d'être à 1″, par **tout** mouvement (retraite, mouvement forcé…) ; 1 attaque avec 1 arme au choix, CLEAVE (X) s'applique quand même ; rien n'exclut un modèle à terre (‑1 DICE) (p. 18). | Frappes uniquement sur l'action Retraite, par les ennemis **non à terre** (actions.js:58), toujours avec `e.melee[0]` et une seule attaque même avec Cleave (actions.js:62). Mouvements forcés (Puppet Master, chaîne…) sans free strike (actions.js:257-268, engine.js:658-661). | A | moyen | Factoriser une fonction `freeStrike` (choix d'arme, Cleave, modèles à terre) appelée par tout déplacement sortant de 1″. |
| M7 | Retraite : seul Charge permet d'entrer à 1″ d'un ennemi ; la retraite doit finir à plus de 1″ de tous (p. 17-18). | La retraite peut traverser la zone de 1″ d'autres ennemis (mode `retreat` : seules les cases en chevauchement sont bloquées, engine.js:159-161), la fin de trajet étant correcte (engine.js:185). | C | faible | Bloquer en retraite les cases à ≤ 1″ d'ennemis non engagés au départ. |
| M8 | Relèvement : Mouvement divisé par 2 « y compris le bonus de charge » ; les fractions de distance sont conservées (p. 11, p. 15 « Fractions », p. 23). | Le bonus de charge est arrondi à l'inférieur : `Math.floor(bonus/2)` (actions.js:108 ; note actions.js:112) alors que le mouvement, lui, garde la fraction (engine.js:191). | A | faible | Utiliser `bonus/2` sans arrondi. |
| M9 | Charge : si le trajet passe à 1″ d'un autre ennemi, celui-ci doit devenir la cible (ou pas de charge) (p. 18). | Le chemin contourne les autres ennemis ; s'il n'existe pas : « Aucun chemin de charge » et l'action est consommée (actions.js:121-143). | C | faible | Proposer la cible interposée au lieu d'échouer. |
| M10 | Réussir une charge ne force pas à combattre : Fight est une action distincte (p. 18). | Après charge réussie contre un seul ennemi, l'humain enchaîne automatiquement le combat (`chainFight`, actions.js:161-165 ; ui.js:838). | C | faible | Demander confirmation ou laisser le bouton Combat. |
| M11 | FLYING : ne peut pas finir sur un terrain infranchissable ; doit quand même faire le jet de terrain dangereux s'il y est activé ou y termine son mouvement (p. 25). | Les volants ignorent tous les décors (murs, monuments, barbelés) pour le calcul des cases, y compris comme case d'arrivée (engine.js:97). | A | faible | Bloquer la case d'arrivée sur `block` et tester le danger à l'arrivée. |

### 1.4 Tir

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| S1 | Position surélevée : +1 DICE si le tireur est au moins 3″ plus haut (p. 10, p. 21). | Absent (pas de hauteurs) ; `attackMods` n'a pas ce bonus (engine.js:494-504). | B | moyen | Dépend de M1 (une hauteur existe déjà pour le train/Pride : `prideHeight`). |
| S2 | Tir dans une mêlée : D6 dès que la cible est à 1″ d'un ami ; sur 1-3 il faut choisir un ami à 1″ de la cible, en vue et à portée ; **si impossible, l'attaque est un échec** (p. 20). | Le D6 n'est lancé que s'il existe un ami à 1″ **et à portée** ; sinon tir normal sans risque (actions.js:170-171). Pas de test de ligne de vue sur l'ami ; l'ami est tiré au hasard (`pick`, actions.js:174) au lieu d'être choisi. | A | moyen | Lancer le D6 dès qu'un ami est à 1″ ; filtrer portée + LdV ; aucun éligible sur 1-3 = échec ; laisser le tireur choisir. |
| S3 | AUTOMATIC (X) : X attaques, pouvant viser des ennemis différents à 6″ les uns des autres ; chaque attaque refait les étapes 2-6 (p. 24). | Toutes les attaques visent la même cible ; les tirs restants sont perdus si elle est hors de combat (actions.js:177-182). Le D6 de tir en mêlée n'est lancé qu'une fois pour la rafale. | C | moyen | Permettre de re-cibler (≤ 6″ de la première cible) entre deux tirs. |
| S4 | SHOTGUN : le malus de longue portée devient ‑1 INJURY DICE au lieu de ‑1 DICE (p. 27). Le profil v1.1 du Shotgun porte « +1 DICE, SHOTGUN » (section Battlekit). | Mot-clé inexistant (absent de `KWMAP`, factions.js:13-14) ; les fusils à pompe prennent le ‑1D normal de longue portée (data.js:14-16, engine.js:499). | B | moyen | Ajouter le mot-clé `shotgun` : pas de ‑1D au toucher, ‑1 dé de blessure à longue portée. |
| S5 | FUMBLE : sur un jet d'attaque de 2 ou moins, l'attaquant se touche lui-même (p. 25). | Absent (aucune occurrence dans le code). | B | faible | Ajouter au `resolveAttack` si une arme v1.1 le porte. |
| S6 | PISTOL : utilisable pour une attaque à distance à 1″ à la place d'une attaque de mêlée (action Fight ou free strike) (p. 27). | Mot-clé présent en donnée (data.js:8-10) mais sans effet : tir interdit au contact (actions.js:15), `doFight` n'utilise que `u.melee`. | B | moyen | Proposer le pistolet comme arme dans `doFight` / free strike. |
| S7 | BLAST : la cible peut être un **point** visible du champ de bataille ; **tout** modèle dans le rayon et en vue du point est touché (amis compris) ; en plus, les amis à 1″ d'un ennemi touché (p. 24). | Cible obligatoirement un modèle ennemi (ui.js:829, 839). Dans le rayon, seuls les ennemis sont touchés ; les amis ne le sont que s'ils sont à 1″ d'un ennemi touché ; le tireur est toujours exclu (engine.js:647-650). | A | moyen | Toucher tous les modèles du rayon ; permettre de viser un point. |
| S8 | SCATTER : déviation de (7 − jet) pouces dans une direction choisie par l'**adversaire**, avec LdV entre le nouveau point et la cible initiale, sinon raté (p. 27). | Direction aléatoire, pas de contrôle de LdV (engine.js:626-627). | C | faible | Laisser l'adversaire (ou l'IA) choisir le point ; vérifier la LdV. |
| S9 | Couvert : modèle **sur ou au contact** d'un décor ≥ ½″ de haut et aussi large que son socle, situé entre les deux modèles et masquant partiellement la LdV (p. 10, p. 19). | `inCover` : toute LdV partielle donne le couvert, même loin du décor (engine.js:127) ; tout décor `cover` traversé par la ligne compte, sans notion de contact (engine.js:138) ; tranchée/cratère = couvert si la cible est dedans et pas l'attaquant (engine.js:131, 135). | C | moyen | Exiger que la cible soit au contact (≤ ~0,3″) du décor qui coupe la ligne. |
| S10 | Mêlée : la cible doit être à 1″ **et en ligne de vue** (p. 21). | `engagedWith` ne teste que la distance (engine.js:27) : on peut combattre/être engagé à travers un mur de 0,5″. | A | faible | Ajouter `hasLOS` au choix de cible de mêlée. |

### 1.5 Mêlée

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| C1 | Deux armes de mêlée : ordre au choix, cible identique ou différente pour chaque attaque (p. 10, p. 21). | Ordre fixe `ws[0]` puis `ws[1]`, même cible (aléatoire si elle est tombée) (actions.js:207, 216-217). | C | faible | Laisser choisir l'ordre et la cible de la 2e attaque. |
| C2 | CLEAVE (X) : les attaques peuvent viser des ennemis différents (p. 25). | Même cible tant qu'elle est debout/à 1″, sinon ennemi au hasard (actions.js:204-212). | C | faible | Choix de cible entre deux attaques. |
| C3 | BLOCK : ‑1 DICE si la cible **a le mot-clé** ou porte une arme qui l'a, et que l'attaquant a chargé ce tour (p. 24). | Ne regarde que les armes de mêlée de la cible (engine.js:493) : un modèle ou un autre équipement avec BLOCK n'est pas pris en compte. | C | faible | Tester aussi `tgt.kw.has('block')` et les armes à distance/boucliers. |

### 1.6 Blessures

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| B1 | Bloodbath : 3D6 additionnés, et l'on applique **normalement** les +/‑ INJURY DICE (on garde alors les 3 meilleurs/pires) et les +/‑ INJURY MODIFIERS (p. 11, p. 22). | Le Bloodbath lance exactement 3D6 et **ignore** dés de blessure (critique, cible à terre, arme…) et modificateurs (armure comprise) : engine.js:401, 404 (note « modificateurs de blessure ignorés »). Les bénédictions du défenseur sont aussi court-circuitées (engine.js:394). | A | fort | Utiliser `roll2(injD, true)` + `injM` pour le Bloodbath et laisser le défenseur dépenser ses bénédictions. |
| B2 | Bloodbath avec DEADLY : 4D6 additionnés (p. 22). | Non géré : 3D6 dans tous les cas (engine.js:401). | B | faible | Paramétrer `roll2` pour garder 4 dés. |
| B3 | Le coût d'un Bloodbath ne peut jamais descendre sous 2 marqueurs (p. 22). | Plancher à 1 : `Math.max(1, …)` (engine.js:381). | A | faible | Remplacer par `Math.max(2, …)`. |
| B4 | Plafond : le ‑INJURY MODIFIER **total, après tous les +/‑**, ne peut dépasser ‑3 (p. 10, p. 22). ARMOUR PIERCING réduit de 1 le malus d'armure total (p. 24). | Le plafond ‑3 ne s'applique qu'à l'armure, avant la pénétration (engine.js:365) : une armure brute de ‑4 avec perce-armure donne ‑2 au lieu de ‑3 ; les autres malus (ex. protection goétique, engine.js:376) s'ajoutent sans plafond global. | A | faible | Appliquer AP sur le total d'armure brut, puis `Math.max(-3, injM)` sur la somme finale. |
| B5 | GOLEM : Out of Action traité comme Down sauf Bloodbath ; ses marqueurs de sang ne peuvent pas être retirés par son camp ; NEGATE FEAR et NEGATE GAS ; pas de TOUGH (p. 25). | Le mot-clé est posé (Body of Gold, roster.js:165) mais aucun effet n'est codé dans `applyInjury` (engine.js:449-466). | B | moyen | Ajouter la conversion OOA→Down hors Bloodbath et les négations. |
| B6 | IMPERVIOUS : l'équipement ainsi marqué n'est pas annulé par IGNORE ARMOUR (p. 26). | Absent : `ignoreArmour` met tout le malus d'armure à 0 (engine.js:364-365). | B | faible | Stocker la part d'armure « impervious » à part. |

### 1.7 Mots-clés (glossaire p. 24-27)

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| K1 | SKIRMISHER : la cible d'une charge peut esquiver de D3″ avant le mouvement de charge (p. 27). | Aucun code (le mot n'apparaît que comme nom d'amélioration dans des listes préfaites, roster.js:282-283). | B | moyen | Ajouter une réaction avant `doCharge`. |
| K2 | INFILTRATOR : hors LdV de tous les ennemis et à au moins 8″ ; à défaut, déploiement dans la zone ou jusqu'à 6″ **hors** de la zone (p. 26). | Conditions principales conformes (actions.js:564-568) ; le repli « jusqu'à 6″ hors de la zone » n'existe pas : repli dans la zone seulement (actions.js:562, 587). | B | faible | Accepter une bande de 6″ autour de la zone pour les infiltrateurs. |
| K3 | FIRETEAM : l'activation simultanée est une **possibilité** (« You can ») (p. 25). | Le partenaire non activé est toujours ajouté à l'activation (actions.js:291). | C | faible | Proposer le choix. |
| K4 | STRONG : peut utiliser **une** arme de mêlée à 2 mains comme une arme à 1 main (donc avec une seconde arme ou un bouclier) (p. 27). CUMBERSOME : reste à 2 mains même pour un STRONG, bouclier possible seulement via Shield Combo (p. 25). | STRONG autorise le bouclier avec n'importe quelle arme à 2 mains, CUMBERSOME comprise (roster.js:99) ; en revanche une 2 mains + une 1 main est traitée comme « armes alternatives » (une seule attaque), même pour un STRONG (roster.js:54, 97). | A | faible | Exclure `cumbersome` du passe-droit STRONG ; autoriser 2 mains + 1 main en double attaque pour STRONG. |
| K5 | Shield Combo : arme à 2 mains + bouclier seulement si l'arme **et le bouclier** ont la mention (section Battlekit, hors p. 9-32 ; rappelé par CUMBERSOME p. 25). | Seule l'arme de mêlée 1 est contrôlée, et seulement côté arme (roster.js:99) ; aucune vérification pour une arme à distance à 2 mains avec bouclier. | C | faible | Compléter la validation (arme à distance, mention côté bouclier). |
| K6 | HELD : équipement tenu en main, limite le modèle à une arme à 1 main **ou** un bouclier (p. 26). | Non trouvé dans la validation de liste (roster.js:86-101). | B | faible | À ajouter à la validation si des objets HELD sont proposés. |
| K7 | MINED / NEGATE MINED (p. 26) : détonation au contact, jet de blessure SHRAPNEL. | Seules des mines de scénario existent (`trenchMineStep`, `breatheMineStep`, déclenchement à 3″) ; pas de mot-clé générique. | C | faible | Hors périmètre tant que les Sapeurs ne posent pas de mines. |
| K8 | BLESSED (X) : X bénédictions au premier déploiement (p. 24). AMMUNITION (KEYWORD) (p. 24). | Pas de traitement générique trouvé (cas particuliers par objet, ex. Incendiary Ammunition engine.js:601). | B | faible | Traitement générique à prévoir avec la mise à jour des profils v1.1. |

### 1.8 Terrain (p. 19, p. 28-32)

| # | Règle v1.1 | Outil (fichier:ligne) | Type | Impact | Piste |
|---|---|---|---|---|---|
| R1 | Types standard : zones dangereuses/difficiles/infranchissables, monuments, terrain linéaire, **terrain surélevé**, **rivières/ruisseaux**, ruines, **fumée** (bloque la LdV, pas le mouvement), tranchées (p. 29-31). | Existants : murs de ruine, décombres, cratères, murets, barbelés, monuments, tranchées (scenario.js:234-259). Absents : terrain surélevé, rivières/ruisseaux, fumée comme décor (le seul effet de fumée est l'objet Smokescreen, ‑1D, engine.js:479). | B | moyen | Ajouter fumée (simple : rectangle `block` LdV non bloquant) puis les niveaux. |
| R2 | Au moins deux niveaux de conflit recommandés, écart ≥ 3″ (p. 28-29). | Plateau à un seul niveau (hors scénario du train). | B | moyen | Voir M1. |
| R3 | Trench Lines : tranchées bord à bord posées en premier, puis **n'importe quelle quantité** de : dangereux, difficile, monuments, terrain surélevé, fumée, autres tranchées. Les ruines ne figurent pas dans la liste (p. 32). | Exige au moins 2 angles en ruine, 2 dangereux, 2 difficiles, 2 monuments, et des écarts de 1″ / 3″ (trenchlines.js:41-49 ; texte engine.js:48). | A | faible | Retirer les minima et les ruines obligatoires ; garder la continuité bord à bord. |
| R4 | Decimated Ruins : au moins 6 ruines (pièce > 8″ = 2), puis quantité libre d'autres décors (p. 32). | Exige en plus 2 angles, 2 difficiles, 2 dangereux, 2 monuments, ruines à ≤ 9″ les unes des autres, écart de 3″ (scenario.js:173-180, 202-205 ; texte engine.js:49). | C | faible | Rendre ces minima facultatifs. |
| R5 | No Man's Land : au moins 2 pièces de **chacun** des 7 types (dangereux, difficile, monuments, surélevé, ruines, fumée, tranchées) (p. 32). | Disposition `nml` : ruines, murets, barbelés, cratères seulement (engine.js:52, 61-77) ; `claimrandom` ajoute des monuments (scenario.js:68) mais ni surélevé, ni fumée, ni tranchées. | C | faible | Compléter quand R1 sera fait. |
| R6 | Ouvertures : passage possible si l'ouverture ≥ moitié du socle (p. 19). | Collision par rayon complet du socle (engine.js:98). | C | faible | Sans objet tant que les ruines n'ont pas de portes/fenêtres. |

### 1.9 Textes d'aide à corriger (type D)

| # | Texte actuel (fichier:ligne) | Correction v1.1 |
|---|---|---|
| D1 | Aide « Moral : Échec = Ébranlée (tous les jets risqués) » (ui.js:1550) ; journal « tous ses jets sont Risqués » (actions.js:433). | Supprimer la mention (voir T2). |
| D2 | Aide « Bloodbath (6 sang, 3 si à terre, 3D6) » (ui.js:1549) ; libellé du bouton (engine.js:388). | Préciser que dés et modificateurs de blessure s'appliquent (4D6 avec Deadly, coût minimum 2). |
| D3 | Aide « modificateur d'armure (plafonné à ‑3) » (ui.js:1549) ; note « Armure (plafond −3, pénétration comprise) » (engine.js:367). | Le plafond porte sur le modificateur négatif total, après tous les +/‑ (p. 22). |
| D4 | `KW_TEXT` : `heavy` « pas de déplacement après tir » (data.js:67). | Compléter : exclusif dans les deux sens avec Move/Charge/Retraite/Dash, et un seul objet Heavy par modèle (p. 26). |
| D5 | `KW_TEXT` : `cumbersome` « Encombrant », `pistol` « Pistolet », `shieldCombo`, `scatter`, `risky` sans explication ; `consumable` « Usage unique » (data.js:66-71). | Donner l'effet v1.1 (p. 25-27) ; CONSUMABLE = perdu en fin de partie **en campagne**, pas « usage unique ». |
| D6 | `KW_TEXT` : `block` « ‑1D contre une charge » (data.js:67). | Préciser : attaques de mêlée d'un attaquant ayant chargé ce tour (p. 24). |
| D7 | `UNIT_RULE_HELP` : `tough`, `strong`, `fear`, `fireteam`, `flying`, `leader` sont des textes vagues (« son effet dépend de la règle qui le cite ») (unitpanel.js:13-25). | Remplacer par l'effet exact du glossaire (Tough : 1er OOA → Down ; Strong : Negate Heavy + 2 mains comme 1 main ; Fear : ‑1 DICE en mêlée et Negate Fear ; Leader : +1 DICE au moral ; etc.). |
| D8 | `STATE_RULE_HELP` : `down`, `blood`, `bless` vagues (unitpanel.js:29-31). | Indiquer : ‑1 DICE, +1 dé de blessure en mêlée, se relève à l'activation avec Mvt/2 ; sang : ‑1 DICE ou +1 INJURY DICE par marqueur, max 6 ; bénédiction : +1 DICE ou ‑1 INJURY DICE, max 6. |
| D9 | Aide « Simplifications : … victoire à 6 tours aux points … scénario unique. Mercenaires … non incluses » (ui.js:1555). | Texte périmé par rapport au code (plusieurs scénarios, mercenaires présents) ; à réécrire. |

---

## 2. Conforme (vérifié dans le texte et dans le code)

- Table de réussite 2-6 / 7-11 / 12+ et critique = +1 dé de blessure (engine.js:316, 351).
- +DICE / ‑DICE : compensation par paires, puis 2 meilleurs ou 2 pires (engine.js:206-210).
- Table de blessure ≤1 / 2-6 / 7-8 / 9+ ; 2 marqueurs si déjà à terre ; sang plafonné à 6 (engine.js:345, 455, 340).
- Sang dépensé sur un jet de blessure : +1 INJURY DICE chacun, jusqu'à 6 ; coût du Bloodbath 6, ou 3 si la cible est à terre (engine.js:381-392).
- À terre : ‑1 DICE à ses jets, +1 INJURY DICE en mêlée contre lui, fin immédiate de son activation, relèvement à l'activation suivante avec Mvt/2 (engine.js:278, 352, 457 ; actions.js:300 ; engine.js:191).
- Jet risqué raté = fin d'activation ; hors activation, seule l'action s'arrête (engine.js:326, `noEnd`).
- Activations alternées, une par modèle, le camp restant enchaîne ; choix premier/second par le détenteur de l'initiative ; égalité = D6 (actions.js:355-381).
- Move / Charge / Retraite exclusifs, Dash en plus (jet risqué), chaque action une fois ; pas d'approche à 1″ sans Charge (actions.js:22, 64, 80-95 ; engine.js:160).
- Charge : cible visible à 12″, Mvt + D6 plafonné à 12″, pas de charge si déjà au contact ; charge ratée = avance vers la cible ; arrêt possible au contact de deux ennemis (actions.js:9, 22, 106-109, 130-150).
- Retraite : fin à plus de 1″ de tous les ennemis, frappe ennemie avant le mouvement, pas de mouvement si Down/OOA (actions.js:58-65 ; engine.js:185).
- Terrain difficile : 1″ compte 2″ ; obstacles bas franchis librement ; terrain infranchissable (engine.js:99, 175 ; scenario.js:257).
- Terrain dangereux : un seul jet par déplacement, réussite = on continue (actions.js:35-43).
- Tir : interdit au contact, portée bord à bord, longue portée (> moitié) ‑1 DICE, couvert ‑1 DICE, IGNORE COVER / LONG (actions.js:15, 27 ; engine.js:496-499).
- Mêlée : 2e arme ‑1 DICE, FEAR ‑1 DICE annulé si l'attaquant cause la peur ou a Negate Fear, obstacle défendu ‑1 DICE, BLOCK après charge (engine.js:485-493, 515).
- ASSAULT (tir et charge/combat compatibles), HEAVY (pas de bonus de charge, tir exclusif de Move/Dash/Charge/Retraite dans les deux sens, un seul objet Heavy, annulé par STRONG), RELOAD, RISKY, CRITICAL (+2), DEADLY (3 dés gardés), FLAMETHROWER (touche auto, pas de critique), IGNORE ARMOUR, ARMOUR PIERCING (hors cas B4), FIRE/GAS/SHRAPNEL (+1 sang même sans effet, NEGATE respecté) (actions.js:12-22, 186-187 ; engine.js:351, 364-365, 403, 431-433, 610 ; roster.js:101, 149).
- TOUGH (premier OOA → Down), REGENERATE (X) à l'activation, LEADER (+1 DICE au moral si debout), INFILTRATOR (après les autres, hors LdV, ≥ 8″), FIRETEAM (fin d'activation commune), CLEAVE (X attaques) (engine.js:453-454 ; actions.js:204, 291, 296-297, 419, 564-568, 604).
- BLAST : rayon mesuré du centre de la cible au bord du socle, LdV depuis le point d'impact, critique réservé à la cible, amis à 1″ d'un ennemi touché ; SCATTER : distance 7 − jet (engine.js:626, 647-649, 667).
- Moral : test si à terre + HdC ≥ moitié arrondie au supérieur ; Shaken → nouveau test au tour suivant quel que soit l'état ; réussite = plus Shaken ; second échec = fuite et défaite (actions.js:414-436).
- Taille de table 36″ × 36″ (48″ pour le train) (engine.js:3, 84).
- Trench Lines : réseau continu bord à bord posé d'abord ; pièces > 8″ comptées double (trenchlines.js:4, 44-48).

## 3. Incertain

- **Grenades** : l'outil traite le lancer comme une action distincte du tir (`used.throw` vs `used.shoot`, actions.js:17, 167), ce qui permet tir + grenade dans la même activation. Les p. 9-32 ne tranchent pas (seul HEAVY p. 26 parle de « Ranged Weapon or Grenade… to make a Ranged Attack ») ; la réponse est dans la section Battlekit, hors de mon périmètre.
- **Mains nues** : l'outil utilise une arme « Mains nues » sans malus (data.js:32) ; aucune règle de combat à mains nues n'apparaît dans les p. 9-32 (le mot « Unarmed » est introuvable dans tout le PDF extrait). À vérifier dans les profils/Battlekit.
- **Fusil à pompe** : les valeurs (`dice:1`) relèvent de la section Battlekit ; je n'ai vérifié que l'absence du mot-clé SHOTGUN (S4).
- **Espacements de décors (1″ / 3″ / 3-9″) et minima « 2 de chaque »** : introuvables dans les p. 28-32 et par recherche plein texte dans le PDF v1.1 ; ils viennent peut-être d'une autre source (scénarios, ancien site). À confirmer par l'audit des scénarios.
- **Ligne de vue « réelle »** (on ne compte ni socle, ni mains/pieds, ni armes ; les figurines peuvent se masquer) : l'outil échantillonne 9 points du socle et seuls les décors bloquent (engine.js:108-119). Approximation inévitable en 2D ; non classée comme écart.
- **Texte PDF mélangé p. 15** (colonnes entrelacées avec des pages de bandes) : les règles « Fractions », « Model placement », « Out of activation abilities » ont été reconstituées à la lecture ; le sens retenu pour les fractions (conserver les fractions de distance, arrondir au supérieur sinon) est cohérent avec l'exemple du Mvt 9″ → 4,5″.
- **Injury Table p. 10** : la ligne « 9+ Out of Action » du résumé Core Rules reprend par erreur le texte de « Down » ; la table p. 22 (modèle retiré) fait foi, et l'outil la suit.
- **J2 (mauvais destinataire de la question de sang)** : constaté à la lecture du code (`askFor(u.side…)`), non vérifié en partie en ligne réelle.
