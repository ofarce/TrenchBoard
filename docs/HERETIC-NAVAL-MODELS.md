# Heretic Naval Raiders : raccords des figurines

Passe du 19 octobre 2026 : les dix sculptures utilisées par les Heretic Naval
Raiders, The Drowned Choir et Leviathan Shoal ont été contrôlées. Les alias des
unités navales sont définis dans `view3d.js` et réutilisent les sculptures des
Heretic Legion.

## Corrections

Les trois sculptures de Heretic Raider (`trooper_1`, `trooper_2`, `trooper_3`)
présentaient des bras décalés par rapport aux emboîtements d’épaules ; les fusils
traversaient ou contournaient le dos. Les ensembles bras / arme ont été recalés
par une transformation rigide à partir des faces planes de raccord, avec mise à
jour des normales. Les têtes ont aussi été recentrées dans leur col.

Les transformations, centres de raccord mesurés et sommets témoins sont stockés
dans `tools/naval-raider-joints.json`. Le script de réparation conserve les
indices et le nombre de sommets, actualise les bornes et pose le marqueur
`hereticNavalAssemblyV1`, qui empêche une seconde application des déplacements.
Ces trois sculptures étant partagées, la correction profite aussi aux Heretic
Troopers qui les utilisent.

Les sept autres sculptures ne nécessitaient pas de correction d’assemblage :
Heretic Captain, Abyssal Commando, Chorister, Sea Hag, les deux Anointed et Wretched.
Les petits îlots de maillage ont été vérifiés séparément des membres et armes.

## Vérifications

- Rendus de face, de dos et de profil, avec gros plans supplémentaires sur les
  trois assemblages corrigés ; tampon de profondeur pour traiter correctement
  les intersections et les parties masquées.
- Lecture des attributs entrelacés de Wretched en respectant leur `byteStride`.
- Chargement des dix fichiers avec Three.js et GLTFLoader embarqués dans le jeu :
  coordonnées, normales, indices, bornes et sommets témoins vérifiés.
- Résolution des alias dans le registre de modèles réel pour la bande de base et
  ses deux variantes, sans changement des règles ou des compositions.
- Réexécution sans modification des fichiers ; reproduction des assets corrigés
  à partir des originaux et conservation de leur topologie.

Contrôle hors d’une partie interactive.

## Reproduction

```sh
python3 tools/repair-naval-raiders.py
node tools/check-naval-models.js
```

Le script utilise uniquement la bibliothèque standard Python et doit être
conservé avec son fichier JSON. Les composants sont identifiés dans ces exports
par leur nombre de sommets ; une nouvelle décimation exige de recalibrer les
identifiants et les raccords avant de réutiliser les transformations.
