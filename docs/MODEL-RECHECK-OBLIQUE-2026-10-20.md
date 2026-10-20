# Nouvelle passe sur les fichiers corrigés — vues obliques

État de départ : les 140 fichiers présents après la vérification précédente du
20 octobre, y compris ses sept corrections non encore commitées. Les fichiers
ont été identifiés par SHA-256 avant l’inspection.

## Inspection

- 140 sculptures rendues à nouveau sous quatre angles obliques, avec une plongée
  d’environ 27,5° : **560 vues supplémentaires**, toutes examinées.
- Les sept modèles repris à la passe précédente ont également été examinés en
  gros plan ; les autres raccords suspects ont reçu le même examen.
- Les couleurs séparent les composantes connexes. Les ouvertures du col, les
  faces de raccord des épaules et les poignets sont examinés séparément.
- Les vues sont recentrées après chaque rotation pour garder toute la silhouette
  dans le cadre. Le cadrage s’adapte à chaque sculpture et ne représente pas une
  comparaison à échelle fixe. L’orientation spéciale du Hunter est respectée.

## Neuf sculptures reprises

| Fichier | Correction confirmée par les gros plans |
| --- | --- |
| `shock_1` | Ensemble bras/arme avancé et recalé sur les épaules ; tête replacée au-dessus du logement du cou |
| `shock_2` | Ensemble bras/arme remonté et avancé sur les raccords ; tête recentrée |
| `shock_3` | Ensemble bras/épée orienté sur les raccords du torse incliné ; tête recentrée |
| `shock_4` | Bras portant l’arme recalé sur son épaule ; tête recentrée |
| `engineer` | Bras avec arme replacé en profondeur, ajustement du bras libre et tête replacée dans le col |
| `yeoman2_4` | Tête reculée et recentrée dans le logement du cou, au lieu de rester devant celui-ci |
| `mhi_mg` | Bras replacés sur les surfaces opposées correspondantes du torse ; arme et main de soutien réunies devant le corps |
| `mhi_hammer` | Bras et bouclier replacés sur les épaules ; main et marteau raccordés au véritable poignet |
| `mhi_polearm` | Bras replacés sur les épaules ; faible rotation des bras sur ces joints, puis recalage rigide de la hallebarde et de ses deux mains sur les deux poignets |

Les raccords des sept modèles précédemment retouchés ont donc été revérifiés :
les quatre Highland Heavy sont conservés ; les trois MHI nécessitaient encore la
reprise des bras et des armes décrite ci-dessus. Les 131 autres fichiers sont
identiques à ceux du début de cette passe.

## Méthode de recalage

Les bras utilisent leurs surfaces d’emboîtement avec le torse. Un ensemble lié
par une arme reste rigide : ses deux mains ne sont pas déplacées séparément.
Pour les logements sphériques, les centres et rayons sont estimés sur les
surfaces concaves et les rotules, en écartant les surfaces décoratives voisines.
La tête particulière de `shock_1` demande un repérage du cou en gros plan : son
masque ne doit pas être pris pour la rotule du cou.

Sur les MHI, les grandes faces planes des bras sont rapprochées des véritables
faces opposées du corps. Pour la hallebarde, la rotation des bras autour des
raccords d’épaule est d’environ 4,38°, puis l’arme et ses deux mains sont déplacées
ensemble : l’écart entre les centres des deux mains correspond ainsi à celui des
poignets sans étirer la sculpture. Pour le marteau, la main est repérée près du
bas du manche, distinctement de la tête de l’arme.

## Vérification finale

- **140 assets chargés** par Three.js et GLTFLoader embarqués ; **4 340 825 triangles**.
- **365 composantes connexes**, avec la même topologie qu’au début de la passe.
- Attributs finis, indices, bornes, échelles des nœuds et normales contrôlés.
  Les exports contiennent quelques normales nulles sur de très petites faces
  héritées de la décimation ; aucun recalage n’ajoute cette anomalie.
- **33 assemblages suivis par des sommets témoins** et **37 contraintes relatives**
  d’assise ou de raccord ; les contraintes des passes précédentes sont conservées.
- Les **24 nouvelles contraintes** rejettent les positions du début de cette
  passe et acceptent les nouvelles : elles ne vérifient pas uniquement un marqueur.
- Les neuf réparations sont reproduites depuis les sauvegardes de départ avec un
  résultat identique octet pour octet. Les matrices sont des rotations rigides,
  sans étirement. Les indices et attributs étrangers aux positions/normales sont conservés.
- La réexécution de toutes les passes de réparation laisse les 140 fichiers inchangés.
- Les contrôles spécifiques New Antioch et Heretic Naval Raiders sont également relancés.

Contrôle géométrique et visuel hors d’une partie interactive. Les changements de
cette passe sont locaux et ne sont pas automatiquement committés ou poussés.

## Reproduction

`python3 tools/repair-all-models.py` applique les poses de
`tools/oblique-model-joints.json` après les passes précédentes, avec le marqueur
indépendant `modelObliqueAssemblyV1`. `node tools/check-all-models.js` vérifie
l’état final et cumule les contraintes des différentes passes.
