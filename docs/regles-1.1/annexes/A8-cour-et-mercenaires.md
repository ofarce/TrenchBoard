# Audit v1.1 — Cour du Serpent à sept têtes + Mercenaires

Sources officielles : `The-Court-of-the-Seven-Headed-Serpent-Compendium` (Version 1.1, 42 p.) et `Mercenaries-Compendium` (Version 1.1, 14 p.), lus intégralement (raw/ + recoupement txt/ pour les tableaux). Pages = pagination du sommaire des PDF.
Outil : `scrape/comp2.txt` (base : l. 334-414 ; Pride 2058-2115 ; Greed 2116-2175 ; Lust 2176-2228 ; Envy 2229-2284 ; Gluttony 2285-2343 ; Wrath 2344-2397 ; Sloth 2398-2454), `scrape/court3.txt` (GU l. 1-42, GM 43-47, ABF 48-73, EQ 74-259), `scrape/extra.txt` (AG l. 51-56, 76-96), `scrape/merc.txt` (16 lignes MU), code `court.js`, `pride.js`, `engine.js`, `actions.js`, `extras.js`, `items2.js`, `pilgrims.js`, `roster.js`, `weapons2.js`.

Constat d'ensemble : l'outil est dans un état hybride. Les objets propres aux variantes (EQ l. 224-259) et les règles « R| » des variantes sont déjà au texte 1.1 ; en revanche les profils d'unités (lignes U), les capacités ABF, le système de paiement des sorts, plusieurs pouvoirs goétiques et presque tous les mercenaires sont restés à l'ancienne version.

Légende impact : fort = change le résultat d'une partie ou la légalité d'une liste ; moyen = effet réel mais ponctuel ; faible = cosmétique / campagne.

---

## 1. Court of the Seven-Headed Serpent — règles communes (PDF p. 6)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Paiement des sorts goétiques | Uniquement en SIN MARKERS retirés à des modèles amis DEMONIC (n'importe où, plusieurs modèles possibles). Plus aucun paiement en sang. | `court.js:83-92` `goeticPool` : accepte aussi les marqueurs de SANG de tout modèle non Démoniaque / non Black Grail (ami ou ennemi). Modal `court.js:106`, aide `ui.js:1553` | règle | fort |
| Texte des sorts « … BLOOD MARKERS that were paid » | Tous les textes disent SIN MARKERS | GU court3.txt l. 1, 19 ; ABF l. 57 parlent encore de BLOOD MARKERS payés | règle (texte) | moyen |
| Sin Markers : max 6, suivis par D6 | idem | `court.js:55-58` (plafond 6) | — | conforme |
| Mortal Suffering | Modèle ami DEMONIC qui placerait du sang sur un ennemi (toute cause) : peut placer 1 Péché sur lui-même à la place | `court.js:69-78` (base uniquement, désactivé pour les variantes sauf Greed = Avaritian Audit) | — | conforme |
| Perversion of God's Laws | L'adversaire peut retirer 1 Péché au lieu de placer 1 sang sur un DEMONIC ami | `court.js:63-68` | — | conforme |
| Sort : même sort une seule fois par activation ; Cast Spell répétable | idem | `court.js:296-299` (`u.cast`) | — | conforme |
| Achat de pouvoir en Quartermaster | 1 gloire par modèle qui apprend un pouvoir après recrutement | non géré (pas de campagne) | règle | faible |
| Nobles of the Court | Praetor OU Sorcerer obligatoire, les deux possibles | `roster.js:110` (sauf Envy) | — | conforme |
| Règle « Praetors de Wrath : 1 seul pouvoir » | N'existe plus (Praetor : 2 pouvoirs partout) | ABF l. 55 (« Praetors from a Warband dedicated to Wrath can have only 1 Goetic Power ») — texte seulement, GM l. 43 = 2 | supprimé | faible |

### 1.1 Pouvoirs goétiques communs (PDF p. 9)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Black Heart | 5 d., Sort (1), ELITE, limite 2 : +1 DÉ avant un jet de réussite/risqué | GU l. 13 (Greed) recopié partout `court.js:18-22` ; simulé `court.js:167-171` | — | conforme (texte d'ambiance modifié). Note : `court.js:19` l'injecte dans TOUTES les factions du jeu, pas seulement la Cour |
| Blessing of the Serpent Moon | 5 d., Sort (2/4/6), Sorcerer only, ACHETABLE (plus inné) | Capacité innée gratuite du Sorcerer (U l. 408 ; ABF l. 56-57) ; simulé `court.js:148-153` | coût / règle | moyen |
| Burning Inferno | Inné et gratuit pour le Sorcerer (ne compte pas dans ses 3 pouvoirs). 36". 1 Péché : BLAST 1", FIRE, SCATTER ; 2 : + ARMOUR PIERCING, BLAST 2" ; 3 : AP, BLAST 3" + IGNORE ARMOUR sur la cible touchée (ou base atteinte par la dispersion) | GU l. 1 : pouvoir à 15 d. à acheter ; `court.js:227` : blast = coût, mots-clés scatter/fire/ignoreLong, jamais ARMOUR PIERCING ; IGNORE ARMOUR appliqué quel que soit le coût (`engine.js:666` `infernoIA`) | coût / règle | fort |
| Infernal Challenge | 10 d., Capacité, Hell Knights : +1 dé de blessure en mêlée vs TOUGH | `court.js:15`, `engine.js:360` | — | conforme |
| Raining Blood | 10 d., Sort (1-3), ELITE, limite 3 : X ennemis à 18" sans LdV, 1 sang chacun | `court.js:14`, `court.js:236` (utilise `c.sin` : avec un paiement en sang le nombre de cibles est faussé) | règle | moyen (lié au paiement en sang) |
| Slavemaster | 10 d., Sort (1), ELITE : Yoke Fiend AMI à 18" ; commandes = Fight ACTION / Move ACTION / Shoot ACTION / Sacrifice | GU l. 2 ; `court.js:228-232` (Move = déplacement auto vers l'ennemi le plus proche, pas de choix du joueur) | règle | faible |

### 1.2 Profils (PDF p. 10-15)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Praetor — capacité | Beacon of Corruption : +1 Péché à chaque activation | Absent (U l. 407 ; aucune occurrence dans le code) | nouveau | fort |
| Praetor — reste | 115 d., 0-1, 8"/Vol, +3/+3, 0, 50 mm, 2 pouvoirs, COURT/DEMONIC/ELITE/FEAR/FLYING/LEADER/STRONG/TOUGH | U l. 407, GM l. 43 | — | conforme |
| Sorcerer — coût | 85 d. | 75 d. dans la faction de base (l. 408) ; 85 dans les variantes | coût | moyen |
| Sorcerer — Auxilia Sorcerer | Peut prendre LEADER pour +5 d. | absent | nouveau | faible |
| Sorcerer — pouvoirs | Burning Inferno inné + 3 pouvoirs supplémentaires | Serpent Moon inné + 3 pouvoirs (GM l. 44), Inferno payant | règle | moyen |
| Hell Knight — armure | Profil –2 ; Infernal Iron Armour = –2, IMPERVIOUS, INNATE | U l. 410 : armure 0 + kit `infernal` mod –2 (`weapons2.js:79`) → –2 effectif ; IMPERVIOUS non exploité | stat (présentation) | faible |
| Hell Knight — pouvoirs | Blood Magic inné + 1 pouvoir supplémentaire | GM l. 45 = 1 + Blood Magic inné (ABF l. 61-62) | — | conforme |
| Hell Knight — Corpse Candles | FEAR pour 5 d. | Ajouté seulement à la faction de base, « effet à appliquer manuellement » (`court.js:37-38`) ; absent des 7 variantes | règle | moyen |
| Hunter of the Left-Hand Path — équipement | Bow of Lethe (1 main, 24", ASSAULT, HELD, INNATE ; Fell Arrows : +2 dés de blessure OU Ignore Armour) + tout l'arsenal sauf armes à 2 mains et boucliers | U l. 409 ; EQ l. 160 (« Special Ammunition » = même effet), `weapons2.js:12,122` | renommé (Special Ammunition → Fell Arrows) ; mot-clé HELD absent | faible |
| Hunter — Left-Hand Path | Sort (2) lancé lors d'une action Move ou Dash (PLUS Charge ni Retreat) : interruption, retrait, redéploiement au contact d'un décor À 24" MAX et à > 1" de tout ennemi ; relançable plusieurs fois dans la même action. Plus de condition « avoir touché un décor » | ABF l. 59 + `court.js:388-470` : exige le contact préalable avec un décor, autorise Charge/Retreat (avec règle « plus près de la cible »), aucune limite de 24" | règle | fort |
| Hunter — Oracle Beast Cloak / Shadow-Walker | Sort (3) 1/tour → No Effect ; Sort (2) avant Retreat : pas de free strikes | `court.js:155-159` ; `actions.js:56` | — | conforme |
| Wretched → « Wretched of the Court » | Nom changé ; 20 d. ; doit être strictement moins nombreux que les DEMONIC | U l. 412 « Wretched » ; `court.js:28` + `roster.js:105` : base/variantes autorisent Wretched ≤ DEMONIC (égalité tolérée), strict seulement pour Pride | renommé / règle | moyen |
| Wretched — Goaded Forth | +1 DÉ au Dash si Yoke Fiend ami à 8" en LdV | absent | nouveau | moyen |
| Wretched — mots-clés | THE COURT, UNPROMOTABLE | THE COURT | mot-clé | faible |
| Wretched — Dark Blessing / Chattel | Absents du compendium Cour (capacités des Wretched hérétiques) | ABF l. 66-67 ; `court.js:252-256` ne s'applique qu'aux ELITE+HERETIC | — | sans effet côté Cour |
| Wretched — Law of Hell, limite 10 d., 1 arme minimum | idem | `court.js:257-259`, `court.js:347` | — | conforme |
| Pit Locust — socle | 30 × 60 mm | 30 mm (U l. 413) | stat | moyen |
| Pit Locust — armure | –2 au profil | 0 + kit « Reinforced Armour » (–2 effectif) | stat (présentation) | faible |
| Pit Locust — capacité | « Insectile Stingers » (CLEAVE 2 + SHRAPNEL) | « Poison Stingers » (ABF l. 68, `weapons2.js:118`) | renommé | faible |
| Pit Locust — mots-clés | + LIMITED POTENTIAL | absent | mot-clé | faible |
| Yoke Fiend — coût | 35 d. | 30 d. dans la faction de base (l. 411) ; 35 dans les variantes | coût | fort |
| Yoke Fiend — Hateful | SUPPRIMÉ du profil de base (devient « Wrathful », réservé à Wrath) | U l. 411 + toutes variantes ; `court.js:201-206`, `actions.js:308` : charge obligatoire appliquée à TOUS les Yoke Fiends de toutes les variantes, avec exclusion des cibles DEMONIC/BLACK GRAIL | supprimé | fort |
| Yoke Fiend — Torturer | SUPPRIMÉ (remplacé par l'action Torture de l'objet Torture Instrument) | ABF l. 64 ; action codée `extras.js:164,186-188` | supprimé | moyen |
| Yoke Fiend — Glory Lost | +1 DÉ en mêlée si ≥ 3 Péchés au total sur des Yoke Fiends amis | absent | nouveau | fort |
| Yoke Fiend — mots-clés / kit | + UNPROMOTABLE ; 1 arme à distance ≤ 30 d. | `court.js:348` | mot-clé | faible |
| Desecrated Saint — mêlée | +2 DÉS | +3D (U l. 414 et toutes variantes) | stat | fort |
| Desecrated Saint — Demonic Aura | Remplacée par « Aura of Sin » (6" : les ennemis ne comptent plus comme amis entre eux pour capacités/actions/règles, hors tirs) | ABF l. 69 « Demonic Aura » générique ; rien de simulé hors Pride | renommé / règle | moyen |
| Desecrated Saint — Relentless | Pas de mouvement divisé par 2 en se relevant | absent | nouveau | moyen |
| Desecrated Saint — Totemic | Un DEMONIC ami qui s'active à 1" du Saint gagne 1 Péché | absent | nouveau | fort |
| Desecrated Saint — mots-clés | + IGNORE OFF-HAND WEAPON, LIMITED POTENTIAL, NEGATE CUMBERSOME, NEGATE DIFFICULT TERRAIN | COURT, DEMONIC, FEAR, TOUGH, STRONG ; « Off-hand ne s'applique pas » seulement dans le texte d'Annihilator (ABF l. 70) | mot-clé | moyen |

### 1.3 Armurerie de base (PDF p. 7-8)

L'armurerie de base de l'outil contient deux jeux de lignes (ancien l. 340-372, récent l. 373-405) dédoublonnés par `court.js:33`, puis des prix forcés `court.js:34-36`.

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Fiendbound Gatling Gun | 20 d., limite 3 | Ligne 20 d. (l. 404) mais forcée à 25 d. par `court.js:35` (base seulement ; variantes à 20) | coût | moyen |
| Jaws of Iron | 5 d., Yoke Fiends ; Grenade 6", –1 DÉ DE BLESSURE, ASSAULT, IGNORE LONG RANGE | Ligne 5 d. (l. 405) mais forcée à 10 d. par `court.js:36` (base) ; le –1 dé de blessure n'est pas porté par la ligne A | coût / stat | moyen |
| Malebranche Sword 35 d. limite 1 ; Torture Instrument 10 d. DEMONIC only ; Serpent Assault Gun 45 d. limite 2 ; Incendiary Grenades 10 d. limite 2 | idem | `court.js:34` + lignes récentes | — | conforme |
| Torture Instrument — action Torture | Nouvelle action à la place d'un Fight : attaque un ami non DEMONIC à 1" ; succès → +1 Péché pour le tortionnaire, cible À terre sans jet de blessure | EQ l. 161 : seulement Agonising Injuries (simulé `engine.js:402,424`) ; l'action Torture n'existe pas (l'ancien « Torturer » fait un vrai jet de blessure et ne donne pas de Péché) | nouveau | fort |
| Restraining Muzzle | +1 DÉ aux tirs ; en variante, désactive la capacité de Péché du Yoke Fiend | EQ l. 164 mentionne encore Hateful ; `engine.js:518`, `court.js:203` | règle (texte) | faible |
| Crown of Hellfire | 15 d., ELITE & Pit Locusts : 1 sang aux ennemis à 1" en fin d'activation (sauf NEGATE FIRE) | `court.js:211` | — | conforme |
| Chthonic Vessel | 1 gloire, ELITE, limite 1, CONSUMABLE : Break Vessel 1/partie → 2 Péchés | AG extra.txt l. 85 (« Cthonic Vessel »), `court.js:380-384` | renommé (orthographe) | faible |
| Iron Maiden Flail | 4 gloires, Hell Knights, limite 2 ; +1 DÉ, CUMBERSOME, HEAVY ; Crushed Inside | AG l. 86 Heavy+Cumbersome (le +1 DÉ n'est pas porté) ; Crushed Inside simulé `items2.js:50,121-124`, `engine.js:638` | stat | moyen |
| Ophidian Rifle | 25 d., ELITE, limite 3 ; HEAVY, IGNORE COVER, IGNORE LONG RANGE + Unnatural Inversion (+1 DÉ si couvert, +1 DÉ si longue portée) | `weapons2.js:23,122` + `engine.js:495-499` (inversion) | — | conforme |
| Headtaker (+2 si cible non activée), Arquebus (Batter), Troop Flag 1 gloire, Tormentor Chain 3 gloires, Shovel, Unholy Relic/Trinket 15, Reinforced 40 ELITE, autres prix standards | idem | l. 373-405, AG l. 66, 84 ; `engine.js:375`, `court.js:363-366` | — | conforme |
| Cruel Helmet, Bestial Skin Cloak, Koraktor, Lordship of this World, Piece of Silver, Restraining Muzzle 1G | Absents du compendium Cour (relèvent du Glory Item Cartulary / campagne) | AG extra.txt l. 51-56, 76-81 | — | voir « Incertain » |

---

## 2. High Cathedra of Pride (PDF p. 16-19)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Non Pavebo — restriction de paiement | Un lanceur de Pride ne peut pas dépenser les Péchés d'autres modèles amis possédant un pouvoir goétique | Non appliqué (`goeticPool` commun) ; +2 Péchés en terrain ouvert simulé `pride.js:50-63` | règle | fort |
| Superior, Prideful (+ NEGATE FEAR), Burning Shame, Proud Standard, Oppressive Brilliance | idem | `pride.js:12,38,41,62,67-72`, `court.js:210` | — | conforme |
| Light of Samael (15 d., coût 2, 24", socle ≤ 40 mm, recul D6 même à terre) | idem | `pride.js:16-17`, `court.js:238` | — | conforme |
| Proud Defiance 15 / Too Proud to Fall 10 (2) / Wounded Pride 10 | idem | GU l. 5-8 ; `court.js:162,183,223` | — | conforme |
| Troop Flag 10 d. obligatoire (ELITE ou Saint), Cloak of the Morningstar 3 gloires (–3, INNATE), Glorious Light 20 lim 2, Lightbringer 40 lim 1 (48", CRITICAL), Laurels 3 gloires (NEGATE SHRAPNEL, Headgear), Petals 5 lim 2 | idem | l. 2085-2107, AG l. 89-90, `pride.js` | — | conforme (chute du Lightbringer non automatisée, cf. docs/HIGH-CATHEDRA-PRIDE-AUDIT.md) |
| Hunter of the Left-Hand Path 0-1 | autorisé | présent | — | conforme |
| Profils hérités | voir §1.2 (Saint +2 mêlée, Glory Lost, Beacon of Corruption, Totemic, Relentless, Hateful/Torturer à retirer…) | l. 2108-2115 | stat / règle | fort |

---

## 3. Golden Seat of Greed (PDF p. 20-23)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Greedy Hearts | SORT (coût 1), 15 d., ELITE, sans limite : retire jusqu'à 6 marqueurs (sang, bénédiction, infection, Péché) des modèles à 3" au-dessus du seuil Weregild et les place sur le lanceur | GU l. 14 : CAPACITÉ limite 1 (1 bénédiction par ennemi ≥ 150 d. au début) ; simulé ancien effet `court.js:220` | règle | fort |
| Fool's Reward 10 (1) lim 1 ; Body of Gold 15 lim 1 | idem | GU l. 11-12 ; Body of Gold `roster.js:165` ; Fool's Reward non simulé (« appliquez l'effet ») | — | conforme (texte) |
| Avaritian Audit + table Weregild 100/80/60/40 | idem ; les modèles sans coût en ducats ne sont ni au-dessus ni en dessous | `court.js:59,72` ; un mercenaire reçoit un coût fictif gloire × 40 (`roster.js:156`) | règle | moyen |
| Minimum de Battlekit | Praetor, Sorcerer, Hell Knight ≥ 50 d. ; Yoke Fiend ≥ 35 d. | R l. « Avarice » : 50 d. pour les quatre (texte) ; aucune validation trouvée dans le code | règle | moyen |
| Yoke Fiend — Greedy | –1 DÉ aux attaques à 3" d'un autre ami ; ARMOUR PIERCING en mêlée contre les modèles ≥ seuil Weregild | non simulé (Hateful appliqué à la place) | règle | fort |
| Saint — Amass Wealth | Seuil Weregild divisé par 2 à 8" ; bénédiction pour un ami ayant ≥ 3 marqueurs qui s'active à 8" | non simulé | règle | moyen |
| Hunter of the Left-Hand Path | Non recrutable en Greed | absent de la liste (l. 2116-2175) | — | conforme |
| Goetic Warlock | Mercenaire 0-2 ; le premier coûte 100 d. (au lieu de gloire), gagne THE COURT, ELITE, LIMITED POTENTIAL, 1 pouvoir supplémentaire, kit INNATE | U « Elite | Goetic Warlock | 100 | 0-1 » + mercenaire 4G 0-1 (merc.txt l. 15) → total 2 ; mot-clé LIMITED POTENTIAL absent ; profil ancien (voir §10) | mot-clé / stat | moyen |
| Esau's Bargain | 5 gloires | 3G (extra.txt l. 91) | coût | faible |
| Reinforced Armour | 40 d., sans « ELITE only » dans la table Greed | Elite only | restriction | faible (voir Incertain) |
| Crown of Hellfire | 15 d., sans restriction dans la table Greed | Pit Locust, Elite only | restriction | faible (voir Incertain) |
| Spoils of Lust | N'appartient pas à Greed | Présent dans l'armurerie Greed (l. ~2167 « A|Equ|Spoils of Lust|5|0|Wretched only ») | supprimé | moyen |
| 40-Bore Ring Gun | 25 d. lim 2 ; 12", +1 DÉ, AUTOMATIC 2, SHOTGUN, SHRAPNEL ; Coin Song | A : Shotgun+Shrapnel seulement (ni +1 DÉ ni AUTOMATIC 2 portés) ; Coin Song `items2.js:77` | stat | moyen |
| Herodic Hammer | 15 d. ELITE lim 2 ; +1 MODIF. BLESSURE, CUMBERSOME, HEAVY ; Beneath Me ; Press Down | A : Heavy+Cumbersome ; Beneath Me `engine.js:371` ; +1 modif. non porté ; Press Down non trouvé | stat | moyen |
| Queen's Bones 5, Stolen Sentimentality 12 lim 4 (–1 modif., CONSUMABLE), Mammonite Trade Network, Prince of Greed | idem | l. 2116-2175, `engine.js:476` | — | conforme |

---

## 4. Flesh Divan of Lust (PDF p. 24-27)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Exquisite Pain | 15 d., Sort (1-3), ELITE, limite 3 | GU l. 19 : coût 1-2, sans limite ; `court.js:233` | coût | moyen |
| Forbidden Pleasures | 10 d. : 3 SANG + 3 PÉCHÉS sur un modèle non DEMONIC au déploiement | GU l. 17 + `court.js:219` : 3 sang seulement | règle | fort |
| Call of the Flesh | 15 d. (2) ; la clause « se relève d'abord / sans effet s'il ne peut pas » a disparu | GU l. 18 (ancien texte) ; non simulé | règle (texte) | faible |
| Vetiti Voluptas | Péchés des modèles non DEMONIC utilisables ; si une action amie placerait ≥ 2 sang sur un autre ami : 1 sang + 1 Péché pour l'acteur | Première moitié `court.js:86,89` ; seconde moitié non trouvée | règle | moyen |
| Wretched — Mutual Satisfaction | Wrack with Pain près d'un Altar of Torment ; +2 DÉS à l'action Torture, sang non dépensable contre | non simulé ; Wretched illimités OK (U « Unlimited ») | règle | moyen |
| Yoke Fiend — Lustful | Ni armure ni bouclier ; –1 DÉ aux ennemis en infériorité numérique locale à 1" | non simulé | règle | fort |
| Saint of Lust | 8"/Vol, armure –2, FLYING ; « Penetrating Gaze » (4" : pas de modificateur négatif de blessure sauf IMPERVIOUS) | Profil OK (U « Desecrated Saint of Lust ») ; capacité = ancienne « Aura of Lust » (ABF l. 73, annulation des règles d'armure) non simulée | renommé / règle | moyen |
| Malebranche Sword | Absente de la table Lust | Présente (35 d.) | supprimé | faible |
| Torture Instrument | 10 d. sans restriction DEMONIC | sans restriction | — | conforme |
| Altar of Torment | 60 d., limite 3 (remplace l'entrée du Cartulary) | absent des données | nouveau | moyen |
| Spoils of Lust | 5 d., Wretched only, dans la table Lust | Absent de l'armurerie Lust (rangé par erreur dans Greed) ; effet codé `items2.js:98` | nouveau (mauvaise faction) | moyen |
| Lance of Asmoday | 30 d. ; 2 mains, Mêlée/18" ; mêlée : +1 DÉ, CUMBERSOME ; tir : ASSAULT, CUMBERSOME, IGNORE LONG RANGE | A « Mel|…|18|2|Cumbersome » converti en arme de tir par `items2.js:208` (perd le profil de mêlée, le +1 DÉ, ASSAULT) ; effets `items2.js:223` | stat | moyen |
| Naamahrite Scourge | 20 d. ELITE lim 3 ; +1 MODIF., SHRAPNEL, RISKY | A : Shrapnel+Risky (+1 modif. non porté) ; choix `engine.js:632` | stat | faible |
| Iron Maiden Flail (lim 2, sans restriction Hell Knight), Reinforced lim 1 ELITE, Horn of Luxuria 30, Astrágaloi 2 gloires, pas de lance-flammes | idem | AG l. 87, 92 ; l. 2176-2228 ; `actions.js:84`, `items2.js:99-101,146` | — | conforme |

---

## 5. Black Klismos of Envy (PDF p. 28-31)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| What is Yours is Mine | 10 d., Sort (1-3) : X marqueurs (sang, bénédiction OU PÉCHÉ) | GU l. 22 : coût 1, 1 marqueur sang/bénédiction ; `court.js:234` | coût / règle | fort |
| Hell Knights 2-5 — règle de bande | Début de tour : +1 Péché au Hell Knight qui en a le moins ; +1 DÉ aux attaques d'un Hell Knight à ≥ 3 Péchés ; Glorious Deed « Petty Noble » | R « Envious » (texte) ; rien dans `court.js` | règle | fort |
| Potestas Negata | Quand N'IMPORTE QUEL ami met un ennemi À terre/HdC : +1 Péché aux autres DEMONIC amis à 6" | `court.js:188-189` : seulement si l'attaquant est DEMONIC | règle | moyen |
| Yoke Fiend — Envious | Dash obligatoire vers un ennemi visible ; sang non dépensable contre sa mêlée si autre Yoke Fiend à 1" | non simulé | règle | fort |
| Saint — Maw of Comparison (6") ; 0-2 Saints | idem | 0-2 OK ; capacité non simulée | règle | moyen |
| Iron Maiden Flail pour Saint | Texte : 40 d. (FIRE + INNATE) ; table : « 4 gloires / 30 d.* » | A « 40 | Desecrated Saint only », Heavy+Cumbersome (ni FIRE ni +1 DÉ) | stat | moyen (prix : voir Incertain) |
| Coveted Position 10 (2) lim 2 ; Meat Shield 15 lim 1 | idem | GU l. 23-24 ; `court.js:237` n'exige pas « à plus de 1" de tout autre modèle » ; Meat Shield non simulé | règle | moyen |
| Envious Eyes (2 objets d'autres armureries, Hell Knights only) | idem | R (texte) ; pas d'implémentation trouvée | règle | moyen |
| Lying Knife 12 (+1 MODIF., RISKY), Pyrite Mirror Pavise 30 lim 1, Brand of Moloch 10, Usurper's Saw-Wire 10, Craven Vassalage 5 gloires | idem | l. 2229-2284, AG l. 93 ; `items2.js:51-53,144,147,162-167`, `extras.js:133` ; +1 modif. du Lying Knife non porté ; Craven Vassalage : choix Leviathan/Moloch non simulé | stat | faible |
| Pas de Praetor ni Sorcerer | idem | liste sans eux ; `roster.js:110` | — | conforme |

---

## 6. Hungering Throne of Gluttony (PDF p. 32-35)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Eater of the Flesh | 10 d., ELITE & Pit Locusts, limite 3 ; si la cible est mise hors de combat : retirer jusqu'à 3 sang | GU l. 29-30 ; `court.js:182` : retire seulement le nombre placé | règle | moyen |
| Omnia Devoranda | +1 Péché quand un DEMONIC met un modèle À terre ; +1 Péché à la première attaque de mêlée de l'activation contre une cible DÉJÀ à terre | `court.js:187,190` : le test `t.down` est fait après la blessure → double gain possible quand l'attaque met elle-même la cible à terre | règle | moyen |
| Conspicuous Consumption + Tawdry Finery | 2 Péchés au modèle le plus cher ; Tawdry Finery compte comme le plus cher | `court.js:218` trie par coût seul ; `u.tawdry` ne sert qu'au –1 DÉ (`engine.js:478`) | règle | moyen |
| Starving Masses, Indolent Elites | Non-ELITE : +1 DÉ au Dash ; ELITE : BLOCK et bonus de charge D3" | +1 DÉ `actions.js:88` ; BLOCK / D3 non trouvés | règle | moyen |
| Overindulgence, Hell's Cutlery (pas de CONSUMABLE) | idem | R (texte) ; armurerie sans Trinket/Incendiary Ammo/Vessel | — | conforme (liste) |
| Yoke Fiend — Gluttonous ; Saint — Leeching Presence + Seek Exploration | idem | non simulés | règle | fort / moyen |
| Sin Eater en Gluttony | 140 d., partage le 0-3 avec les Hell Knights (mix) ; THE COURT, ELITE, LIMITED POTENTIAL, 1 pouvoir | U « Sin Eater of Gluttony | 140 | 0-3 » ET Hell Knight 0-3 séparés (jusqu'à 6) ; GM l. 47 = 1 ; ancien profil (§10) | limite | fort |
| Pit Locusts 0-4 | idem | 0-4 | — | conforme |
| Uncaring Gluttony 10 (2) lim 1 | CONSUMABLE non ciblable seulement s'il a déjà été utilisé | GU l. 28 (ancien libellé) ; non simulé | règle (texte) | faible |
| Belly of the Beast 5 | idem | `court.js:181` | — | conforme |
| Meaty Cleaver | 25 d. lim 3 ; +1 DÉ DE BLESSURE, CLEAVE 2, CRITICAL, CUMBERSOME, HEAVY | A : Heavy+Critical+Cumbersome (ni +1 dé de blessure ni CLEAVE 2) | stat | moyen |
| Jawed Bascinet | 20 d., ELITE, Headgear, lim 2, NEGATE SHRAPNEL + Regenerate 3 au contact | Regenerate `actions.js:296` ; NEGATE SHRAPNEL / Headgear non trouvés | mot-clé | faible |
| Lanx Ciborum Exquisitorum | 8 gloires ; HELD, REGENERATE 6 | AG l. 94 Held ; effets `items2.js:103-108` ; REGENERATE 6 non trouvé | mot-clé | faible |
| Ostentatious Ornamentation 15, Tawdry Finery 45 | idem | présents | — | conforme |

---

## 7. Iron Curule of Wrath (PDF p. 36-38)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Heavy Flamethrower | Limite 3 | Limite 1 | limite | moyen |
| Pit Locusts 0-5 : FIRE remplace SHRAPNEL ; Hellfire Spit (10 d., tir 4" ASSAULT/FIRE/FLAMETHROWER si ≥ 2 Péchés) | idem | 0-5 OK ; aiguillons toujours SHRAPNEL (`weapons2.js:118`) ; Hellfire Spit absent | règle / nouveau | fort |
| Yoke Fiend — Wrathful + NEGATE DIFFICULT TERRAIN | Charge obligatoire vers l'ennemi le plus proche à 12" en LdV (sans exclusion DEMONIC/BLACK GRAIL) | Comportement « Hateful » (`court.js:201-206`) avec exclusion DEMONIC/BLACK GRAIL ; NEGATE DIFFICULT TERRAIN absent | renommé / règle | moyen |
| Saint — Seething Heat (8" : +1 DÉ mêlée et Dash aux amis) | idem | non simulé | règle | fort |
| Exterminans Omnium | +1 Péché par jet de blessure FIRE infligé par un DEMONIC | `court.js:186` | — | conforme |
| Blind Rage 10 lim 3 ; Charge of Hatred 10 lim 3 ; Undo Creation 30 (3) lim 1 | idem | GU l. 33-35 ; `actions.js:88,99-102` ; Undo Creation non simulé | — | conforme |
| Ruinous Pernach | 15 d. lim 3 ; +1 MODIF., HEAVY | A : Heavy ; Crushed Plate `items2.js:55-56` | stat | faible |
| Spear of Apollyon | 6 gloires ; +2 DÉS DE BLESSURE, BLOCK, CUMBERSOME, FIRE | AG l. 95 (+2 dés non portés) ; Rend the World `items2.js:149,185` | stat | moyen |
| Lesser Mark of Cain | 25 d. : –1 dé de blessure | `engine.js:359` teste `hasP()` (pouvoirs) alors que c'est un objet → probablement jamais déclenché | règle (bug probable) | moyen |
| Apollyon's Ember 10 lim 2, Locust Gait 10, Hellblade sans limite, pas de Gatling ni de Serpent Assault Gun | idem | l. 2344-2397, `items2.js:17`, `extras.js:132` | — | conforme |

---

## 8. Silk Bed of Sloth (PDF p. 39-42)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Morphean Mind (pouvoir goétique) | N'EXISTE PLUS comme pouvoir ; c'est la règle de bande (céder l'initiative et interdire à un modèle adverse d'être activé en premier) | GU l. 38 (15 d., lim 2) + `engine.js:300` ; règle de bande `actions.js:379` sans le choix du modèle bloqué | supprimé / règle | moyen |
| Taedium Operandi | 1 Péché (2 si ELITE), une fois par activation | `court.js:172-175` : toujours 2 Péchés | règle | moyen |
| Hell Knight — Witch Knight | +1 pouvoir goétique, Tir +1 DÉ | non trouvé (GM = 1, tir +0) | stat / règle | fort |
| Yoke Fiend — Slothful | 2 actions max ; +1 DÉ contre une cible déjà activée | non simulé | règle | fort |
| Saint — Soporific Smog (8" : Minor Hit = Down) ; peut porter un Desidian Matchlock | idem | U « Desecrated Saint of Sloth » avec ancienne capacité « Aura of Pride » dans le texte ; `court.js:210` ne vise que « of Pride » ; Smog non simulé | règle | fort |
| Charm of Acedia | 15 (1) : le prochain jet de réussite de l'activation réussit automatiquement | GU l. 39 (libellé ancien, même effet) ; `court.js:239` | — | conforme |
| Daemonium Meridianum 20 lim 1 ; Dispassionate Gaze 15 (1) HK ; Entropy's Arrow 15 (2) lim 3 | idem | GU l. 40-42 ; Gaze `court.js:235` ; les deux autres non simulés | — | conforme (texte) |
| Hunter of the Left-Hand Path | 5 gloires | merc.txt l. 16 : 5G | — | conforme |
| Sorcerer obligatoire (1) | idem | U « Sorcerer | 85 | 1 » | — | conforme |
| Flower of Lytos | 10 d. | 15 d. | coût | faible |
| Iscariot's Rope | 2 gloires | 4G (extra.txt l. 96) | coût | faible |
| Desidian Matchlock | 10 d. ; 1 MAIN, 12"/Mêlée, PISTOL | A « Mel|…|12|2|Pistol » (2 mains) ; `items2.js:208`, `engine.js:370` | stat | faible |
| HEAVY ⇒ CUMBERSOME, Shroud of Balak 50 (TOUGH), Flail/Scourge 5 | idem | R « Acedian Armoury », `court.js:297-299`, `actions.js:82` | — | conforme |

---

## 9. Mercenaires — règles générales (PDF Mercenaries p. 5)

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Paiement en gloire, kit INNATE verrouillé, comptent dans les limites | idem | `factions.js:107`, `roster.js:57,78,113` | — | conforme |
| Accès par variante | Recrutables par toutes les variantes des factions listées, sauf mention contraire | Listes de clés explicites par ligne MU ; plusieurs variantes absentes (voir tableaux) | règle | moyen |
| Les mercenaires ne profitent pas des règles « models in a [Faction] Warband » | idem | Partiel (ex. `pilgrims.js:86`) ; côté Cour, `isCourt(u.side)` s'applique aussi aux mercenaires | règle | moyen |

## 10. Mercenaires — un par un

### Sister of Saint Cosmas (p. 5) — merc.txt l. 6
2 gloires, PILGRIM, 6", +0/+0, –1, 25 mm, kit et capacités : **conforme** (le texte d'Expert Medic/Finish the Fallen cite encore « Combat Medic »).

### Witchburner (p. 6) — merc.txt l. 7

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Coût | 6 gloires | 5G | coût | moyen |
| Mêlée | +2 DÉS | +1D | stat | fort |
| Mots-clés | ELITE, FEAR, NEGATE DIFFICULT TERRAIN, NEGATE FIRE, TOUGH | Elite, Negate Fear | mot-clé | fort |
| Divine Judgement | Attaque à distance 18", FIRE, IGNORE COVER, IGNORE LONG RANGE, sans LdV ; un résultat Hors de combat devient À terre | actions.txt l. 23 + `pilgrims.js:314-320` : jet risqué, 1 sang (2 vs Black Grail/Demonic/Heretic) à 24" | règle | fort |
| Dignified Conduct | Pas de Dash ; mouvement non réduit en se relevant ; immunité aux mouvements forcés | `pilgrims.js:191` : pas de Dash seulement | règle | moyen |
| Elitist | Pas de free strike des non-ELITE quand il se retire ; peut Move/Charge si aucun ELITE ennemi à 1" | absent | nouveau | moyen |
| Found Guilty | +1 sang après un jet de blessure du Gavel OU de Divine Judgement, uniquement si la cible appartient à une bande Fallen | EQ l. 197 + `items.js:46-48` : toujours +1, +2 vs Black Grail/Demonic/Heretic, Gavel seul | règle | moyen |
| Gavel of Justice | 1 main, CRITICAL, FIRE | Critical (FIRE absent) | mot-clé | moyen |
| Factions | NEW ANTIOCH, PILGRIM | NA + variantes, TP, PSA | — | conforme |

### Mendelist Ammo Monk (p. 7) — merc.txt l. 9

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Bullet of the Guided Path | Ajoute IGNORE COVER et IGNORE LONG RANGE | `actions.js:227,269` : +1D aux tirs | règle | moyen |
| Cartridge of his Wrath | BLAST 2" + SHRAPNEL sauf armes AUTOMATIC, BLAST, HEAVY ou FLAMETHROWER | Blast 2 + Éclats (exclusions non vérifiées) | règle | faible |
| Profil, coût 2, Faithful Followers, Echo of his Word | idem | `pilgrims.js:205-210` | — | conforme |
| Factions | NEW ANTIOCH, PILGRIM | NA, PSA, TP sauf War Pilgrimage of Saint Methodius | règle | faible (voir Incertain) |

### Communicant Anti-Tank Hunter (p. 8) — merc.txt l. 8
5 gloires, +1/+1, –1, 40 mm, REGENERATE 1/STRONG/TOUGH, Iron Fists : **conforme**. Écarts : kit de l'outil avec une « Trench Club » non prévue (kit officiel : Anti-Materiel Rifle + Combat Helmet), ce qui empêche Iron Fists de s'appliquer (`pilgrims.js:100` exige l'absence d'arme) — impact moyen ; War Pilgrimage absent des factions (voir Incertain).

### Combat Biologist (p. 9) — merc.txt l. 11
3 gloires, NA + SULTANATE, +0/+1, –1, 32 mm, kit, Vivisector (BLOCK, CUMBERSOME) : **conforme** sur les données. Inflict Pain : la v1.1 précise mouvement forcé = retraite déclenchant des free strikes (+D3" en cas de second déclenchement) ; texte outil EQ l. 198 ancien. Aucune simulation trouvée pour Pain Amplifier, Inflict Pain, Prize Specimens ni Gather Knowledge (impact moyen).

### Observer (p. 10) — merc.txt l. 10

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Coût | 5 gloires | 3G | coût | fort |
| Arme | Spear of the Synod : 1 MAIN, BLOCK, CLEAVE 2, CUMBERSOME, INNATE | Polearm 2 mains + capacité « Lightning Speed » (CLEAVE 2) `pilgrims.js:82,101` | renommé / stat | moyen |
| Lightning Speed | N'existe plus (intégré à l'arme) | capacité listée | supprimé | faible |
| Temporal Fugue, Eye of God, Voice of God, profil 8", +1/+2, –1, 32 mm | idem | `pilgrims.js:113-117,174,323-327` (orthographe « Temporal Fuge ») | — | conforme |

### Scripture Guardian (p. 11) — merc.txt l. 2 et 13

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Tir | +2 DÉS | 0D | stat | fort |
| Vengeful Scripture | Devient une ARME (Special, 18", ASSAULT, IGNORE COVER, INNATE) utilisée par une attaque à distance normale ; Unmaking (+1 modif. par sang ; critique : IGNORE ARMOUR, +1 dé, et le bonus par sang est compté deux fois) ; Spoken (utilisable au contact, cible à 1" sans tirage) | Kit « ranged:Vengeful Scripture~18~0~Assault » + ACTION dédiée (ABF l. 49, `court.js:318-324`, `actions.js:231`) : jet avec +2D à 9"/+1D sinon ; critique : +1 dé, IGNORE ARMOUR, bonus par sang compté une fois | règle | fort |
| Armes de mêlée | Doit acheter 2 armes à 1 main ou 1 arme à 2 mains dans l'armurerie de sa faction | Texte présent ; toutes catégories verrouillées pour les mercenaires (`factions.js:107`) → achat impossible | règle | moyen |
| Coût 7, 6", mêlée +1, –2, 40 mm, GOLEM, Slow, toutes factions | idem | l. 13 (35 factions ; Trench Ghosts absent) | — | conforme |

### Mamluk Faris (p. 12) — merc.txt l. 1

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Mots-clés | MERCENARY, IGNORE OFF-HAND WEAPON | aucun | mot-clé | moyen |
| Options d'armement | Great Sword (sans HEAVY), OU Polearm + Trench Shield (armure –3), OU Pistol + Sword/Axe | Kit fixe : Jezzail, Alchemical Ammunition, Reinforced Armour, Combat Helmet ; `mamlukgs` existe (`weapons2.js:58`) mais n'est pas dans le kit ; aucune option | règle | fort |
| Martial Prowess | Jezzail avec ASSAULT et Shield Combo | Jezzail standard | mot-clé | moyen |
| Coût 4, +1/+1, –2, 32 mm, NA + SULTANATE, Sworn Brethren (fireteam supplémentaire), Automaton Destrier | idem | `factions.js:154-159`, `extras.js:362-363` | — | conforme (Automaton Destrier non simulé) |

### Goetic Warlock (p. 13) — merc.txt l. 4 et 15

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Armure | –2 (Reinforced, incluse) | 0 + Reinforced au kit | — | conforme (effectif) |
| Mots-clés | MERCENARY, ARTIFICIAL, DEMONIC, FEAR | + « Negate Fire » en trop | mot-clé | moyen |
| Armes | Flaying Iron Claws : 2 mains, CLEAVE 2, CRITICAL, INNATE | Kit : Sword/Axe + Flaying Iron Claws (Critical) + capacité « Iron Clawed Hands » | renommé / stat | moyen |
| Goetic Gaze → Necrotic Gaze | Sort (coût 0), Cast Spell, attaque à distance 24" sur ami ou ennemi, utilisable au contact ; succès : DOUBLE le sang de la cible (max 6), ou 1 sang si elle n'en a pas | Action « Goetic Gaze » : jet de réussite, 1 sang (2 sur critique), ennemi seulement (`court.js:313-317`, `actions.js:229`) | renommé / règle | fort |
| Goetic Portal | Sort (coût 2), sans jet : redéploiement à 6" ; peut emporter un ennemi à 1" sur socle ≤ 32 mm | Action à jet risqué +1D, gratuite (`actions.js:230`, `ui.js:737`, `court.js:325-330`) ; transport d'ennemi non simulé | règle | fort |
| Goetic Magick | Hérétiques : paie avec le sang des ennemis ou des Wretched amis ; Cour : Mortal Suffering + Perversion ; variante : règle de remplacement | absent (pas de paiement) | nouveau | fort |
| Barbed Embrace | Pas de Retreat à 1" + 1 sang aux ennemis qui s'activent à 1" | `actions.js:781` : interdiction de retraite seulement | règle | moyen |
| Disturbing Presence | L'adversaire ne peut pas retirer de sang à ses modèles à 1" du Warlock | absent | nouveau | moyen |
| Pouvoir goétique achetable | Non (sauf 1er Warlock de Greed) | GM l. 46 = 1 pour tout Warlock (ABF l. 71) | règle | moyen |
| Coût 4, 0-1, +1/+1, 40 mm ; HERETIC + THE COURT | idem | l. 15 (Trench Ghosts absent ; Knights of Avarice 0-2 via `extras.js:97-98,384`) | — | conforme |

### Sin Eater (p. 14) — merc.txt l. 3 et 14

| Élément | Officiel v1.1 | Outil | Type | Impact |
|---|---|---|---|---|
| Tir | « – » (aucun) | 0D | stat | faible |
| Armure | –2 | 0 + Reinforced au kit | — | conforme (effectif) |
| Tenderiser Maul | 2 mains, +1 MODIF. BLESSURE, HEAVY ; Mulch : Crushing Blow (+2 modif.) OU Swinging Blow (1 attaque par ennemi à 1") | `weapons2.js:120` : `sweep:true`, mot-clé cumbersome (pas HEAVY, pas de +1, pas de Crushing Blow) ; EQ l. 194 | stat / règle | fort |
| Devour the Guilty | Précisions v1.1 : sang et Péchés du modèle dévoré payables pour les sorts ; « À terre » aussi pour l'Initiative ; REGENERATE 1 quand un modèle est dévoré ; +1 sang par activation, hors de combat à 6 ; action Purge ; libération si le Sin Eater subit un résultat Hors de combat | ABF l. 50 / actions.txt l. 16 (ancien texte) ; AUCUNE simulation trouvée (ni Devour ni Purge) | règle | fort |
| Hunger for Sin | Dans une bande de la Cour : +2 Péchés à chaque activation avec un modèle dévoré | absent | nouveau | moyen |
| Coût 6, 0-1, mêlée +2, 50 mm, DEMONIC/FEAR/STRONG/TOUGH ; HERETIC, BLACK GRAIL, THE COURT | idem | l. 14 (Trench Ghosts absent ; Gluttony exclu car version à 140 d.) | — | conforme |

### Mercenaires de l'outil absents du compendium Mercenaires
| Élément | Officiel | Outil | Type | Impact |
|---|---|---|---|---|
| Communicant (Cavalcade of the Tenth Plague) | Pas dans le compendium Mercenaires | merc.txt l. 5 (3G) | hors périmètre | à recouper avec le compendium Trench Pilgrims |
| Cradle Ravenous (Great Hunger) | idem | merc.txt l. 12 (2G) | hors périmètre | à recouper avec Black Grail |
| Hunter of the Left-Hand Path (Sloth) | Confirmé par le compendium Cour p. 39 (5 gloires) | merc.txt l. 16 | — | conforme |
| Golem (House of Wisdom), Wretched (hérétiques), 3e ligne MU | Pas dans le compendium Mercenaires | extra.txt l. 113-115 | hors périmètre | à recouper |

### Nouveaux mercenaires absents de l'outil
Aucun : les 10 mercenaires du compendium existent tous dans `merc.txt`.

---

## Conforme (en bref)

- Marqueurs de Péché (plafond 6), Mortal Suffering, Perversion of God's Laws, Avaritian Audit + seuils Weregild, Exterminans Omnium, Conspicuous Consumption (hors Tawdry Finery), Break Vessel.
- Pouvoirs : Black Heart, Blood Magic, Infernal Challenge, Oracle Beast Cloak, Shadow-Walker, Raining Blood, Slavemaster, Light of Samael, Proud Defiance, Too Proud to Fall, Wounded Pride, Body of Gold, Belly of the Beast, Blind Rage, Charge of Hatred, Charm of Acedia, Dispassionate Gaze (coûts, limites, effets).
- High Cathedra of Pride : quasi intégralement conforme (sauf restriction de paiement de Non Pavebo et profils hérités).
- Quasi tous les prix/limites d'armurerie des 8 listes ; textes EQ des objets de variantes (court3.txt l. 224-259) identiques au PDF.
- Effectifs : Praetor/Sorcerer/Hell Knight/Hunter/Pit Locust/Saint par variante (Envy 2-5 HK et 0-2 Saints, Gluttony 0-4 Locusts, Wrath 0-5, Sloth 1 Sorcerer).
- Mercenaires : Sister of Saint Cosmas, Communicant Anti-Tank Hunter (profil), Combat Biologist (données), coûts de 7 mercenaires sur 10, limites 0-1.

## Incertain

- Iron Maiden Flail du Saint d'Envy : le PDF se contredit (texte p. 28 : 40 d. ; table p. 30 : « 4 gloires / 30 d.* »). L'outil a 40.
- Table Greed : Reinforced Armour sans « ELITE only » et Crown of Hellfire sans restriction ; table Sloth : Ophidian Rifle sans « ELITE only, Limit: 3 ». Omissions de maquette ou vrais changements ? Recoupé sur les deux extractions, le PDF est bien ainsi.
- Objets de gloire de la Cour présents dans l'outil mais absents de ce compendium (Cruel Helmet, Bestial Skin Cloak, Koraktor, Lordship of this World, Piece of Silver, Restraining Muzzle 1G, Trench Dog, Battlefield Title, RPG) : relèvent du « Glory Item Cartulary » des règles de campagne, non fourni ici.
- Hellblade, Tormentor Chain, Troop Flag, Musical Instrument, etc. : profils dans le Battlekit standard (hors de ces deux PDF), non comparés.
- Bonus chiffrés des armes (+1 DÉ, +1 MODIF., +N dés de blessure, CLEAVE) : le format `A|` ne porte que les mots-clés de `KWMAP` (`factions.js:14-27`). Je n'ai trouvé aucun correctif dans le code pour Iron Maiden Flail, Herodic Hammer, Meaty Cleaver, Naamahrite Scourge, Lying Knife, Ruinous Pernach, Spear of Apollyon, 40-Bore Ring Gun, Jaws of Iron, mais je n'ai pas exécuté le jeu pour le confirmer.
- Accès des mercenaires par variante : Trench Ghosts (aucun mercenaire Fallen dans l'outil), War Pilgrimage of Saint Methodius (pas de Monk ni d'Anti-Tank Hunter), Red Brigade, etc. Le compendium dit « toutes les variantes sauf mention contraire » ; les mentions contraires se trouvent dans les compendiums de ces factions (hors de ma partie).
- Référence « page 227 » dans Goetic Magick (Mercenaries p. 13) : renvoi au livre de règles complet, pas au compendium.
- Validation du minimum de Battlekit de Greed, d'Envious Eyes, de BLOCK/D3 de Gluttony : non trouvées par recherche de mots-clés dans `extras.js`/`roster.js`/`court.js` ; une implémentation sous un autre nom reste possible.
- `engine.js:359` (Lesser Mark of Cain via `hasP`) : bug probable déduit de la lecture, non exécuté.
- Sin Eater of Gluttony / Goetic Warlock de Greed : le cumul des limites (0-3 partagé, 0-2 dont le premier à 100 d.) n'a été vérifié que dans les données, pas dans toutes les validations.
