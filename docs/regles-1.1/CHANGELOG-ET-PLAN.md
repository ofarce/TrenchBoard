# Trench Crusade v1.1 — changelog et plan de mise à jour de Trenchboard

Audit du 10 décembre 2026. **Rien n'a été implémenté** : ce document et ses annexes sont les seuls fichiers ajoutés.

## 1. Sources et méthode

Documents récupérés sur trenchcrusade.com/the-game (section Rules et Compendiums) :

| Document | Pages | Dernière modification du PDF |
|---|---|---|
| Trench Crusade Digital Rulebook — **Version 1.1** | 98 | 8 déc. 2026 |
| The Principality of New Antioch Compendium | 18 | 4 déc. 2026 |
| Free State of Prussia Compendium | 75 | 26 nov. 2026 |
| The Red Brigade 1.0.2 (le document se dit « ver 1.5 ») | 11 | mai 2026 |
| Trench Pilgrims Compendium | 17 | 9 déc. 2026 |
| Procession of the Sacred Affliction Compendium | 89 | 10 nov. 2026 |
| The Sultanate of the Iron Wall Compendium | 26 | 7 déc. 2026 |
| Heretic Legions Compendium | 16 | 8 déc. 2026 |
| Heretic Naval Raiders Compendium | 79 | 10 nov. 2026 |
| The Cult of the Black Grail Compendium | 18 | 7 déc. 2026 |
| The Great Hunger 1.0.2 | 18 | 6 mai 2026 |
| The Court of the Seven-Headed Serpent Compendium | 42 | 7 déc. 2026 |
| Mercenaries Compendium | 14 | 9 déc. 2026 |

Méthode : le texte des 13 PDF a été extrait puis comparé, section par section, au code et aux données de Trenchboard (`scrape/*.txt`, `data.js`, `weapons2.js`, `engine.js`, `actions.js`, `roster.js`, fichiers de faction et de scénario). Huit audits détaillés sont en annexe ; chaque écart y porte la page du PDF et le `fichier:ligne` de l'outil.

Limites à garder en tête :

- **Ce n'est pas un diff v1.0 → v1.1.** Je n'avais pas l'ancien texte officiel : le changelog compare la v1.1 à ce que l'outil fait aujourd'hui. Certains écarts sont donc d'anciennes simplifications de l'outil et non des nouveautés de la v1.1.
- Lecture statique uniquement : aucun écart n'a été reproduit en jeu (Node.js n'est pas installé sur cette machine, `tools/verify-rules.js` n'a pas pu être lancé).
- Les cartes de déploiement des scénarios sont des images : les distances ont été lues dans le texte, pas mesurées sur les plans.
- Non récupérés car non demandés : Quickstart, *Carcass Front Errata*, *Carcass Front Rules Commentaries*, *All-Out War Scenario Pack*. Les deux documents Carcass Front peuvent trancher une partie des points « incertains ».
- J'ai recontrôlé moi-même six constats majeurs dans les PDF et le code (Machine Gun à 40, Combat Engineer +1/+0, War Prophet 90, Hauts Faits uniques, Shaken, Bloodbath) : tous confirmés. Le reste repose sur les audits en annexe.

## 2. Vue d'ensemble

| Domaine | État de l'outil face à la v1.1 | Annexe |
|---|---|---|
| Règles de base | ~55 écarts. Trois contredisent directement la règle avec un fort impact (Shaken, Bloodbath, dépense des marqueurs). Les hauteurs ne sont pas simulées. | [A1](annexes/A1-regles-de-base.md) |
| Battlekit générique | Profils de base presque tous conformes. Manquent des mots-clés (PISTOL, SHOTGUN, FUMBLE, IMPERVIOUS…) et des règles spéciales d'objet. | [A2](annexes/A2-battlekit-et-creation-de-bande.md) |
| Création de bande | Budget, élites, limites conformes. Validation des mains / boucliers / baïonnette incomplète. | [A2](annexes/A2-battlekit-et-creation-de-bande.md) |
| Scénarios | 4 scénarios sur 12 jouables (+ Trench Warfare désactivé). Écart transversal sur les Hauts Faits. | [A3](annexes/A3-scenarios.md) |
| Campagne / gloire | Aucun système de campagne. 5 coûts d'objets de gloire faux, 4 objets nouveaux, Trench Dog refondu. | [A4](annexes/A4-campagne-et-objets-de-gloire.md) |
| New Antioch, Prusse, Red Brigade | Pas de nouvelle unité. Quelques coûts et profils faux, Alba et Abyssinia modifiées, Prusse renommée. | [A5](annexes/A5-new-antioch-prusse-red-brigade.md) |
| Pèlerins, Procession, Sultanat | Nombreux coûts modifiés, plusieurs capacités réécrites, quelques nouveautés. La faction Procession autonome est presque à jour. | [A6](annexes/A6-pelerins-procession-sultanat.md) |
| Hérétiques, Graal noir | Coûts faux, Amalgam à refaire, Grail Strains absents. Naval Raiders et Great Hunger proches du texte. | [A7](annexes/A7-heretiques-graal-noir.md) |
| Cour du Serpent, Mercenaires | **Plus gros chantier.** Le paiement des sorts change, chaque trône donne une règle propre aux Yoke Fiends, 6 mercenaires sur 10 ont un profil ou une capacité réécrits. | [A8](annexes/A8-cour-et-mercenaires.md) |

## 3. Changelog

Impact : **F** fort, **M** moyen, **f** faible. Type : **A** l'outil contredit la règle, **B** règle absente, **C** simplification, **D** texte d'aide, **€** coût, **S** profil/stat.

### 3.1 Règles de base (annexe A1)

Tour, moral, initiative

| | Écart | Outil |
|---|---|---|
| F·A | Une bande *Shaken* doit seulement repasser un test de moral au tour suivant. | Tous ses jets deviennent risqués (`engine.js:282`, `actions.js:433`), avec l'exception Philosophy qui en découle. |
| M·A | L'initiative ne compte pas les modèles à terre. | Ils sont comptés (`actions.js:375`). |
| f·B | *Sounding the Retreat* : après un test raté, on peut choisir de fuir tout de suite. | Absent. |

Jets et marqueurs

| | Écart | Outil |
|---|---|---|
| F·A | *Bloodbath* : les dés et modificateurs de blessure s'appliquent normalement (armure, bénédictions), 4D6 avec DEADLY, coût minimum 2. | 3D6 secs, tout modificateur ignoré, plancher à 1 (`engine.js:394-404`). |
| F·A | Les marqueurs de sang se dépensent sur **tout** jet de réussite, sans plafond. | Seulement sur les jets d'attaque, plafond 3 (`engine.js:297-300`). |
| M·A | La dépense de sang est décidée par l'adversaire du lanceur. | La question est posée au camp du lanceur (`askFor(u.side)`) : à vérifier en partie, surtout en ligne. |
| M·A | Bénédictions : pas de plafond de 3 par jet, maximum 6 par modèle. | Plafond 3 par jet, pas de maximum. |
| f·A | Plafond d'armure −3 : appliqué au total, après *Armour Piercing*. | Appliqué à l'armure seule, avant AP (`engine.js:365`). |

Mouvement et terrain

| | Écart | Outil |
|---|---|---|
| F·B | Hauteurs : escalade, saut, chute, *Diving Charge*, +1 dé en position surélevée, niveaux de conflit. | Non simulé (simplification annoncée dans `ui.js:1555`). |
| M·A | Terrain dangereux : un échec déclenche un jet de blessure ; le jet est dû aussi si le modèle s'active dedans. | +1 sang et À terre d'office ; rien à l'activation (`actions.js:35-41`). |
| M·A | *Free strikes* : sur tout départ du contact, y compris Dash et mouvement forcé, avec l'arme au choix et CLEAVE. | Seulement sur Retraite, toujours `melee[0]`, sans CLEAVE ; un Dash sort du contact sans frappe (`actions.js:58-62`). |
| f·A | Bonus de charge après s'être relevé. | Arrondi inférieur (`actions.js:108`). |
| f·C | Couvert : exige le contact avec le décor. | Accordé sans contact (`engine.js:125-141`). |
| f·B | Fumée, terrain surélevé, rivières. | Absents. Les espacements de décors de l'outil (1″/3″/9″) n'ont pas de source dans la v1.1. |

Tir et mêlée

| | Écart | Outil |
|---|---|---|
| M·A | Tir dans une mêlée : test de ligne de vue, cas « tir impossible = échec », répartition réglée. | D6 seulement si un ami est à portée, ami tiré au hasard (`actions.js:170-174`). |
| M·A | BLAST peut viser un point ; tous les modèles du rayon sont touchés. SCATTER : direction choisie par l'adversaire. | Point non ciblable, amis touchés seulement à 1″ d'un ennemi touché (`engine.js:647-650`), direction aléatoire. |
| M·B | AUTOMATIC et CLEAVE permettent de changer de cible. | Cible unique. |

Mots-clés sans effet codé : SHOTGUN, PISTOL en mêlée, SKIRMISHER, GOLEM, FUMBLE, IMPERVIOUS, HELD, BLESSED(X).

Textes d'aide à corriger (D) : `ui.js:1545-1555`, `KW_TEXT` (`data.js:65-72`), `UNIT_RULE_HELP` et `STATE_RULE_HELP` (`unitpanel.js:11-39`).

### 3.2 Battlekit générique (annexe A2)

| | Objet | v1.1 | Outil |
|---|---|---|---|
| F | Armes PISTOL | Tir à 1″ pendant un Fight. | Mot-clé présent mais jamais lu (`data.js:8-10`). |
| F | Armes SHOTGUN | Longue portée : −1 dé de **blessure**. | −1 dé au toucher (`engine.js:499`) ; `KWMAP` ignore le mot-clé. |
| F | Submachine Gun | *Quick Bursts* : deux Shoot par activation. | Absent. |
| F | Anti-Tank Hammer | +1 dé de blessure, *Dangerous*. | Manquants (`weapons2.js:42`). |
| M | Grenades | FUMBLE sur les quatre ; *Liquid Fire* (Incendiary, Molotov). | Absents. |
| M | Divers | *Bull's Eye* (Sniper), *Silent*, *Tungsten shot*, *Unwieldy* (Flail), IMPERVIOUS (Holy Icon Shield), *Deadly Embrace* (Tormentor Chain). | Non appliqués. |
| M | Équipement | Troop Flag, Holy Relic, Field Shrine, Dum-Dum, Infernal Brand, Mountaineer Kit. | Achetables mais sans effet. Tracer Bullets totalement absent. |
| f | Simplifiés | Munitions AP / incendiaires (exclusions d'armes), Martyrdom Pills (*Risky Dose*, limite 32 mm), Talisman. | Versions simplifiées. |

### 3.3 Création de bande (annexe A2)

Conforme : 700 ducats, 6 élites, LIMIT, « X only », Bayonet Lug, une armure / un bouclier / un type de grenade, pas de doublon d'équipement.

| | Écart | Outil |
|---|---|---|
| M | Bouclier + arme à distance à 2 mains interdit sauf Shield Combo des deux objets. | `roster.js:99` ne teste que `melee1` et seulement l'arme. |
| M | Bouclier + deux pistolets ou deux armes de mêlée interdit. | Accepté. |
| M | Une arme de mêlée à 2 mains exclut une autre arme de mêlée. | `alternativeMelee` l'autorise. |
| f | La baïonnette ne prend pas d'emplacement de mêlée. | Elle en prend un. |
| f | HELD, Headgear ; décompte HEAVY sur toutes les armes ; STRONG + CUMBERSOME + bouclier. | Non validés ou partiels. |
| f | Limite de gloire. | `GLORY_LIMIT = 0` vaut « illimité ». |

### 3.4 Scénarios (annexe A3)

Correspondance :

| v1.1 | Outil |
|---|---|
| I Claim No Man's Land | `claim` (nommé « Claim the Battlefield » dans `online.js`) |
| IV Trench Warfare | `trench`, codé mais désactivé (`scenario.js:17`) |
| V Armoured Train | `train` |
| VII Supply Raid | `supply` |
| X Don't Breathe | `breathe` |
| II Hunt for Heroes, III Relic Hunt, VI Dragon Hunt, VIII From Below, IX Fields of Glory, XI The High Ground, XII Great War | absents |
| — | `skirmish` (maison, proche de Great War), `looters` (maison) |

Règles communes

| | Écart | Outil |
|---|---|---|
| F·A | Chaque Haut Fait ne s'accomplit **qu'une fois**, par le premier joueur. | Enregistrés par camp partout (`scenario.js:350-357`, `train.js:19-26`, `supply.js:111-120`, `breathe.js:11-14`). |
| M·A | Infiltrateurs en « déploiement normal » : zone + 6″. | Mot-clé supprimé pour Claim et Train (`ui.js:399`). |

Par scénario

| Scénario | Écarts |
|---|---|
| Claim | *Sniper* et *Cast Them Down* ne sont pas dans la liste v1.1 ; *Bloodletting* ignore le 6e marqueur d'infection ; contrôle compté à 1″ au lieu de « sur/dans ». |
| Train | *Hold Your Ground* en trop ; *Meat-Grinder* à 3 éliminations (v1.1 : 1) ; *No Stone Left Unturned* par camp (v1.1 : même modèle) ; porteur sans coût d'action ; sortie par n'importe quel bord et automatique ; remblais 19″ et talus difficiles (v1.1 : 20″, ouverts). |
| Supply Raid | *Daring Raid* sans la condition « à 1″ d'un ennemi » ; *Rampage* par camp ; *Save the Supplies* à 4 (v1.1 : 3) ; marqueurs non tenus à 6″ des bords latéraux. |
| Don't Breathe | Bandes 12/12/12 (v1.1 : attaquant 10″, mines 20″, défenseur 18″) ; mines SHRAPNEL (v1.1 : GAS) ; tranchées de 1,8″ (v1.1 : 4″) ; seuil défenseur 8″ (v1.1 : 6″). |
| Trench Warfare | Fin aléatoire tour 4/5 (v1.1 : 5/6) ; 4 leurres (v1.1 : 6) ; zone défenseur 6″ (v1.1 : 12″) ; pas de choix « moitié des modèles ». |

### 3.5 Objets de gloire et campagne (annexe A4)

L'outil n'a aucun système de campagne. Il propose seulement les objets à coût en gloire, les mercenaires et les pouvoirs goétiques, librement, alors qu'en v1.1 les objets de gloire ne s'obtiennent qu'en campagne, après exploration.

| | Objet | v1.1 | Outil |
|---|---|---|---|
| € | Book of Battle Prayers | 4 | 7 |
| € | Great Banner | 6 | 12 |
| € | Smokescreen | 4 | 5 |
| € | Mobile Sultanate Grand Cannon | 8 | 10 |
| € | Armour of the Fly | 8 | 7 |
| S | RPG | 36″, +1 dé de blessure, Ignore Armour, Reload | 24″, sans ces bonus (`items2.js:210`) |
| S | Masterwork Jezzail | sans bonus de blessure | `injD:1` en trop (`weapons2.js:20`) |
| S | Holy Grenade, Demonic Aura Grenade | Ignore Cover / Long Range, doublement du sang, FUMBLE | incomplets (`weapons2.js:37`) |
| A | Cruel Helmet | lié à l'action *Torture* : +1 Péché ; Negate Shrapnel | toute attaque donne +1 sang (`engine.js:620`) |
| B | Ducal Winged Armour | exige Battlefield Title ou Knighthood ; *Standfast* | sans restriction ni effet |
| B | Great Banner | effet d'aura | drapeau posé mais jamais lu (`items2.js:23`) |
| — | Nouveaux objets | Armoured Sanctum, Trenchant Galero, Writ of Absolution, Altar of Torment | absents |
| — | Trench Dog Ownership (5 objets) | devient un seul *Trench Companion* (1 à 3 gloire, 5 options) | ancien découpage |

Contenu de campagne non couvert : 10 patrons, 12 parties et points de victoire, seuils de bande 700→1800, trauma, promotions et expérience, 4 tables de compétences, renforts, exploration (3 tables), quartermaster.

### 3.6 New Antioch, Prusse, Red Brigade (annexe A5)

| | Élément | v1.1 | Outil |
|---|---|---|---|
| F·€ | Machine Gun (toutes variantes) | 40 | 50 |
| F·S | Combat Engineer | Tir +1, Mêlée +0 | Tir +0, Mêlée +1 (7 listes) |
| F·A | Alba — *Highland Strength* | Seul le Lieutenant est STRONG ; les Shock Troopers ont *Reiver Legacy* à la place d'*Assault Drill* | Shock Troopers STRONG, *Assault Drill* conservé |
| F·A | Abyssinia — Holy Warrior | Perd *God is With Us!* ; règle renommée *Guardians of Lalibela* | Capacité conservée |
| M·€ | Incendiary Grenades | 10 (mais 15 dans le PDF Prusse) | 15 |
| M·A | Heavy Ballistic Shield | Réservé à la Machine Armour ; mot-clé COVER | Sans restriction, COVER non simulé |
| M | Prusse | Renommée « Free State of Prussia » ; profils Hauptmann, Feldkaplan, Prussian Yeomen, Stosstruppen ; Sniper Rifle limite 2 ; 2 règles au lieu de 9 | Ancien nom, limite 3 |
| M | Red Brigade — *Loyal Hound* | 2 Fireteams supplémentaires ; 5 ducats pour le chien **et** son binôme ; chiens sans mot-clé NEW ANTIOCH | Plafond 2 Fireteams, seul le chien paie |
| M | Bugs probables | Yeoman des Papal States garde l'amélioration Infiltrator (`comp2.txt:1255`) ; chiens Red Brigade sans accès aux grenades (`factions.js:70`) | à vérifier en jeu |

Capacités affichées mais non simulées : *Standfast*, Ballistic Box Armour, *Assault Drill*, *Battlefield Demolition*, *Finish the Fallen*, *Melt Armour*, *Bypass Shield*, *Rampant Charge*, *Strength through Pain*, Atonement Bell.

### 3.7 Pèlerins, Procession, Sultanat (annexe A6)

Coûts

| Élément | v1.1 | Outil |
|---|---|---|
| War Prophet | 90 | 80 |
| Stigmatic Nun | 60 | 50 |
| Martyrdom Device | 25 (Minenhelm +10) | 35 |
| Communicant (Cavalcade) | 5 gloire | 3 |
| Yüzbaşı / Silahdar | 75 | 70 |
| Brazen Bull | 115 | 100 |
| Machine Gun (Sultanat) | 40 | 50 |
| Alaybozan | 10 | 9 |
| Halberd-Gun | 30, limite 2, +1 dé de blessure, HEAVY | 20 |
| Hallucinogen Disguise | 10 | 20 |
| Incendiary Grenades | 10 | 15 |

Règles

| | Élément | v1.1 | Outil |
|---|---|---|---|
| F·A | *Blood of the Lamb* | Ne donne plus TOUGH au Castigator | Donne TOUGH (`pilgrims.js:37`) |
| F·A | Martyrdom Device | Ligne de vue requise, SHRAPNEL | Non conforme (`pilgrims.js:335-336`) |
| M·A | *Sandstorm* | 12″ | 24″ (`engine.js:190`) |
| M·S | Grand Cannon | +2 au modificateur de blessure, 1 main | +2 dés, 2 mains (`weapons2.js:29`) |
| M·A | Janissary | Perd *Counter-Charge*, gagne *Mehterân* | Ancienne capacité |
| M·A | Anqā Guard, Explosive Charges | Silahdar et Sappers | Silahdar seul (`iron.js:36`) |
| M·A | Iron Wall Kalkan | Réservé au Brazen Bull | Sans restriction |
| M·A | Lazarist Prophet | Obligatoire | 0-1 |
| M·S | Bonus manquants | Catherine Wheel +1 dé, Bonebreaker +1 dé de blessure, M.U.R.A.D. +1 dé, Whip of God −1 dé de blessure optionnel, Minenhelm Slam annule le −1 dé (`pilgrims.js:175`) | absents |

Nouveautés : *Path of Righteousness* (Castigator), Great Flail/Scourge, *Hyssop Weave* et Nonne STRONG (Cavalcade), *Living Battering Ram* (Brazen Bull), *Janissary Veteran* et mots-clés LIMITED POTENTIAL / UNPROMOTABLE / NEGATE SHRAPNEL / STRONG du Yüzbaşı.

Supprimé ou renommé : la variante « Procession of the Sacred Affliction » des Trench Pilgrims n'existe plus ; l'unité Golem (House of Wisdom) et *Symphony of Slaughter* ont disparu ; « Fidai of Alamut » devient « Assassins of Alamut » ; Medicine → School of Medicine ; Geography → Geometry.

La plupart des capacités de profil du Sultanat (*Mubarizun*, *Time Slip*, *Counter-Charge*, *Trample*…) n'ont aucune simulation dans le code.

### 3.8 Hérétiques et Graal noir (annexe A7)

| | Élément | v1.1 | Outil |
|---|---|---|---|
| F·€ | Machine Gun (Heretic Legion) | 40 (50 chez les Naval Raiders) | 50 |
| M·€ | Incendiary Grenades | 10 | 15 |
| M·€ | Tarnished Armour | 50 | 25 |
| M·€ | Broken Crown / Bereaved | 20 / 35 | 25 / 30 |
| F·S | Amalgam | 150 ; 5″, mêlée +1, armure −1, sans STRONG ; *Gluttonous Arsenal* fixe (Automatic 3, Cleave 3), *Absorb*, *Curse on Creation* | 140, ancien profil « six bras », Machine Gun « Amalgam only » |
| F·B | Grail Thralls | *Grail Strains* (Bolgias Gut 10, Leech Grip 7, Tapeworm Throng 10) ; *Hellfly Host* remplace l'unité Fly Thrall | absents |
| M·A | Artillery Witch | 0-1 (2e si seuil ≥ 1000) ; Infernal Bomb à 1 main ; Gas Bomb −1 dé de blessure | 0-2, 2 mains, sans malus |
| M·S | War Wolf | *Chainsaw Mouth* +1 dé et +1 dé de blessure ; *Shredding Claws* +1 dé de blessure | « Chain Maw » sans bonus |
| M·A | Sarcophagus Mine | *Trigger* détone sans jet | Jet risqué +1 dé (`extras.js:191`) |
| M | Naval Raiders | Hull Drill et Hellbound Soul Contract accessibles à leur profil | Inaccessibles à cause du filtre par nom (`roster.js:31-35`) |
| M | Great Hunger (1.0.2) | Restrictions par profil des Strains ; Devouring Jaws 2 **gloire** ; Vomitus 40 ducats avec ses mots-clés ; rangs Butcher King et Knight Companion | Non appliquées, 2 ducats, gratuit, absents |

Renommages : Dirge of the **Lost** Hegemon, Grail Hounds (socle 30×60), Wretched of the Legions, Chorister, War Wolf. La variante « Raiding Party » n'existe plus (l'outil la masque déjà, reste à purger le scrape).

Capacités affichées mais non simulées : *Overwhelming Horde*, *Gluttonous Horde*, *Beelzebub's Touch*, *Crushing Blows*, *Pestilent*, *Gnashing and Tearing*, *Plague-Ridden Flesh*, *Maddening Buzzing*, *Price of Greed*, *Fade*, *Harrowing Assault*, *Target of Wrath*.

### 3.9 Cour du Serpent à sept têtes (annexe A8)

Règles communes

| | Élément | v1.1 | Outil |
|---|---|---|---|
| F·A | Paiement des sorts goétiques | Uniquement en marqueurs de Péché retirés à des DEMONIC amis | Accepte aussi le sang (`court.js:83-92`) |
| F·A | Burning Inferno | Inné et gratuit pour le Sorcerer ; AP à 2 Péchés, Ignore Armour à 3 | Pouvoir à 15 ducats ; ni AP ni palier (`court.js:227`) |
| F·B | Praetor — *Beacon of Corruption* | +1 Péché à chaque activation | Absent |
| F·A | Hunter — *Left-Hand Path* | Sort (2) sur Move ou Dash seulement, redéploiement à 24″ max | Exige un contact préalable, autorise Charge/Retraite (`court.js:388-470`) |
| F·€ | Yoke Fiend | 35 | 30 (faction de base) |
| F·A | Yoke Fiend — *Hateful* | Supprimé du profil de base ; chaque trône donne sa propre règle | Charge obligatoire pour tous (`court.js:201-206`) |
| F·B | Yoke Fiend — *Glory Lost* | +1 dé en mêlée à 3 Péchés cumulés | Absent |
| F·S | Desecrated Saint | Mêlée +2 ; *Totemic* (+1 Péché aux DEMONIC activés à 1″) | Mêlée +3, *Totemic* absent |
| F·B | Torture Instrument | Nouvelle action *Torture* sur un ami non DEMONIC | Absente |
| M·€ | Sorcerer | 85 ; option LEADER +5 | 75 (faction de base) |
| M·€ | Fiendbound Gatling Gun / Jaws of Iron | 20 / 5 | Forcés à 25 / 10 (`court.js:35-36`) |

Par trône : chacun remplace *Hateful* par une règle de Yoke Fiend (Greedy, Lustful, Envious, Gluttonous, Wrathful, Slothful), aucune n'est simulée. Autres écarts forts :

| Trône | Écarts |
|---|---|
| Pride | Presque conforme. Manque la restriction de paiement de *Non Pavebo*. |
| Greed | *Greedy Hearts* devient un sort (coût 1) qui déplace jusqu'à 6 marqueurs. |
| Lust | *Forbidden Pleasures* : 3 sang **et** 3 Péchés. |
| Envy | *What is Yours is Mine* : 10 ducats, sort 1-3 ; règle des Hell Knights 2-5 (+1 Péché au moins pourvu, +1 dé à 3 Péchés). |
| Gluttony | Sin Eater à 140 partage le 0-3 avec les Hell Knights (l'outil en permet 6). |
| Wrath | Pit Locusts : FIRE remplace SHRAPNEL, *Hellfire Spit* ; Saint *Seething Heat*. |
| Sloth | Hell Knight *Witch Knight* (+1 pouvoir, tir +1) ; Saint *Soporific Smog*. |

### 3.10 Mercenaires (annexe A8)

Aucun nouveau mercenaire. Les dix du compendium existent dans l'outil.

| Mercenaire | Écarts |
|---|---|
| Witchburner | 6 gloire (outil 5) ; mêlée +2 (outil +1) ; mots-clés FEAR, TOUGH, NEGATE FIRE, NEGATE DIFFICULT TERRAIN ; *Divine Judgement* devient une attaque à distance 18″. |
| Observer | 5 gloire (outil 3) ; *Spear of the Synod* à 1 main avec CLEAVE 2 ; *Lightning Speed* supprimé. |
| Scripture Guardian | Tir +2 (outil 0) ; *Vengeful Scripture* devient une arme. |
| Mamluk Faris | Trois options d'armement au lieu du kit fixe ; mot-clé IGNORE OFF-HAND WEAPON. |
| Goetic Warlock | *Necrotic Gaze* (double le sang), *Goetic Portal* (sort coût 2, sans jet), *Goetic Magick* (mode de paiement) ; « Negate Fire » en trop. |
| Sin Eater | Tenderiser Maul : +1 modificateur, HEAVY, *Crushing Blow* ou *Swinging Blow* ; *Devour the Guilty* et *Purge* n'ont aucune simulation. |
| Mendelist Ammo Monk | *Bullet of the Guided Path* : Ignore Cover et Ignore Long Range (outil : +1 dé). |
| Communicant Anti-Tank Hunter | Kit de l'outil avec une Trench Club en trop, qui bloque *Iron Fists*. |
| Sister of Saint Cosmas, Combat Biologist | Données conformes. |

### 3.11 Problèmes de structure révélés par l'audit

Ces points ne sont pas des changements de règle, mais ils conditionnent toute la mise à jour :

1. **Textes tronqués** : les lignes `R|` et `U|` du scrape coupent les règles à ~150 caractères.
2. **Armureries en double** : chaque armurerie de `comp2.txt` contient une seconde liste partielle aux coûts divergents (ex. Incendiary Grenades 15 puis 10).
3. **Format `A|` trop pauvre** : il ne porte que les mots-clés de `KWMAP`. Les bonus chiffrés (+1 dé, +1 dé de blessure, +N modificateur, CLEAVE) sont perdus pour toutes les armes de faction.
4. **`KWMAP` incomplet** (`factions.js:14-27`) : Shotgun, Fumble, Impervious, Held, Skirmisher, Headgear sont ignorés à l'import.
5. **Capacités affichées mais inertes** : seules celles de `ABIL_CODE` et des fichiers de faction sont simulées ; le joueur ne voit pas la différence.
6. **Filtre « X only » par nom** (`roster.js:31-35`) : casse dès qu'un profil est renommé (Prusse, Naval Raiders).
7. `tools/verify-rules.js` rapporte déjà 581 erreurs structurelles (d'après `docs/WEBRTC.md`) et ne contrôle aucune valeur.

## 4. Plan de mise à jour

Ordre proposé : d'abord ce qui est peu risqué et très visible (données), puis les règles qui changent l'issue des parties, puis les chantiers lourds. Tailles : **S** quelques heures, **M** un à deux jours, **L** plusieurs jours, **XL** une semaine ou plus.

### Étape 0 — Socle de données (M) — fait

Réalisé (non commité) :

- **Version des règles** : `RULES_VERSION` dans `data.js` (`1.0-tc.2`, édition 1.0). Enregistrée dans les sauvegardes ; une sauvegarde d'une autre édition affiche un avertissement avant chargement. Échangée à la connexion en ligne : des versions différentes interrompent la connexion avec un message.
- **Doublons d'armurerie** fusionnés au chargement (`dedupeArmoury`, `factions.js`) : même objet et même restriction → la ligne la plus récente remplace l'ancienne. 560 lignes fusionnées ; seules 21 changent une valeur : Incendiary Grenades passent de 15 à 10 dans 19 armureries (valeur v1.1), Malebranche Sword et Serpent Assault Gun dans la Cour (déjà forcés par `court.js`).
- **Restrictions « X only »** : `profileMatches` (`roster.js`) remplace le filtre par préfixe : nom exact au singulier ou au pluriel, alias de profils renommés (`PROFILE_ALIASES`), mot-clé, puis préfixe comme avant. Les restrictions sans profil passent de 39 à 17, toutes légitimes (profil absent de la variante). Accès rétablis : Hull Drill et Tartarus Claws (Abyssal Commando), Hellbound Soul Contract (Heretic Raider), Reinforced Armour (Anointed Heretic Raiders), armures d'Alba et d'Abyssinie (Highland Lieutenant, Mechanized Infantry).
- **Mots-clés** : `KWMAP` porte désormais SHOTGUN, HELD, IMPERVIOUS, DEPLOYABLE, COVER, FUMBLE, SKIRMISHER, CONSUMABLE (texte d'aide « effet non simulé »). Les armes sans profil propre acceptent des modificateurs chiffrés dans leurs mots-clés : `Dice:1`, `Injury Dice:1` (ou `-1`), `Injury Modifier:2`, `Cleave:2`, `Automatic:3`, `Blast:2` — sans signe « + », qui sépare les mots-clés.
- **Contrôles** : `tools/rules-checks.js`, partagé par `tools/verify-rules.js` (Node) et `tools/rules-check.html` (navigateur, avec les correctifs de faction). Il ajoute aux contrôles structurels : offres dupliquées, restrictions sans profil, mots-clés déclarés mais absents du profil d'arme, et comparaison avec `tools/rules-reference.js` (21 valeurs v1.1 relues dans les PDF ; 7 écarts restants, à corriger à l'étape 1).
- Le choix de la source de vérité reste à faire : pour les armes ayant un profil dans `data.js` / `weapons2.js`, c'est là qu'il se corrige ; les mots-clés du scrape ne sont qu'un signal de contrôle.
- Node.js n'est pas installé sur cette machine : `tools/verify-rules.js` n'a pas été exécuté ; la page navigateur l'a été (0 erreur).

Plan d'origine :


- Choisir la source de vérité. Recommandation : les PDF officiels, saisis dans `scrape/` à la main. Le site trench-companion n'est pas garanti à jour et son scrape tronque les textes.
- Étendre le format `A|` (ou ajouter un fichier `scrape/weapons-v11.txt`) pour porter dés d'attaque, dés de blessure, modificateur, CLEAVE, AUTOMATIC n, BLAST n.
- Compléter `KWMAP` et dédoublonner les armureries dans `build.js`.
- Remplacer le filtre « X only » par des identifiants de profil.
- Ajouter à `tools/verify-rules.js` une table de référence coût / profil par faction, pour que chaque étape suivante soit vérifiable. Installer Node.js.
- Prévoir un numéro de version de règles dans les sauvegardes (`persistence.js`) et dans la poignée de main en ligne (`online.js`), pour refuser proprement une partie 1.0 contre un hôte 1.1.

### Étape 1 — Données de faction (M à L) — fait

Réalisé (non commité) : 185 éditions de données relues dans les PDF, par quatre relevés indépendants, puis validées automatiquement (texte d'origine exact, aucun conflit entre relevés). `RULES_VERSION` passe à `1.1-tc.1`, édition 1.1.

- **Fichiers modifiés** : `scrape/comp2.txt`, `extra.txt`, `merc.txt` et `court3.txt`, puis `compendium.js` régénéré. Côté code : `data.js` et `weapons2.js` (profils d'arme), `items2.js` (Vomitus, RPG), `court.js` (prix forcés 20 / 5), `iron.js` (Anqā Guard et Explosive Charges ouverts aux Sappers), `extras.js` (Gas Bomb à 1 main), `pilgrims.js` (TOUGH de Blood of the Lamb retiré) et `engine.js` (Sandstorm 12″).
- **New Antioch** : Machine Gun 40 dans toutes les variantes, Combat Engineer tir +1 / mêlée +0, Heavy Ballistic Shield restreint, Sniper Rifle de Prusse limite 2, STRONG retiré aux Highland Shocktroopers, God is With Us! retiré au Holy Warrior, Infiltrator retiré au Yeoman papal.
- **Pèlerins et Sultanat** :
  - War Prophet 90, Stigmatic Nun 60, Martyrdom Device 25, Communicant 5 gloire, Lazarist Prophet obligatoire ;
  - Anchorite : bonus de la Catherine Wheel et de la Bonebreaker Mace, NEGATE SHRAPNEL ;
  - Yüzbaşı et Silahdar 75, Brazen Bull 115, Machine Gun 40, Alaybozan 10, Halberd-Gun 30 limite 2, Incendiary 10, Iron Wall Kalkan réservé au Brazen Bull ;
  - Grand Cannon, M.U.R.A.D. et Flame Cannon corrigés.
- **Hérétiques et Graal** : Machine Gun 40 (50 chez les Naval Raiders, comme dans leur PDF), Tarnished Armour 50, Artillery Witch 0-1, bonus des armes du War Wolf, Bombe et Mine infernales à 1 main, Amalgam 150 (5″, +1 mêlée, -1 armure, sans STRONG), Broken Crown 20, Bereaved 35.
- **Cour** :
  - Sorcerer 85, Yoke Fiend 35, Desecrated Saint mêlée +2 ;
  - Jaws of Iron -1 dé de blessure, Hell Knight de Sloth tir +1 ;
  - bonus des armes de variantes, Esau's Bargain 5, Iscariot's Rope 2.
- **Mercenaires** : Witchburner 6 gloire (mêlée +2, mots-clés v1.1), Observer 5, Scripture Guardian tir +2, NEGATE FIRE retiré au Goetic Warlock, kit de l'Anti-Tank Hunter, Tenderiser Maul.
- **Gloire** : Book of Battle Prayers 4, Great Banner 6, Smokescreen 4, Mobile Grand Cannon 8, Armour of the Fly 8, RPG, Masterwork Jezzail, Holy Grenade et Demonic Aura Grenade.
- **Mots-clés** : LIMITED POTENTIAL, UNPROMOTABLE, IGNORE OFF-HAND WEAPON, SHOTGUN et HELD ajoutés aux profils concernés (affichage ; la campagne ne les lit pas encore).
- **Compositions par défaut** : neuf d'entre elles dépassaient 700 ducats après les hausses de coût et ont été allégées d'un équipement ou d'un modèle secondaire. La composition papale totalise 11 de gloire, avec la Witchburner à 6. Les totaux attendus de `tools/preset-check.html` sont mis à jour.
- **Contrôle** : `tools/rules-reference.js` passe de 21 à 59 valeurs officielles. `tools/rules-check.html` donne 0 erreur et 0 écart. Ses 19 avertissements sont des restrictions qui visent un profil absent de la variante, ce qui est légitime. Les cinq pages de test passent et une partie par défaut se lance sans erreur.
- **Sans Node** : `python3 tools/build.py` régénère `compendium.js` à l'identique de `node build.js`.
- **Reporté** (renommages, suppressions, nouveautés, effets à coder, valeurs contradictoires entre PDF) : voir [A9](annexes/A9-etape1-reporte.md). Les renommages officiels (Prusse, profils) n'ont pas été faits : ils casseraient les sauvegardes et les alias de restriction, et relèvent de l'étape 7.

Plan d'origine :


Tout ce qui est marqué € ou S aux sections 3.5 à 3.10 : coûts, profils, limites, restrictions, renommages, suppressions. Aucune logique de jeu touchée.

- New Antioch et variantes : Machine Gun, Combat Engineer, Incendiary, Prusse renommée.
- Pèlerins et Sultanat : les 11 coûts, Halberd-Gun, Grand Cannon, restrictions, renommages.
- Hérétiques et Graal noir : coûts, Amalgam (profil), War Wolf, Artillery Witch 0-1, renommages.
- Cour : Yoke Fiend 35, Sorcerer 85, Saint +2, retrait des prix forcés `court.js:35-36`.
- Mercenaires : coûts, profils, mots-clés.
- Objets de gloire : 5 coûts, RPG, Masterwork Jezzail, grenades.

### Étape 2 — Règles de base à fort impact (L) — fait

Réalisé (non commité ; `RULES_VERSION` passe à `1.1-tc.2`). Les numéros renvoient à l'annexe A1.

- **Moral (T2, T3)** : une bande Ébranlée n'a plus de jets risqués ; l'exception Philosophy, devenue sans objet, est retirée. Après un test raté, un joueur humain peut sonner la retraite : la bande fuit et perd au lieu de devenir Ébranlée.
- **Initiative (T1)** : seuls les modèles debout sont comptés.
- **Sang (J1, J2)** :
  - l'adversaire peut dépenser les marqueurs de sang du modèle à **chaque** jet de réussite (Dash, actions spéciales, terrain…), sans plafond ;
  - la question va à l'adversaire, ce qui corrige le destinataire en ligne ;
  - l'IA garde son sang pour les blessures, sauf sur un jet risqué.
- **Bénédictions (J3, J4)** : plus de plafond de 3 par jet ; maximum 6 par modèle, via la fonction `gainBless` qui remplace tous les gains.
- **Bloodbath (B1-B3)** : 3D6 additionnés, 4D6 avec Deadly. Les dés et modificateurs de blessure s'appliquent, et le défenseur peut dépenser ses bénédictions. Le coût minimum est de 2.
- **Plafond d'armure (B4)** : le malus total, après tous les +/-, est plafonné à -3 ; Armour Piercing s'applique sur l'armure brute.
- **Terrain dangereux (M3)** : jet risqué en y entrant **ou en y étant activé**. L'échec donne un jet de blessure, puis la fin de l'activation ; l'annulation de la sélection est alors impossible.
- **Frappes gratuites (M6)** : `freeStrike` choisit l'arme (choix de l'IA ou question au joueur), applique Cleave, et un ennemi à terre frappe aussi (-1D).
- **Tir dans une mêlée (S2)** : D6 dès qu'un ami du tireur est à 1″ de la cible. Sur 1-3, le tireur choisit un de ces amis, en vue et à portée ; sinon, l'attaque est ratée. Le test est refait à chaque tir d'une rafale.
- **Automatic et Cleave (S3, C2)** : chaque tir peut changer de cible (ennemi à 6″ de la première), et chaque attaque Cleave aussi (ennemi au contact). Le joueur choisit ; l'IA garde sa cible.
- **Blast (S7)** : tous les modèles du rayon et en vue du point d'impact sont touchés, amis compris, ainsi que les amis à 1″ d'un ennemi touché.
- **Scatter (S8)** : l'adversaire choisit la direction parmi 8 ; sans ligne de vue entre le nouveau point et la cible, l'attaque est ratée.
- **Relèvement (M8)** : le bonus de charge est divisé par 2 sans arrondi.
- **Textes d'aide** : D1-D3 et D5-D9 (aide des règles, mots-clés, état et profil d'unité).
- **Tests** : nouvelle page `tools/core-rules-check.html` (19 contrôles). Les 5 autres pages passent, et une partie IA contre IA va jusqu'au bout sans erreur (Bloodbath observé en jeu).
- **Non faits, à reprendre plus tard** :
  - viser un **point** vide avec Blast : tout le pipeline d'attaque suppose une figurine ciblée ;
  - frappes gratuites sur les **déplacements forcés** (Puppet Master, chaîne) ;
  - jet de terrain dangereux des **volants** à l'arrivée (M11) ;
  - dépense de sang adverse sur la blessure due au terrain dangereux (blessure sans attaquant) ;
  - J5, actions imposées hors activation sans marqueurs.
- **Constat hors étape** : la bannière de test de moral attend un clic même quand l'IA joue les deux camps.

Plan d'origine :


Dans cet ordre, chacune isolée et testable :

1. Shaken sans jets risqués (retirer aussi l'exception Philosophy).
2. Bloodbath conforme (modificateurs appliqués, DEADLY, coût minimum 2).
3. Dépense de sang sur tout jet, sans plafond, décidée par l'adversaire ; plafonds des bénédictions.
4. Initiative sans les modèles à terre.
5. Terrain dangereux, *free strikes*, tir dans une mêlée.
6. BLAST sur un point et SCATTER au choix adverse ; changement de cible AUTOMATIC / CLEAVE.
7. Plafond d'armure, bonus de charge, *Sounding the Retreat*.
8. Textes d'aide (`ui.js`, `data.js`, `unitpanel.js`).

Mettre à jour `ai-tactics.js` en même temps : l'IA dépense sang et bénédictions selon les anciens plafonds.

### Étape 3 — Mots-clés et objets génériques, validation du roster (M) — fait

Réalisé (`RULES_VERSION` 1.1-tc.3) :

- **Mots-clés** (`engine.js`, `actions.js`) :
  - SHOTGUN : à longue portée, -1 dé de blessure au lieu de -1 dé de succès ;
  - PISTOL : en combat ou en frappe gratuite, un tir unique sur l'ennemi au contact à la place d'une attaque de mêlée (l'IA ne l'utilise que sans arme de mêlée) ;
  - FUMBLE (grenades frag, gaz, incendiaire, Molotov, Holy) : un jet de 2 ou moins touche le lanceur ;
  - IMPERVIOUS : le malus de l'armure ou du bouclier concerné reste face à Ignore Armour ;
  - SKIRMISHER : esquive de D3″ avant la charge, en ligne droite à l'opposé du chargeur (simplification), toujours acceptée par l'IA ;
  - BLOCK : porté par le modèle, une arme ou un objet ;
  - les mots-clés des objets d'armurerie sont désormais conservés (`factions.js`, `it.kw`).
- **Armes** :
  - Submachine Gun : Quick Bursts (un second Shoot si les deux utilisent le SMG) ;
  - Anti-Tank Hammer : +1 dé de blessure, Dangerous (1 marqueur de sang au porteur quand il touche) ;
  - Sniper : Bull's Eye ; Incendiary et Molotov : Liquid Fire (un critique ignore l'armure) ;
  - Heavy Shotgun : Tungsten Shot (+1 dé de blessure à courte portée) ;
  - Flail : Unwieldy (pas de +1D en main faible) ;
  - Tormentor Chain : Deadly Embrace (pas de retraite), cible de plus de 40 mm non tirée, 1 seul marqueur pour NEGATE SHRAPNEL.
- **Équipements** :
  - Troop Flag et bannières LEADER : comptent comme chef pour le moral ;
  - BLESSED (X) et Holy Relic : bénédictions reçues au déploiement ;
  - Infernal Brand : NEGATE FIRE ;
  - Dum-Dum Bullets : CRITICAL sur les armes à distance compatibles (pas BLAST, FIRE, GAS, SHRAPNEL) ;
  - Martyrdom Pills : Risky Dose (Bloodbath à 1 marqueur de moins), socle de 32 mm au plus ;
  - Field Shrine, Mountaineer Kit et Tracer Bullets : marqués « effet manuel » dans la composition.
- **Composition** (`roster.js`) :
  - bouclier : refusé avec une arme à 2 mains sans Shield Combo, mêlée ou distance, avec 2 armes à distance, avec 2 armes de mêlée (la baïonnette n'en est pas une) ;
  - une arme de mêlée à 2 mains exclut une seconde arme de mêlée ; STRONG ne rend pas une arme CUMBERSOME utilisable à 1 main ;
  - HEAVY compte aussi la 2ᵉ arme à distance et la 3ᵉ arme de mêlée ;
  - HELD : avec un objet tenu, une seule arme à 1 main ou un bouclier, jamais d'arme à 2 mains (grenades permises) ;
  - limite de gloire inchangée (0 = illimitée) ;
  - compositions par défaut Corpse Guard et Lazarist Castigator corrigées (seconde arme de mêlée retirée).
- **Tests** : `tools/core-rules-check.html` passe à 35 contrôles ; `preset-check` adapté (bouclier + 2 armes refusé). Toutes les pages passent ; partie IA contre IA jouée sans erreur jusqu'au tour 3.
- **Reporté** : choix de l'arme pour Dum-Dum (appliqué à toutes), direction libre de l'esquive Skirmisher, effets de Field Shrine / Mountaineer Kit / Tracer Bullets.

Plan d'origine :

- SHOTGUN, PISTOL en mêlée, FUMBLE, IMPERVIOUS, SKIRMISHER, HELD.
- Submachine Gun, Anti-Tank Hammer, Sniper, Heavy Shotgun, Flail, Tormentor Chain.
- Équipements inertes : leur donner un effet ou les marquer « effet manuel » dans l'interface.
- `roster.js` : boucliers et mains, baïonnette, décompte HEAVY, limite de gloire.

### Étape 4 — Scénarios existants (M) — fait

Réalisé (`RULES_VERSION` 1.1-tc.4) :

- **Hauts Faits uniques** : chaque Haut Fait ne s'accomplit qu'une fois par partie, par la première bande (`deedTaken` dans `scenario.js`, appliqué à Claim, Train, Supply Raid, Don't Breathe et Trench Warfare). The Looters (maison) garde son registre par bande.
- **Infiltrateurs** en Claim et Armoured Train : déploiement normal, dans la zone ou jusqu'à 6″ en dehors (`u.infNormal`), au lieu de la suppression du mot-clé.
- **Claim No Man's Land** :
  - *Sniper* et *Cast Them Down* retirés (et la déclaration manuelle de chute) ;
  - *Bloodletting* compte aussi le 6ᵉ marqueur d'infection ;
  - contrôle : majorité des modèles sur ou dans la ruine (socle qui touche son emprise), égalité = personne ; l'IA suit la même règle ;
  - renommé « Claim No Man's Land » partout (`online.js`, `LISEZMOI.txt`, `docs/WEBRTC.md`).
- **Armoured Train** :
  - *Hold Your Ground* retiré ; *Meat-Grinder* à une élimination ; *No Stone Left Unturned* par un même modèle ; *King of the Hill* sur 3 activations consécutives ;
  - porteur de caisse : seulement Move, Retreat, Drop Crate (action qui termine l'activation, éventuellement vers un ami à 1″, impossible au contact) et Escape ; plus de destruction ni de pillage de la caisse portée, plus d'actions gratuites en fin d'activation ;
  - Escape : action volontaire, seulement par un bord du plateau situé dans une zone de déploiement (IA comprise ; l'IA lâche la caisse quand l'extraction est hors d'atteinte) ;
  - un modèle échappé compte toujours dans la bande pour le moral ;
  - remblais 12″ × 20″, pont 8″, talus en terrain dégagé.
- **Supply Raid** : *Daring Raid* exige un ennemi à 1″ ; *Rampage* par un même modèle ; *Save the Supplies* à 3 caisses ; caisses à plus de 6″ de tous les bords.
- **Don't Breathe** : zones 10″ / 20″ / 18″, tranchées de 8″ × 4″ (disposition de repli réorganisée dans la zone de 18″), mines GAS au lieu de SHRAPNEL, seuil de 6″ pour le défenseur.
- **Trench Warfare** (toujours désactivé) : jet de fin au tour 5 puis tour 6, 6 leurres, tranchées de 4″ de large.
- **Tests** : `core-rules-check` passe à 45 contrôles ; `breathe-check` (42), `trench-check`, `scenario-ai-check` et les positions de test mis à jour. Toutes les pages passent ; parties IA contre IA en Don't Breathe et Armoured Train sans erreur.
- **Reporté** :
  - batterie du Train (« +2 INJURY MODIFIER », DEPLOYABLE, limite d'un tir par tour) : sens du mot-clé à confirmer ;
  - Trench Warfare : réactivation (carte illisible : zone défenseur 12″, position des tranchées), choix « moitié des ducats ou moitié des modèles », règle d'attaquant ;
  - ordre des mines déclenchées choisi par le défenseur, Detonate comme action du porteur, renforts sur n'importe quel bord de zone et choix des modèles déployés en Supply Raid ;
  - ordre d'alternance des infiltrateurs, choix de zone par jet d'opposition.

Plan d'origine :

- Hauts Faits uniques (un seul registre partagé au lieu d'un par camp) : touche les quatre scénarios et l'affichage.
- Infiltrateurs à zone + 6″.
- Corrections par scénario de la section 3.4.
- Trench Warfare : corriger puis réactiver, ou le laisser désactivé.
- Renommer « Claim the Battlefield » en « Claim No Man's Land ».

### Étape 5 — Capacités de faction (XL, à découper par faction) — fait en grande partie

Réalisé (`RULES_VERSION` 1.1-tc.5) :

- **New Antioch** :
  - *Alba* : *Reiver Legacy* remplace *Assault Drill* chez les Shock Troopers (une arme HEAVY de mêlée tolérée, deux armes de mêlée possibles) ;
  - *Red Brigade* : 2 Fireteams « Loyal Hound » en plus, chacune avec exactement un chien portant *Loyal Hound*, et +5 ducats pour son binôme ;
  - *Heavy Ballistic Shield* : réservé à la Machine Armour ou à la Celtic Armour, mot-clé COVER simulé (`u.coverKw` lu par `inCover`) ;
  - *Abyssinia* : déjà conforme (le Holy Warrior n'a plus *God is With Us!*).
- **Hérétiques** :
  - *Sarcophagus Mine* : Trigger sans jet ;
  - deuxième *Artillery Witch* quand le seuil est d'au moins 1000 ducats ;
  - accès aux Naval Raiders déjà conforme.
- **Graal noir** :
  - *Grail Strains* (Bolgias Gut avec action Burst et interruption, Hellfly Host, Leech Grip, Tapeworm Throng) : 1 par Grail Thrall, 2 à 1000 ducats ; Bereaved : Hellfly Host seulement ;
  - *Overwhelming Horde* / *Gluttonous Horde* : +1 dé par autre ami à 3″ (et CRITICAL à mains nues pour les Ravenous) ;
  - *Amalgam* : Gluttonous Arsenal imposé (Mêlée/16″, AUTOMATIC 3, CLEAVE 3, infection en mêlée), sans STRONG, UNPROMOTABLE ; *Absorb*, *Corpulent* (-2 dés), *Trample* (action), *Unstoppable* (pas de frappe gratuite des socles de 32 mm ou moins), *Bombardment Horde* (20) ; Machine Gun « Amalgam only » retiré ;
  - *Great Hunger* : Strains réservées par profil (Hellfly Host aux Ravenous, Papillal Hide aux Ravenous et Hounds…), *Devouring Jaws* à 2 gloire (ELITE), *Unholy Gut* à 40 ducats requis pour Vomitus.
- **Mercenaires** :
  - *Witchburner* : 6 gloire, mêlée +2, ELITE, FEAR, TOUGH, NEGATE FIRE, NEGATE DIFFICULT TERRAIN ; *Divine Judgement* devient une attaque à distance de 18″ sans ligne de vue (FIRE, IGNORE COVER, IGNORE LONG RANGE) dont le Hors de combat devient À terre ; *Elitist* (seuls les ELITE frappent sa retraite) ; *Found Guilty* seulement contre une bande Fallen, aussi pour Divine Judgement ;
  - *Observer* : 5 gloire ; *Scripture Guardian* : tir +2, *Unmaking* doublé sur critique, IGNORE COVER ;
  - *Goetic Warlock* : *Necrotic Gaze* double le sang de la cible (1 si aucun), sans NEGATE FIRE, Flaying Iron Claws à 2 mains INNATE ;
  - *Sin Eater* : *Mulch*, choix entre Swinging Blow et Crushing Blow (+2 au modificateur) ;
  - *Mamluk Faris* : IGNORE OFF-HAND WEAPON ;
  - *Bullet of the Guided Path* : IGNORE COVER et IGNORE LONG RANGE au lieu de +1 dé.
- **Pèlerins et Sultanat** :
  - *Martyrdom Device* : ligne de vue requise, attaque SHRAPNEL ; *Minenhelm Slam* supprime le -1 dé de Feeble Flailing ;
  - *Whip of God* : -1 dé de blessure au choix ;
  - *Blood of the Lamb* (Cavalcade) : une Stigmatic Nun peut prendre STRONG pour 5 ducats ;
  - *Mehterân* remplace *Counter-Charge* (Janissaries, Dervishes, Fāris, Janissary Officers) ; *Janissary Veteran* (+5) pour le Yüzbaşı et le Silahdar ;
  - *Living Battering Ram* (Brazen Bull) après une charge réussie ;
  - *Sandstorm* à 12″ était déjà en place.
- **Cour** :
  - les sorts d'une bande de la Cour se paient uniquement en Péchés (plus de sang) ;
  - *Burning Inferno* inné et gratuit pour le Sorcerer, hors quota de pouvoirs ; ARMOUR PIERCING à 2 Péchés, IGNORE ARMOUR seulement à 3 ;
  - *Beacon of Corruption* (Praetor), *Totemic* (Desecrated Saint), *Glory Lost* (Yoke Fiends) ;
  - *Hateful* retiré : seule l'Iron Curule of Wrath garde la charge obligatoire (*Wrathful*, sans exclusion DEMONIC / BLACK GRAIL) ;
  - action *Torture* (Torture Instrument) à la place de *Torturer* : réussite = +1 Péché, cible À terre sans jet de blessure ;
  - *Left-Hand Path* : seulement pendant un Move ou un Dash, sans contact préalable avec un décor, redéploiement à 24″ au plus ; l'IA ne l'utilise plus ;
  - Gluttony : limite 0-3 partagée entre Hell Knights et Sin Eaters of Gluttony ; Wrath : aiguillons des Pit Locusts à FIRE.
- **Tests** : nouvelle page `tools/faction-rules-check.html` (37 contrôles) ; `preset-check` (Cour à 685 ducats, Great Hunger à 698) et `pride-check` (+1 Péché du Beacon) mis à jour. Toutes les pages passent ; parties IA contre IA Cour contre Graal noir et Sultanat contre Pèlerins sans erreur.
- **Reporté** :
  - Cour : les six règles de Yoke Fiend par trône (Greedy, Lustful, Envious, Gluttonous, Slothful…) et les capacités de Saint par trône, *Relentless*, *Goaded Forth*, *Aura of Sin*, *Blessing of the Serpent Moon* achetable, Sorcerer LEADER, Non Pavebo, Vetiti Voluptas, Omnia Devoranda, coûts des sorts de trône ; refaire `docs/HIGH-CATHEDRA-PRIDE-AUDIT.md` ;
  - Mercenaires : paiement des sorts du Goetic Warlock (*Goetic Magick*) et *Goetic Portal* sans jet, *Disturbing Presence*, *Barbed Embrace* (sang à l'activation), *Devour the Guilty* / *Purge* du Sin Eater, options d'armement du Mamluk Faris, Spear of the Synod, achat d'armes de mêlée du Scripture Guardian, *Dignified Conduct* complet ;
  - Pèlerins : *Path of Righteousness* (dépend d'une règle de Dash forcé absente) ;
  - Graal noir : *Curse on Creation* (campagne), Torrent of Bile et Vile Ferment de Vomitus.

Plan d'origine :

1. **Cour** (L à XL) : paiement en Péchés, Burning Inferno, Beacon of Corruption, Totemic, Glory Lost, action Torture, Left-Hand Path, puis les six règles de Yoke Fiend et les pouvoirs par trône. `docs/HIGH-CATHEDRA-PRIDE-AUDIT.md` est à refaire ensuite.
2. **Mercenaires** (M) : Witchburner, Scripture Guardian, Goetic Warlock, Sin Eater, Mamluk Faris.
3. **Pèlerins et Sultanat** (M) : Blood of the Lamb, Martyrdom Device, Sandstorm, Mehterân, nouveautés.
4. **Graal noir** (M) : Amalgam (capacités), Grail Strains, Great Hunger.
5. **New Antioch** (S à M) : Alba, Abyssinia, Loyal Hound, Heavy Ballistic Shield.
6. **Hérétiques** (S) : Sarcophagus Mine, accès Naval Raiders.

### Étape 6 — Objets de gloire (S à M) — fait en grande partie

Réalisé (`RULES_VERSION` 1.1-tc.6) :

- **Partie de campagne** : nouvelle case à l'écran des bandes (sauvegardée, relancée et transmise en ligne). Décochée par défaut : les objets de gloire de campagne sont alors refusés par la validation. Les mercenaires restent permis, et l'enveloppe de gloire des États pontificaux aussi. Les coûts des objets avaient déjà été corrigés à l'étape 1.
- **Ducal Winged Armour** : exige Battlefield Title ou Knighthood sur le même modèle ; *Standfast* (À terre devient Touche légère) et mot-clé FLYING.
- **Great Banner of New Antioch** : *Rally to the Flag* ; si le porteur est sur la table, même À terre, le test de moral peut être une réussite ou une fuite au choix (l'IA choisit la réussite).
- **Cruel Helmet** : NEGATE SHRAPNEL ; *Gruesome Weight* donne +1 Péché au tortionnaire au tour 1 (action Torture), au lieu de +1 sang sur toute attaque.
- **Demonic Aura Grenade** : *Deadly Light* (sang doublé, souffle sans ligne de vue) à la place de DEADLY. **Holy Grenade** : *Spirit of Vengeance* (+1 dé de blessure contre BLACK GRAIL / DEMONIC).
- **Armour of the Fly** : *Sucked Dry*, attaque supplémentaire à +1 dé après un Fight ; si elle touche, 1 marqueur de sang.
- **Nouveaux objets** :
  - *Trenchant Galero* (Pèlerins, 3) : BLESSED (1), NEGATE FEAR, NEGATE SHRAPNEL, -1 dé contre les BLAST, +1 bénédiction avant un jet SHRAPNEL ;
  - *Writ of Absolution* (Pèlerins, 3) : action *Words of Absolution*, qui fait détoner un Martyrdom Device à 8″ ; *Rhadamanthine Presence* (+1 dé au Dash des prisonniers) ;
  - *Armoured Sanctum* (Pèlerins, 7) et *Altar of Torment* (Cour, 6) : dans les armureries avec leur texte ; leurs effets de décor ne sont pas simulés.
- **Tests** : `faction-rules-check` passe à 48 contrôles. Toutes les pages passent ; une partie IA contre IA New Antioch contre Hérétiques, avec tests de moral, s'est déroulée sans erreur.
- **Reporté** :
  - *Trench Companion* : refonte des 5 objets « Trench Dog Ownership » en un objet à options (Loyal Beast, Guardian, Hellbeast, Martyrdom et Mercy Companion) ;
  - décors déployables (Armoured Sanctum, Altar of Torment) ;
  - Martyrdom Device Marker du Writ ;
  - Enhanced Bullets (Masterwork Jezzail) et son renommage ;
  - Book of Battle Prayers et Mark of Cain (non simulés).

Plan d'origine : Trench Companion, quatre nouveaux objets, Cruel Helmet, Great Banner, Ducal Winged Armour. Ajouter une case « partie de campagne » qui conditionne l'accès aux objets de gloire.

### Étape 7 — Contenu nouveau (optionnel)

| Chantier | Taille | Remarque |
|---|---|---|
| XII Great War | S | Dérivé de `skirmish`. |
| II Hunt for Heroes, III Relic Hunt, IX Fields of Glory | M chacun | Mécaniques déjà proches de l'existant. |
| VIII From Below | M à L | Fosses d'ichor, échantillons. |
| Hauteurs (escalade, saut, chute, tir en surplomb) | XL | Prérequis de XI The High Ground ; touche moteur, 3D, IA. |
| VI Dragon Hunt | XL | Modèle neutre et son comportement. |
| Campagne | L (carnet sans effets) à XL (effets en jeu) | Demande un roster persistant. |

### Transversal à chaque étape

- Compatibilité des sauvegardes et des replays existants.
- Multijoueur : l'hôte fait autorité, les deux clients doivent charger la même version de données.
- Pages `tools/*-check.html` : ajouter un contrôle par règle corrigée.
- `LISEZMOI.txt` et le guide de prise en main : indiquer la version de règles suivie.

## 5. Décisions à prendre avant de commencer

1. **Hauteurs** : les simuler (XL) ou assumer la simplification et l'écrire dans l'aide ?
2. **Objets de gloire hors campagne** : rester en accès libre ou les réserver à un mode campagne ?
3. **Campagne** : hors périmètre, carnet de suivi, ou système complet ?
4. **Contenu maison ou disparu** : garder `skirmish`, `looters`, la variante TP « Procession », l'unité Golem, le Survivor Yeoman, en les marquant « non officiel » ?
5. **Capacités inertes** : les simuler toutes, ou les signaler dans l'interface ?
6. **Trench Warfare** : le réactiver ?

## 6. Incohérences des documents officiels eux-mêmes

À ne pas corriger à l'aveugle ; les errata Carcass Front peuvent les trancher.

- Incendiary Grenades : 10 dans le compendium New Antioch, 15 dans celui de Prusse.
- Machine Gun : 40 chez Heretic Legions, 50 chez Heretic Naval Raiders.
- Iron Maiden Flail du Saint d'Envy : 40 ducats dans le texte, « 4 gloire / 30 ducats » dans la table.
- Tables Greed et Sloth : restrictions « ELITE only » absentes sur Reinforced Armour et Ophidian Rifle.
- Le compendium Procession ne mentionne pas la v1.1 et diverge du compendium Trench Pilgrims (Loudspeakers, Minenhelm Slam).
- Red Brigade (mai 2026) et Great Hunger (mai 2026) sont antérieurs au livre 1.1.
- Compendium Prusse : coquilles probables (Engineer Body Armour, *Battlefield Demolition* absent).

Chaque annexe se termine par sa propre section « Incertain », plus détaillée.
