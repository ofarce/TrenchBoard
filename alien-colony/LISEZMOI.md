# Saint-Lazare — Trench Crusade

Prototype 3D de fondation d’une cité côtière des Fidèles, dans le Levant de 1914.
Saint-Lazare est une création pour ce jeu, inspirée de la Nouvelle Antioche.

## Lancer

Depuis la racine : `python3 -m http.server 8090`, puis ouvrir
http://localhost:8090/alien-colony/ dans un navigateur WebGL. Les modèles, textures
et bibliothèques sont locaux. La partie n’est pas sauvegardée.

## Commandes

- Sélectionner une construction puis cliquer sur une case.
- Quartier sur quartier : un étage supplémentaire, sans nouvelle emprise au sol.
- Tour sur rempart terminé : un poste surélevé ; un seul par segment de mur.
- Glisser gauche : tourner ; clic droit maintenu + glisser : déplacer la carte ;
  molette : zoom ; ZQSD/WASD ou flèches : déplacer la caméra.
- Échap : désélectionner. Puis clic sur un poste, ou bouton d’effectif dans le panneau
  des ouvriers : suspendre/reprendre l’affectation. Chaque poste peut être suspendu
  séparément, même lorsqu’une tour est posée sur un rempart.
- Boutons des six sources : suspendre/reprendre la récolte.
- Pause suspend les déplacements, le travail, les combats et les navires.

## Départ et objectif

Un bastion-chapelle, vingt colons, trois fusiliers Yeomen sur le toit et un port.
Aucun quartier ni poste de mitrailleuse déjà construit. Les trois fusiliers sont
la garnison militaire initiale, distincte des vingt colons. Le bastion requiert un
colon au service de sa garnison pour faire tirer les fusiliers.

Objectif : 30 habitants, 8 remparts terminés, 2 manufactures terminées, 3 convois
reçus et bastion encore debout. Le siège continue après la fondation.

## Construction par les colons

Les matériaux et ducats sont réservés à l’ouverture d’un chantier vulnérable.
Au plus deux colons rejoignent chaque chantier par un chemin terrestre et
travaillent sur place. Sans ouvrier arrivé au chantier, aucun progrès.

Durées de travail pour un colon : rempart 8 s ; mitrailleuse 14 s ; quartier,
étage, tour ou porte 18 s ; manufacture 20 s ; amélioration 12 s ; réparation
10 s. Deux colons doublent la vitesse. Les échafaudages et barres montrent le
progrès. Une destruction annule le chantier et libère ses ouvriers.

Un étage coûte le même prix qu’un quartier : 70 ducats, 15 bois, 10 pierre. Il
ajoute deux habitants seulement après achèvement. L’habitation existante continue
à fonctionner pendant les travaux. Plusieurs étages peuvent être empilés.

## Effectifs et fonctionnement

Un colon par bâtiment actif : bastion, mitrailleuse, tour, rempart, porte et
manufacture. Il doit arriver sur place avant l’activation. Sans personnel, pas de
tir ni de production. Un rempart gardé réduit de 55 % les dégâts reçus ; sa
maçonnerie conserve son intégrité même si aucun garde ne l’occupe. Un rempart et
sa tour sont deux ouvrages distincts et demandent chacun leur colon.

Les travaux ont priorité sur les affectations existantes, sauf le service du
bastion : des opérateurs peuvent donc quitter leur poste pour construire, ce qui
désactive provisoirement ce poste. Après les travaux : bastion, défenses,
manufactures, puis récolte. Les habitations ne consomment pas de personnel.

Une porte gardée s’ouvre aux ouvriers proches et se ferme si un ennemi arrive.
Sans garde, elle reste fermée aux déplacements des ouvriers. Le port et le chenal
sont permanents, ne sont pas des bâtiments à produire et restent accessibles.

## Sources uniques et industrie

Une source unique, inépuisable, lente et réservée par ressource brute :

| Ressource | Source | Production sur place |
| --- | --- | --- |
| Bois | Bosquet | 1 / 8 s |
| Pierre | Carrière | 1 / 9 s |
| Fer | Filon | 1 / 10 s |
| Charbon | Veine | 1 / 10 s |
| Vivres | Culture | 4 / 8 s |
| Or | Filon | 1 ducat / 12 s |

Chaque source exige un site d’exploitation : sélectionner « Mine / exploitation »,
puis cliquer sur la source, ou cliquer directement sur son bouton dans le panneau.
Coût : 25 ducats, 6 bois, 4 pierre, 2 fer ; 16 secondes de travail pour un colon.
La source ne produit rien avant construction et arrivée de son opérateur. Un seul
site par source, un colon par site. Le débit est limité et le gisement ne s’épuise
jamais. La culture fournit 4 vivres par cycle de 8 s ; les autres matières premières
fournissent 1 unité par cycle. L’or fournit directement 1 ducat par cycle.

Une manufacture terminée et occupée consomme 1 fer + 1 charbon pour produire
6 munitions toutes les 5 s. Une manufacture vide ne produit rien. Chaque habitant
consomme 1 vivre par minute, ce qui laisse le temps de démarrer l’exploitation
vivrière. Les navires ne livrent aucune matière première ni munition.

## Mer et siège

Mer à l’ouest, quai et grue permanents. Construction sur les cases terrestres
x >= -10 ; la bande côtière préserve l’accès au port. Les hérétiques apparaissent
uniquement au nord, au sud ou à l’est. Ils ne traversent jamais la mer et
n’attaquent pas les navires.

Premier navire à 12 s, puis un toutes les 47 s. Chaque ennemi éliminé donne
exactement 1 réputation et aucun ducat immédiat. Au moment de l’appontage,
toute la réputation accumulée est échangée à raison de 5 ducats par point,
puis remise à zéro. Un appontage sans réputation n’ajoute rien. Aucun bois,
pierre, fer, charbon, vivre ou lot de munitions n’est livré.

Premier ennemi après 8 s, puis environ un toutes les 8 s pendant les premières
90 s. La cadence augmente ensuite progressivement. Les Oints n’apparaissent
qu’après 150 s. Le début laisse donc le temps d’organiser la fondation.

Les soldats hérétiques et l’infanterie lourde des Oints représentent la Légion
hérétique. Les Yeomen initiaux tirent des coups de fusil espacés : flash local,
recul, fumée, douille et impact, sans faisceau lumineux entre tireur et cible.
Les tours gardées ont davantage de portée que les postes au sol. Une tour perdue
avec son rempart libère son opérateur. Chaque tir coûte une munition ; les ennemis
vaincus rapportent de la réputation. Les caractéristiques numériques
sont adaptées au jeu, sans prétendre reproduire les règles de figurines.

## Direction artistique

1914 religieux et dystopique : béton usé, métal piqué de rouille, casques,
masques, armes à verrou, barbelés, sacs de sable, étendards, affiches de mobilisation,
chapelle fortifiée et fumées de manufactures. Modèles et textures procéduraux,
ombres 4096 px, texture de terrain 2048 px et relief de surface, végétation instanciée et mer animée. Les collines périphériques sont plus hautes ; les objets et
ennemis suivent leur altitude. Les bâtiments présentent des arêtes biseautées.

## Sources et limites de l’adaptation

Source primaire : *Trench Crusade Playtest Rules* v1.3.22 :
https://g-fig.fr/doc/1/3/0/130.pdf

- p. 4 imprimée : guerre en 1914.
- p. 20 imprimée : soldats hérétiques, légionnaires et infanterie lourde des Oints.
- p. 46 imprimée : Nouvelle Antioche, soutien des nations fidèles en vivres,
  outils, munitions, armes, machines, ouvriers et ingénieurs, via la Méditerranée.
- p. 49–51 imprimées : prêtres-tireurs, Yeomen au fusil à verrou, génie de combat
  chargé notamment de construire des positions de bataille.

Saint-Lazare, les six ressources brutes, leurs sources infinies, les recettes,
les emplois, les étages et les objectifs sont des choix propres au prototype.
Ce ne sont pas une liste canonique de ressources minières ni une recette officielle.
Le scénario réserve la mer aux échanges de réputation contre des ducats ; aucune
ressource matérielle n’est livrée.

Tests depuis la racine : `node alien-colony/tests/construction.test.cjs`.
