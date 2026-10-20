# Assemblages New Antioch

Passe du 19 octobre 2026 : 43 modèles contrôlés, 28 assemblages corrigés.
Le périmètre inclut les sculptures de base et leurs variantes Highland / Red
Brigade, ainsi que les modèles partagés de médecin et de chien.

## Corrections

- **Yeomen modulaires (4)** : raccord des têtes au col, avec correction de la
  profondeur sur la variante au béret.
- **Shocktroopers (4)** : tête du premier modèle sortie du torse ; hauteur et
  position des bras porte-armes, notamment l’épée et le SMG sur l’épaule.
- **Combat Engineer (1)** : bras et équipement sortis du torse / des jambes et
  replacés de chaque côté du corps.
- **Mechanized Heavy Infantry (3)** : affinage de la réparation précédente,
  notamment les épaules de la hallebarde, les cols et les moteurs dorsaux.
- **Highlanders (16)** : raccord des têtes des quatre Heavy ; relèvement des
  ensembles bras / armes posés trop bas ; ajustements des épaules du lieutenant,
  de l’ingénieur, des Shocktroopers, Yeomen, Sniper et Cleric. Les bras du cinquième
  Yeoman pivotent pour suivre son torse tourné.

Les 15 autres modèles n’ont pas nécessité de modification. Les petits îlots de
maillage restants ont aussi été examinés : ce sont des détails de moins d’un
millimètre près de la surface, pas des membres ou équipements décollés.

## Vérification

- Rendus géométriques de face et de dos sur les 43 modèles, vues supplémentaires
  de côté pour les raccords ambigus ; couleurs distinctes par composant pour
  distinguer un raccord réel d’une pièce qui traverse simplement le torse.
- Mesure des distances aux surfaces voisines, avec contrôle séparé des deux
  épaules sur les ensembles bras / armes. La distance minimale globale seule ne
  suffit pas : une arme peut toucher le torse alors que son épaule flotte.
- Chargement effectif des 43 fichiers embarqués avec les bibliothèques Three.js
  et GLTFLoader du jeu : 1 288 588 triangles validés ; indices, coordonnées,
  normales et bornes des géométries vérifiés.
- Deuxième exécution des scripts sans modification des fichiers ; topologie et
  nombres de sommets conservés. Les rotations mettent aussi à jour les normales.

Validation hors du jeu : aucune session de partie interactive n’a été utilisée.

## Reproduction

Après réexport des assets d’origine :

```sh
python3 tools/repair-mhi.py
python3 tools/repair-new-antioch.py
node tools/check-new-antioch-models.js
```

Les scripts corrigent les données embarquées dans `models3d/*.js`. Les marqueurs
GLB rendent leur réexécution sans effet. Les identifiants de composants sont
propres à ces exports décimés ; une autre décimation demande de les recalibrer.

## Seconde passe : raccords réels des pièces

Le contrôle de profil a révélé que certains bras touchaient le torse sans que
leurs faces d’emboîtement rejoignent celles du corps. La première passe ne
suffisait donc pas à fermer ces raccords.

15 modèles ont été repris : les cinq Yeomen Highland, les trois Shocktroopers
Highland, le lieutenant, le Cleric, le Sniper, l’ingénieur et le Heavy à la grande
épée, ainsi que les Yeomen classiques 1 et 3. Le premier Yeoman Highland a aussi
reçu un ajustement de la tête par rapport au col. Les faces planes de raccord
ont servi au recalage rigide des bras ; les
deux bras séparés de l’ingénieur ont chacun été replacés sur leur propre socket.
La garde de la grande épée a été descendue et avancée pour libérer le col.

Les transformations de cette passe sont conservées dans
`tools/new-antioch-joints.json`, avec les centres de raccord mesurés et des
sommets de contrôle. Le marqueur `newAntiochAssemblyV2` permet de migrer les
assets déjà corrigés sans répéter les déplacements de la première passe.

Vérifications supplémentaires :

- Vues de profil et de dos sur les 43 modèles ; gros plans sous plusieurs angles
  sur les raccords repris, avec rendu logiciel utilisant un tampon de profondeur.
- Contrôle des positions de raccord sur les 15 modèles dans le chargeur GLTF.
- Reproduction des 28 fichiers corrigés, octet pour octet, à partir des assets
  sauvegardés avant la première passe ; réexécution sans modification.

Ces contrôles sont réalisés hors d’une partie interactive.
