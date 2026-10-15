# IA des scénarios : recherche et mise en œuvre

Recherche effectuée le 15 octobre 2026. Les règles exécutées restent celles du jeu local : cette modification porte sur les décisions de l'IA, pas sur une migration du compendium. Les coefficients sont des heuristiques écrites pour ce moteur ; ce ne sont ni des statistiques de tournoi ni une garantie de victoire.

## Sources consultées et limites

| Référence | Contenu effectivement disponible | Usage |
| --- | --- | --- |
| [Supply Raid — Trench Companion](https://trench-companion.com/compendium/scenarios/supply-raid) | Règles du scénario, déploiement, armes autorisées contre les caisses, score | Distinguer protection et destruction ; respecter les emplacements et les actions légales. |
| [Armoured Train — Trench Companion](https://trench-companion.com/compendium/scenarios/armoured-train) | Wagons, portes, contraintes des porteurs, score, hauts faits | Évaluer le temps d'extraction ; traiter les accès du pont et les interactions après mouvement. |
| [Claim No Man’s Land — Trench Companion](https://trench-companion.com/compendium/scenarios/claim-no-mans-land) | Contrôle des ruines et score par tour | Simuler le contrôle avant de quitter ou rejoindre une ruine. |
| [Supply Raid Balance — discussion de joueurs](https://www.reddit.com/r/TrenchCrusade/comments/1pcrwua/supply_raid_balance/) | Retours contradictoires sur la facilité des premières destructions, l'importance du quatrième marqueur, la dissimulation des réserves et les échanges de pertes | Motivation pour protéger les caisses exposées, valoriser leurs destructeurs et conserver une avance. Certains commentaires décrivent d'anciennes règles : leurs placements ne sont pas repris comme règles. |
| [Tournoi Alba, 900d/8g — retour du joueur](https://www.reddit.com/r/TrenchCrusade/comments/1qdcr1n/tournament_report_900d8g_alba_list/) | Partie de Claim : garnisons arrière, menace centrale, progression sur plusieurs axes | Répartition des destinations et conservation des garnisons. La séquence Dash avant Move conseillée dans ce rapport n'est pas reprise : priorité Move demandée dans ce projet. |
| [Campagne Pilgrims — retour du joueur](https://www.reddit.com/r/TrenchCrusade/comments/1vhiefb/finished_my_first_campaign_as_pilgrims_what_a/) | Nonnes utilisées comme porteuses, terrain et isolement ; appréciation du scénario Train | Confier les courses aux modèles mobiles et limiter l'exposition des porteurs. Retour personnel, pas mesure comparative. |
| [Armoured Train — compte rendu New Antioch / Papal](https://www.reddit.com/r/TrenchCrusade/comments/1lppauy/scenario_7_armoured_train/) | Résultat décrit par l'auteur : capture ou destruction des réserves | Confirmation que les deux modes de score sont utilisés en partie. Le compte rendu ne fournit pas un guide détaillé de décisions. |
| [Changements 1.0.0/1.0.1 — A Troll in the Trenches](https://atrollinthetrenches.com/2025/11/24/trench-crusade-v1-0-0-1-0-1-changelog-part-i/) | Changements des accès aux wagons et des actions des porteurs | Éviter de reprendre les libertés de mouvement d'anciens scénarios de playtest. |
| [Guide tactique Trenchfoot Society, juin 2025, v1.6.3](https://trenchfootsociety.com/wp-content/uploads/2025/06/Trenchfoot-Society-TC-Tactics-Guide-Small.pdf) | Guides des six factions historiques, plusieurs auteurs, version ancienne | Principes généraux seulement : écran bon marché, échanges avantageux, appui à distance, protection des soutiens et contrôle du terrain. Les coûts et capacités anciennes ne sont pas importés. |
| [Getting Started — Tabletop Battles](https://www.tabletopbattles.com/getting-started-trench-crusade) | Présentation des styles de factions et variantes New Antioch, extrait indexé | Différencier l'appui combiné, l'assaut et les soutiens. |
| [Faction Focus Sultanate — Tabletop Battles](https://www.tabletopbattles.com/trench-crusade-faction-focus-sultanate-of-the-iron-wall) | Extraits indexés sur mobilité, contre-attaque, Fida’i, House of Wisdom et Defenders | Profils de mobilité, cohésion et protection des tireurs. |
| [Faction Focus Naval Raiders — Tabletop Battles](https://www.tabletopbattles.com/trench-crusade-faction-focus-naval-raiders) | Extraits indexés sur assaut, appuis et Wretched occupants d'objectifs | Assigner les petites troupes à l'occupation et les combattants à l'appui. |
| [Master of Sin — Trench Scribe, 12 août 2026](https://www.podscan.fm/podcasts/trench-scribe-podcast/episodes/master-of-sin-an-overview-of-the-sins-available-to-the-court-of-the-seven-headed-serpent) | Présentation et transcription partielle, particulièrement Wrath et les contraintes du Saint | Distinguer assaut et protection des pièces coûteuses. Les réglages des autres Péchés sont des adaptations du compendium local, pas un résumé de sections audio non écoutées. |
| [Great Hunger / Dirge — discussion de joueurs](https://www.reddit.com/r/TrenchCrusade/comments/1svnucf/starting_trench_crusade/) | Comparaison du Hunger de mêlée et du Dirge à distance | Point de comparaison secondaire pour différencier les deux variantes. |

Les articles Tabletop Battles ont renvoyé HTTP 403 à l'ouverture directe : seuls leurs extraits de recherche accessibles ont été utilisés. Les billets vidéo et les podcasts sans transcription complète n'ont pas été présentés comme intégralement visionnés ou écoutés. Il n'existe pas, dans les résultats accessibles consultés, un guide spécialisé pour chaque combinaison scénario × sous-faction. Les adaptations ci-dessous sont donc explicitement nos déductions, fondées sur les principes ci-dessus et les capacités effectivement implémentées.

## Décisions par scénario

### Claim No Man’s Land

L'IA distingue occupation, renfort et relève. Elle évalue le contrôle après déplacement sans déplacer virtuellement les autres unités. Une figurine seule à conserver une ruine évite la poursuite d'une cible extérieure. Les destinations déjà assignées sont prises en compte afin de répartir les effectifs. Un porteur léger peut relever un appui plus coûteux. Au dernier tour, conserver ou inverser un contrôle prend davantage de poids. Les occupants ennemis deviennent des cibles prioritaires.

### Supply Raid

L'attaquant privilégie les caisses accessibles ; le défenseur se place pour couvrir les caisses menacées et vise leurs destructeurs, particulièrement les porteurs d'armes Heavy. Les six premiers défenseurs et les 6+D3 premiers attaquants sont sélectionnés selon leur utilité, sans réordonner le roster humain. Les renforts cherchent un point d'entrée légal proche de leur mission. Les marqueurs de l'IA sont choisis parmi les placements légaux : l'attaquant préfère des accès exposés ; le défenseur privilégie la profondeur et les lignes masquées. Une caisse atteinte peut être attaquée après Move, avant un éventuel Dash. Heavy, Strong, portée, ligne de vue et actions déjà utilisées restent vérifiés. Quand toutes les caisses sont détruites et que l'IA mène au score projeté, elle évite de relancer une poursuite sans objectif.

### Armoured Train

Toutes les figurines peuvent recevoir une mission ; l'ancien filtrage par identifiant pair est supprimé. Les groupes se répartissent entre portes et caisses disponibles ; le nombre inconnu de caisses d'un wagon fermé n'est jamais révélé par l'IA. Une approche du wagon central depuis le dessous passe d'abord par un remblai. Les porteurs cherchent un chemin praticable vers un bord, sans Dash ni tir. La décision porter/détruire compare les mouvements encore disponibles, la longueur du chemin, l'exposition et le rôle du modèle. Un porteur peut passer sa caisse à un allié encore disponible qui a réellement moins de chemin à parcourir. Un retardataire peut convertir la caisse en points au lieu de la garder jusqu'à la fin. Les appuis peuvent couvrir une extraction ; un porteur adverse devient une cible prioritaire. Le pillage reste disponible au joueur : l'heuristique préfère les 2 VP de destruction aux 1 VP de pillage lorsque l'extraction ne vaut pas le risque.

## Adaptations de toutes les factions jouables

Cette table décrit des orientations de l'heuristique, pas un nouvel ensemble de règles. `aiUnitRole` utilise en priorité mouvement, vol, armure, coût, armement et capacités de chaque figurine. Une liste atypique ne reçoit donc pas aveuglément le rôle habituel de sa faction. Les paramètres règlent le prix de l'exposition, la pression vers les ennemis pertinents et la valeur des liens locaux ; ils ne simulent pas une stratégie compétitive complète.

| Faction / variante | Claim | Supply Raid | Armoured Train |
| --- | --- | --- | --- |
| New Antioch | Occuper avec les troupes légères, garder les Fireteams en appui | Tireurs lourds et assaillants, défense des lignes de caisse | Fantassins porteurs, spécialistes en couverture |
| Éire Rangers | Privilégier les couverts et l'approche des Fianna | Répartir les accès et protéger les spécialistes | Mobilité pour les porteurs, combattants en écran |
| Prussia | Pression d'assaut sur les ruines disputées | Menacer les approches proches avec les armes réellement équipées | Ouvrir plusieurs axes vers les wagons |
| Kingdom of Alba | Assaillants sur les points contestés | Destruction au contact, pas de poursuite éloignée des caisses | Guerriers en escorte et troupes légères aux courses |
| Papal States | Protéger les soutiens et les pièces coûteuses | Préférer des positions défensives couvertes | Éviter de retirer les spécialistes chers pour des courses longues |
| Abyssinia | Répartition mobile ; proximité des alliés pour Chewa | Flanking vers des destinations utiles quand légal | Courses confiées aux troupes mobiles |
| Red Brigade | Pression et cohésion | Avancer vers les caisses en respectant No Retreat | Écran autour des porteurs, pas de retraite interdite |
| Trench Pilgrims | Groupe d'assaut autour des soutiens | Progression vers les caisses plutôt que duel à distance impossible | Mobilité réelle des Nonnes et protection des porteurs |
| Cavalcade of the Tenth Plague | Pression de mêlée et liens aux soutiens | Assaut coordonné | Porteurs légers, combattants sur les approches |
| War Pilgrimage of Saint Methodius | Distinguer tireurs lourds et occupants | Prioriser les armes capables de détruire une caisse | Appuis armés distincts des porteurs |
| Procession of the Sacred Affliction | Pression au contact des ruines | Donner la priorité à l'approche protégée | Protéger les combattants et sélectionner les porteurs par profil |
| Knights of Saint Lazarus | Garder les chevaliers dans les combats utiles | Respecter l'interdiction de retraite | Détruire plutôt que programmer une extraction irréalisable |
| Procession of the Blessed Flock | Pénalité d'isolement des Communicants loin des Castigators | Conserver les liens de soutien pendant l'approche | Prisonniers légers aux tâches, grands combattants en appui |
| Iron Sultanate | Armes combinées et unités mobiles | Sélection de tireurs et de coureurs selon équipement | Répartir les courses sans immobiliser tous les appuis |
| Fida’i of Alamut | Approches couvertes, mobilité réelle des assassins | Infiltration seulement lorsque le scénario l'autorise | Pas de déploiement infiltré interdit ; mobilité normale et missions de caisse |
| House of Wisdom | Cohésion autour des Alchimistes | Garder les soutiens utiles sur le terrain | Distinguer Homunculus mobile, soutien et pièce de combat |
| Defenders of the Iron Wall | Appuis de tir et proximité utile des Siege Jezzails | Couvrir les caisses et leurs destructeurs | Éviter de transformer systématiquement les tireurs en porteurs |
| Heretic Legion | Troupes légères en occupation, appuis indépendants | Combiner tir Heavy et accès au contact | Troupes d'extraction distinctes des plates-formes de tir |
| Trench Ghosts | Préserver les positions couvertes | Tenir compte de la mobilité réelle limitée | Estimer les trajets avant de porter ; pas de course fictive |
| Knights of Avarice | Protéger les modèles chers et utiliser le Wretched disponible | Affecter les armes volées selon leur rôle réel | Préférer la destruction si une course retire trop de puissance de combat |
| Heretic Naval Raiders | Pression et répartition | Approche rapide des caisses, Infiltrator lorsque légal | Ouvrir et traiter les caisses dès leur accès |
| Drowned Choir | Récompenser la proximité des auras | Éviter de disperser inutilement les chanteurs | Petites troupes aux courses, noyau de soutien préservé |
| Leviathan Shoal | Davantage de pression au contact utile | Combattants sur les voies de destruction | Assaillants pour intercepter, légers pour extraire |
| Cult of the Black Grail | Occupation par le nombre et pression locale | Protection des assaillants durables | Séparer appuis, horde et porteurs |
| Dirge of the Great Hegemon | Appui à distance ; Bereaved à portée des commandants | Priorité aux plates-formes de tir pertinentes | Appuis près du train, porteurs sélectionnés par rôle |
| The Great Hunger | Pression de mêlée et proximité de la Hag | Destruction au contact ; pas d'arme à feu inventée | Mobilité des Strains et du profil réel dans le calcul de course |
| Court of the Seven-Headed Serpent | Conserver les objectifs sans disperser les soutiens | Les élites combattent ; les petites troupes assurent les tâches | Coût et rôle magique pénalisent les extractions longues des élites |
| High Cathedra of Pride | Accent sur les positions protégées | Protéger les pièces coûteuses | Courses réservées de préférence aux rôles légers |
| Golden Seat of Greed | Protection et cohésion du dispositif | Cibles pertinentes pour le scénario | Intercepter les porteurs plutôt que rechercher uniquement une cible chère |
| Flesh Divan of Lust | Pression et cohésion accrues | Approche groupée des objectifs | Écran autour des courses |
| Black Klismos of Envy | Approche couverte | Position et cible évaluées par leur utilité réelle | Rôles déterminés par l'armement et les profils |
| Hungering Throne of Gluttony | Pression groupée | Préférer les engagements utiles près des réserves | Escorter plutôt que transporter avec tous les spécialistes |
| Iron Curule of Wrath | Forte pression de mêlée sur les points disputés | Assaut vers les caisses | Couper les approches et protéger les petites troupes |
| Silk Bed of Sloth | Positions couvertes, conservation des pièces importantes | Couverture des objectifs | Comparer la sortie réelle au gain immédiat de destruction |

Les dernières variantes ne disposent pas chacune d'un article de scénario consultable. Leurs réglages sont des déductions à partir du compendium local, avec héritage du profil de famille. Aucun pouvoir manquant au moteur n'est rendu automatique par ces réglages.

## Validation et limites pratiques

- `tools/scenario-ai-check.html` : décisions déterministes de contrôle, dispersion, détour, placement, sélection initiale, séquence Move/interactions, Heavy/Strong, calendrier d'extraction, pont, portage et informations cachées.
- `tools/preset-check.html` : non-régression des compositions existantes.
- `tools/scenario-ai-smoke.js`, injecté après les scripts d'`index.html` : trois parties complètes IA contre IA, vrais jets et combats, avec affichage et dialogues automatisés.
- Matrice de 34 factions × 3 scénarios : 102 déplacements contrôlés. Ce test de légalité ne remplace pas une étude de taux de victoire.
- `ai-tactics.js` est chargé après `supply.js` et `train.js`, avant l'interface. Les scénarios hors de cette liste gardent leur comportement antérieur.
- Les destinations sont recalculées sur l'état courant. Les réservations de destinations expirent à chaque tour. Les lignes de vue et les chemins restent ceux du moteur.
- L'évaluation du risque est approximative ; elle n'explore pas toutes les réponses adverses. Les marqueurs de sang, les sorts et les actions spéciales gardent leur logique existante. Un effet auparavant manuel reste manuel.
- Résultat de la vérification : les 102 déplacements et les trois parties complètes passent ; les compositions précédentes passent leur contrôle de non-régression. Les sorties de test sont dans `/tmp/scenario-ai-results.txt`, `/tmp/scenario-ai-smoke.txt` et `/tmp/presets-regression.txt` pour cette session.
- Les changements ne constituent pas une mesure de taux de victoire. Les tests doivent vérifier des décisions et la légalité, pas promettre une supériorité statistique sans série de parties comparables.
