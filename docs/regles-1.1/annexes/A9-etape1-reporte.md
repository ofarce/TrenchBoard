# A9 — Étape 1 : points reportés

Relevés produits pendant l’alignement des données sur la v1.1 (étape 1). Chaque section liste ce qui n’a **pas** été modifié : renommages, suppressions, nouveautés, effets demandant du code, valeurs incertaines ou contradictoires entre PDF. Ces points relèvent des étapes 2 à 7.

## New Antioch, Prusse, Red Brigade

### Laissés volontairement
- **Incendiary Grenades** : 10 dans le compendium New Antioch (p.7), 15 dans celui de Prusse. Les PDF se contredisent : valeur actuelle conservée, comme demandé.
- **Heavy Ballistic Shield** : la v1.1 le réserve aux « modèles portant une Machine Armour ». Le champ restriction ne sait viser qu'un profil ou un mot-clé. J'ai donc mis la restriction par profil la plus proche dans chaque variante (voir le JSON). Elle reste plus large que la règle : un MHI en Reinforced Armour ou un ELITE sans Machine Armour peut encore le prendre. Le contrôle exact (armure portée = machine/celtic) demande du code dans roster.js. Le mot-clé COVER du bouclier n'est pas simulé non plus.

### Capacités (code nécessaire)
- **Alba, Reiver Legacy** : remplace Assault Drill chez les Highland Shocktroopers (ignore HEAVY pour 1 arme de mêlée et permet de manier une arme de mêlée à 2 mains à une main). Il faudrait renommer la capacité et coder l'effet. Attention : après le retrait de STRONG, une Greatsword sur un Highland Shocktrooper déclenche le malus HEAVY (roster.js:170-171), parce qu'Assault Drill / Reiver Legacy n'est pas simulé. Le Shocktrooper de base est déjà dans ce cas.
- **Red Brigade, Loyal Hound** : 5 ducats pour le chien **et** pour son binôme non-chien, avec 2 Fireteams en plus des 2 de New Antioch. Aujourd'hui (extras.js:88), seul le chien paie et le plafond reste à 2 Fireteams. Il faut toucher extras.js et le fireteamLimit de factions.js.
- **Red Brigade, chiens sans mot-clé NEW ANTIOCH** : le PDF donne bien « Keywords NEW ANTIOCH ». Je n'ai pas ajouté le mot-clé, car items2.js:262-268 réutilise ces profils pour Trench Dog Ownership dans d'autres factions : l'ajout leur donnerait NEW ANTIOCH. Il faut traiter cela dans le code (Pack Loyalty).
- Non simulés, déjà signalés dans l'audit : Standfast, Ballistic Box Armour, Battlefield Demolition, Assault Drill, Finish the Fallen, Melt Armour, Bypass Shield (Shotel), NEGATE FEAR/Headgear de l'Anfarro, Rampant Charge, Strength through Pain, Atonement Bell, Blessed Psalm, Arise and be Healed!, Away Serpents!, Four Paws (Fall), Dogs of War, Grenade Harness.
- Règle de la 3e Trench Mole : basée sur la Threshold Value et non sur le coût du roster (extras.js:336).
- Mot-clé Headgear du Combat Helmet : son unicité n'est gérée que pour Pride.

### Renommages
- Variante « Stoßtruppen of the Free State of Prussia » → « Free State of Prussia ». Profils Prusse : Lieutenant → Hauptmann, Trench Cleric → Feldkaplan, Yeoman → Prussian Yeomen, Shocktrooper → Stosstruppen.
- Abyssinia : règle « Holy Warriors » → « Guardians of Lalibela » ; coquilles « Abyssian Healers » et « Chieftan Panoply ».
- Alba : « Detatchment » → « Detachment » (clé de faction comprise).

### Suppressions / restructurations
- Prusse : 9 lignes R au lieu de 2 règles (Expert Fireteams, Masters of the Grenade). Le Yeoman prussien affiche encore le texte Trench Mole (« aucune capacité » en v1.1). Le Shocktrooper prussien affiche encore Assault Drill dans le texte (le code le retire déjà, extras.js:80).
- Abyssinia : la mention « Misericordia Limit: 2 » dans la règle Abyssinian Healers n'est plus dans le PDF.
- Abyssinian Mechanized Infantry : ancien texte de kit (« Light Machine Armour … 32mm Base »).
- Survivor Yeoman et objets de gloire génériques (Sniper Scope, RPG, etc.) : absents du compendium. À recouper avec le livre de règles avant toute suppression.

### Incertains
- **Prusse, Engineer Body Armour** : le tableau imprime « +1 INJURY DICE, INNATE, RISKY » alors que le profil annonce -2. C'est probablement une coquille : je garde le kit `eng`.
- **Prusse, Battlefield Demolition** : absent de la fiche, mais la liste commence par « (continue) ». Peut-être une omission de mise en page : capacité conservée.
- **God is With Us! (Trench Cleric)** : New Antioch vise « un modèle ami à 6" », la Prusse « le Feldkaplan ou un ami à 6" ». Le code autorise le Cleric lui-même : inchangé.
- **Cold Steel (Alba)** : remise unique pour la bande ou une par type d'arme. Le texte est ambigu.
- **Red Brigade** : le PDF contient deux versions de la page Trench Dogs (Guard Dog 16" ou 12"/4"). J'ai retenu les profils actuels (35 / 40 avec Special Training), cohérents avec les deux versions.
- **Feldkaplan** : il a aussi accès à l'armurerie New Antioch. Ce n'est pas exprimable en données.

## Pèlerins, Procession, Sultanat

### Points à signaler sur les éditions proposées
- **Incendiary Grenades du Sultanat** (comp2 l.11, 654, 730) : contrairement aux Pèlerins, ces armureries n'ont pas de doublon à 10 d, le prix effectif est donc 15 d. Je propose 10 d (compendium Sultanat, Armoury Tables). Si la consigne « laisse-les » devait aussi couvrir le Sultanat, retirer ces 3 éditions.
- **Modificateurs de kit** : `factions.js` découpe les mots-clés sur « + ». Donc « Dice:+1 » devient « Dice: » puis « 1 », et le modificateur est perdu. J'ai écrit `Dice:1` et `Injury Dice:1`, que `weaponMod` accepte. Le commentaire de `factions.js` (l.17) donne un exemple trompeur.
- **Sandstorm** : la valeur 24″ est une constante de code (`engine.js`), pas une donnée. L'édition 24 → 12 est proposée (avec le texte de court3 l.108). À retirer si `engine.js` est hors périmètre.
- **Blood of the Lamb** : le correctif `pilgrims.js:37` ne faisait qu'ajouter TOUGH, donc je propose de le supprimer. Le texte R l.1092 est reformulé (cicatrice de bataille en plus). L'option STRONG à +5 d pour une Nonne n'est pas implémentée.
- Variante héritée `fc_trenchpilgrim_fv_processionofthesacredaffliction` (absente de la v1.1) : je n'ai appliqué que les valeurs communes aux deux compendiums (Prophète 90, Nonne 60, Device 25, armes de l'Anchorite, NEGATE SHRAPNEL). Pas de mots-clés UNPROMOTABLE ni LIMITED POTENTIAL.

### Exclus : nouveautés (profils, objets, améliorations, règles)
- Great Flail/Scourge dans l'armurerie Trench Pilgrims (15 d, limite 1) : ligne absente.
- Minenhelm pour les Trench Pilgrims et leurs variantes (+10 d) : ligne absente hors Procession « cf ».
- Hyssop Weave (Cavalcade), option STRONG de la Nonne (Blood of the Lamb).
- Yüzbaşı / Silahdar : amélioration Janissary Veteran (+5 d, Mehterân).
- Brazen Bull : capacité Living Battering Ram.
- Silahdar : capacité Rapid Redeployment, absente de la ligne U.
- Castigator : Path of Righteousness. Methodius : Dash libre de l'Anchorite Cloister.

### Exclus : capacités ou effets qui demandent du code
- Whip of God : −1 dé de blessure facultatif contre un allié (`pilgrims.js:307-313`).
- Martyrdom Device : ligne de vue et attaque SHRAPNEL (`pilgrims.js:331-340`). Seul le prix de rachat est corrigé dans le texte de court3.
- Minenhelm Slam (suppression du −1D), Loudspeakers (grimper, sauter, terrain dangereux), Laying on of Hands (auto-soin), Gift of the Sacrament (infection).
- Janissary, Janissary Officer, Fāris : Counter-Charge remplacé par Mehterân. Dervish : nouvelle condition de Counter-Charge.
- Mubarizun, Echoing Blast (M.U.R.A.D.), Greek Fire (alliés à 1″), Othismos devenu une ACTION, Marid Shovel utilisable comme Trench Club, Alchemist Armour (−1 dé contre FIRE/GAS), Wrathful Cherub Face (pas d'action à jet risqué).
- Effets de la Communicant Cross (Negate Fear/Gas/Shrapnel) et du « Cross or Helm » Lazarist : équipement sans profil dans l'outil.

### Exclus : suppressions
- Iron Capirote imposée aux Ecclesiastic Prisoners des Pèlerins (comp2 l.201, 1088, 1163, 1241) : la v1.1 interdit tout autre Battlekit.
- Symphony of Slaughter (Anchorite), absente des deux compendiums. Incertain : la double attaque relève peut-être des règles générales.
- Combat Helmet imposé à l'Anchorite Methodius (l.1243).
- Unité « Golem » (House of Wisdom, extra.txt:113) et variante TP « Procession of the Sacred Affliction ».

### Exclus : renommages
- Yüzbaşı Captain → Yüzbaşı ; Fidai of Alamut → Assassins of Alamut ; Pilgrim Bodyguard → Bodyguard ; Only the Righteous ; War-Cross → Warcross ; Auto Cannon → Autocannon ; Gas Filter → Gas Filters ; Medicine → School of Medicine ; Cartography and Geography → Cartography & Geometry ; Elixer → Elixir ; options du Lion (Ferocious Claws / Fierce and Brave → Royal Lion).

### Incertains, valeur actuelle conservée
- Mobile Sultanate Grand Cannon (objet de gloire, `weapons2.js:21`, injD:2) : absent du compendium. Le profil de la Grand Cannon (+2 INJURY MODIFIER) le concerne peut-être aussi, mais ce n'est pas vérifiable.
- Gas Censer : portée de tir normale 6″ (ex:122 portée 0). Arme nommée ? non vérifié, non modifié.
- Dervish / Mehterân, Janissary Officers / Fāris : le texte ne dit pas lequel s'applique.
- Version du compendium Procession : aucune mention « 1.1 ». Ses divergences avec le compendium TP (mots-clés, Loudspeakers) ne sont pas reportées sur les profils TP.

## Hérétiques, Naval Raiders, Graal noir

### Constat : déjà conforme, aucune édition
- Incendiary Grenades : 15 puis 10 en doublon ; `dedupeArmoury` (factions.js) garde la seconde ligne, donc 10. Laissé tel quel, comme demandé.
- Hull Drill (« Death Commando only ») et Hellbound Soul Contract (« Heretic Trooper only ») chez les Naval Raiders : `PROFILE_ALIASES` (roster.js) relie déjà death commando à Abyssal Commando et heretic trooper à Heretic Raider. Les deux objets sont donc accessibles ; l'annexe A7 est dépassée sur ce point.
- Machine Gun des Naval Raiders et de la Drowned Choir : 50 dans leur PDF, inchangé.

### Logique de jeu ou nouveauté (code nécessaire)
- Artillery Witch Battery : 2e Witch si Threshold ≥ 1000. Les données passent à 0-1 ; la validation reste à écrire. Le texte de capacité garde l'ancienne règle du « coût des autres modèles ».
- Devouring Jaws (Great Hunger) : 2 gloire (« 2 ☼ ») et non 2 ducats. Les améliorations (`up`) n'ont pas de champ gloire : `entryCost` additionne `u.c` en ducats et le total de gloire ignore les `ups` (roster.js:91,100-102). Il faut un champ gloire pour les améliorations, puis passer `hunger.js:14` à 0 ducat et 2 gloire.
- Vomitus / Unholy Gut à 40 ducats : l'action est offerte gratuitement à tout Gregori Gula (items2.js:142). Proposition :
  - ajouter l'amélioration « Unholy Gut - 40 … » dans le champ améliorations, aujourd'hui vide, de comp2.txt:1750 ;
  - conditionner items2.js:142 à `(u.ups||[]).includes('Unholy Gut')`.
  Non appliqué car c'est une nouvelle amélioration. Le profil de l'arme (+1 modificateur, ASSAULT, INFECTION) est, lui, dans le JSON. Restent hors JSON : le traitement en tir non-Assault (`shotNonAssault`, items2.js:158) et l'arrêt de la ligne par un terrain plus haut.
- Restrictions des Strains par profil (Hellfly Host Ravenous only, Papillal Hide Ravenous et Hounds, etc., hunger.js:34-38) : demandent du code.
- Amalgam :
  - l'arme fixe Gluttonous Arsenal (Automatic 3, Cleave 3, Innate, Putrid Spray) est reportée ;
  - le Vile Corpus Bombardment Horde (20) est reporté ;
  - Absorb et Curse on Creation sont nouveaux ;
  - Six-Armed Monstrosity est supprimée ;
  - le Trench Shield autorisé (champ allow) et la ligne « Machine Gun 50 Amalgam only » (comp2.txt:288) sont à supprimer.
- Grail Strains des Grail Thralls (Bolgias Gut, Leech Grip, Tapeworm Throng) : nouveaux. Fly Thrall reste un profil séparé.
- Battlekit des Bereaved (Trench Shield, Standard Armour, grenades) : l'accès dépend du texte de kit et du champ allow ; non modifié, à vérifier à l'exécution.
- Capacités non simulées : Infernal Strike (DEADLY), Mighty Explosion, Duck, Choking Gas, Target of Wrath (nouveau texte), Harrowing Assault, Loping Dash, Sarcophagus Trigger sans jet, Infernal Mine, Gnashing and Tearing, etc. Voir A7.
- Rangs des Butcher Knights (Butcher King, Knight Companion of the Feast, Shrapnel de Twin Cleavers) : nouveaux.

### Nouveaux mots-clés v1.1 inconnus de l'outil (non ajoutés)
- UNPROMOTABLE : Amalgam, War Wolf, Wretched, Grail Thrall, Grail Hounds.
- LIMITED POTENTIAL : Artillery Witch.
- INNATE : Anointed, armes du War Wolf, Infernal Bomb.
- IGNORE ELEVATED POSITION : Infernal Bomb et Gas Bomb.
- FUMBLE : Parasite Grenades.
- HEADGEAR : Combat Helmet.

Ils sont sans effet en partie simple, et leur définition relève du livre de règles.

### Renommages (exclus)
- Chain Maw → Chainsaw Mouth.
- War Wolf Assault Beast → War Wolf.
- Heretic Chorister → Chorister.
- Wretched → Wretched of the Legions.
- Lord of Tumors → Lord of Tumours.
- Hounds of the Black Grail → Grail Hounds. Leur socle passe à 30×60 mm, non modifié : num() lit 30 de toute façon.
- Dirge of the Great Hegemon → Dirge of the Lost Hegemon.
- Steadfast → Standfast.
- Urn of Bitter Ashes.
- Foetid Palaquin → Foetid Palanquin.
- Mammon → Bank of Mammon.

### Suppressions (exclues)
- Variante Raiding Party : hors périmètre, déjà masquée par extras.js.
- Capacité « Assault Beast » du War Wolf.
- « Artillery Witch Battery » listée chez la Sea Hag (absente du PDF NR).
- Binoculars chez les NR (liste en doublon).
- Blessings of Beelzebub (Great Hunger).
- Objets de gloire absents des tableaux v1.1 : à trancher avec le livre de règles.

### Incertain (valeur actuelle gardée)
- Gas Bomb : mots-clés coupés après « IGNORE ELEVATED » dans le PDF. Seuls 1 main et -1 dé de blessure sont appliqués.
- Machine Gun : 40 (HL) contre 50 (NR). Appliqué par faction, comme le dit chaque PDF.

### Remarque technique
- Les modificateurs chiffrés dans les mots-clés de kit doivent s'écrire sans « + » (« Dice:1 », « Injury Dice:1 »), car le champ est découpé par split('+'). L'exemple « Injury Dice:+1 » du commentaire de factions.js:17 ne fonctionnerait pas.
- Le jeu charge COMP_TXT depuis compendium.js (généré). Il faut le régénérer après l'édition de scrape/comp2.txt.

## Cour, mercenaires, objets de gloire

### Remarque technique (à lire avant d'appliquer)
- `factions.js` découpe les mots-clés des lignes A / AG / kits sur « + ». Le format documenté « Injury Dice:+1 » est donc cassé (« Injury Dice: » et « 1 » deviennent deux jetons). Les éditions utilisent « Injury Dice:1 », « Dice:1 », « Cleave:2 » (sans « + »), que `weaponMod` accepte. Les valeurs négatives (« Injury Dice:-1 ») passent telles quelles. Il faudrait corriger l'exemple dans le commentaire de `factions.js`.
- `camel("Ignore Off-Hand Weapon")` donne `ignoreOffHandWeapon`, alors que le moteur teste `ignoreOffhandWeapon`. Les éditions écrivent donc « Ignore Offhand Weapon ».
- `camel("Negate Difficult Terrain")` donne `negateDifficultTerrain`, alors que `extras.js` lit `negateDifficult`. Le mot-clé ajouté reste donc sans effet, comme sur les lignes War Wolf déjà présentes.
- « Limited Potential » et « Unpromotable » sont ajoutés comme mots-clés d'affichage : aucun code ne les lit.

### Cour : reporté
- **Capacités qui demandent du code** : Beacon of Corruption (Praetor), Burning Inferno inné et gratuit pour le Sorcerer (aujourd'hui pouvoir à 15), Auxilia Sorcerer (LEADER +5), Glory Lost, Totemic, Relentless, Aura of Sin, Goaded Forth, Torture ACTION. Paiement des sorts en Péché uniquement. Hateful à retirer du profil de base. Règles de Yoke Fiend propres à chaque trône (Greedy, Lustful, Envious, Gluttonous, Wrathful, Slothful). Auras des Saints de variante. Witch Knight : seul le +1 au tir est appliqué, le pouvoir supplémentaire dépend du `GM` global. Minimum de Battlekit de Greed. Règle des Hell Knights d'Envy.
- **Pit Locusts de Wrath, FIRE au lieu de SHRAPNEL** : le profil `stingers` de `weapons2.js` est commun à toutes les factions, il n'y a pas de profil propre à Wrath. Il faut du code (variante du profil selon `courtVar`).
- **Hellfire Spit** (Wrath, 10 ducats) et **Corpse Candles** dans les 7 variantes : ce sont de nouvelles améliorations.
- **Sin Eater de Gluttony** : le 0-3 partagé avec les Hell Knights n'est pas exprimable en données (deux lignes 0-3 distinctes). Il faut une validation dans `roster.js`. Le « 1 pouvoir » dépend du `GM` global (Sin Eater = 1 aussi hors Gluttony, ce qui est faux pour le mercenaire).
- **Goetic Warlock de Greed** : le « 0-2 dont le premier à 100 ducats » n'a pas été retouché. Son kit (Sword/Axe en trop) relève de la même question que le mercenaire, voir plus bas.
- **Yoke Fiend de Wrath, NEGATE DIFFICULT TERRAIN** et **Yoke Fiend de Pride, NEGATE FEAR** : ces mots-clés ne valent que sans Restraining Muzzle. Il faut du code.
- **Armure au profil** (Hell Knight –2, Pit Locust –2, Sin Eater –2, Warlock –2, etc.) : l'outil met 0 au profil et l'armure dans le kit, ce qui donne la même valeur effective. Je n'y ai pas touché, pour éviter de la compter deux fois.
- **Socle des Pit Locusts, 30 × 60 mm** : le champ base n'accepte qu'un nombre. Socle ovale non géré.
- **Renommages** : Wretched → Wretched of the Court, Poison Stingers → Insectile Stingers, Special Ammunition → Fell Arrows, Cthonic → Chthonic Vessel, « Gattling » → Gatling, Iron Clawed Hands → Flaying Iron Claws.
- **Iron Maiden Flail du Saint d'Envy** : FIRE et INNATE. Le prix est incertain (40 ducats dans le texte p. 28 contre « 4 ☼ / 30 ducats* » dans la table p. 30). L'arme générique `x_iron_maiden_flail` est partagée par toutes les lignes, donc ajouter FIRE sur la ligne d'Envy le donnerait à tous. J'ai gardé la valeur actuelle.
- **Lance of Asmoday** (+1 dé en mêlée seulement, ASSAULT au tir) : `items2.js:208` convertit l'arme en arme de tir, donc un « Dice:1 » s'appliquerait au tir. Il faut une arme à double profil (code).
- **Incertains** : la table de Greed donne Reinforced Armour sans « ELITE only » et Crown of Hellfire sans restriction ; la table de Sloth donne Ophidian Rifle sans restriction. Omissions de maquette possibles, j'ai gardé les valeurs actuelles.
- **Suppressions / nouveautés** : Spoils of Lust à retirer de Greed et à ajouter à Lust, Malebranche Sword absente de la table de Lust, Altar of Torment (60 ducats Lust, 6 ☼ Cartulary).
- **Hors du périmètre demandé, non touché** : Incendiary Grenades et `pride.js`.

### Mercenaires : reporté
- **Sin Eater, tir « – »** : le format U/MU n'a pas de valeur « aucun ». `num("-")` donne 0, comme « 0D ». Aucune édition.
- **Tenderiser Maul** : l'édition donne +1 au modificateur et HEAVY, et garde `sweep:true` (ce qui revient à toujours choisir Swinging Blow). Le choix Crushing Blow (+2) / Swinging Blow demande du code.
- **Observer** : Spear of the Synod (1 main, BLOCK, CLEAVE 2, CUMBERSOME, INNATE) remplace la Polearm et Lightning Speed disparaît. C'est un renommage d'arme plus une suppression de capacité, donc reporté. Seul le coût (5 ☼) est corrigé.
- **Goetic Warlock** : son kit garde une Sword/Axe que la v1.1 ne prévoit pas, et les Flaying Iron Claws n'ont pas CLEAVE 2 dans le kit (lignes merc 4 et 15, comp2 2168). Retirer la Sword/Axe est une suppression, je l'ai reportée. Necrotic Gaze, Goetic Portal (sort de coût 2), Goetic Magick, Disturbing Presence et Barbed Embrace (sang) demandent du code.
- **Witchburner** : Divine Judgement (attaque à 18"), Dignified Conduct, Elitist et Found Guilty (bandes Fallen seulement) demandent du code.
- **Scripture Guardian** : Vengeful Scripture devient une arme (Unmaking, Spoken), l'action `court.js:318-324` est à revoir. L'achat d'armes de mêlée est impossible pour un mercenaire (verrou `factions.js:107`).
- **Mamluk Faris** : trois options d'armement, Martial Prowess (ASSAULT + Shield Combo sur le Jezzail). C'est une nouveauté ou du code.
- **Mendelist Ammo Monk** (Bullet of the Guided Path), **Combat Biologist** (Inflict Pain, etc.) : règles à coder.
- **Accès par variante** (Trench Ghosts, War Pilgrimage of Saint Methodius) : relève des compendiums de ces factions.

### Objets de gloire génériques : reporté
- **Ducal Winged Armour** : la restriction « Battlefield Title or Knighthood only » (note 1 p. 66) est confirmée, mais le champ restriction (`it.only`) compare des noms de profil. Il faut du code (vérifier les objets du modèle). Standfast aussi.
- **Holy Grenade, Spirit of Vengeance** (+1 dé de blessure contre BLACK GRAIL / DEMONIC) et **Demonic Aura Grenade, Deadly Light** (double le sang ; aujourd'hui approché par `deadly`) : il faut du code. L'édition ajoute seulement les mots-clés FUMBLE / IGNORE COVER / IGNORE LONG RANGE. FUMBLE n'est pas simulé.
- **RPG** : la projection est déjà codée. Le « une fois par campagne » relève de la campagne.
- **Great Banner, Rally to the Flag** : le drapeau `greatBanner` n'est jamais lu. C'est du code.
- **Renommages** : Masterworks → Masterwork Jezzail, Regimental Kasik → Kaşık, Trench Dog Ownership → Trench Companion (et sa restructuration), Saint's Reliquary → Saintly Relic.
- **Nouveautés** : Armoured Sanctum, Trenchant Galero, Writ of Absolution, Altar of Torment.
- **Incertains** : la restriction de Regimental Kaşık (tableau p. 65 mal extrait) et Cruel Helmet « Headgear » (notion absente de l'outil).

