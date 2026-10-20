# Nouvelle vérification des modèles — 20 octobre 2026

Cette passe a été complétée par une [nouvelle inspection oblique](MODEL-RECHECK-OBLIQUE-2026-10-20.md).

Base : commit `abe7f82`, donc les fichiers déjà corrigés lors des passes précédentes.
Les **140 sculptures** ont été rendues et inspectées à nouveau sous quatre angles
(face, dos et deux profils), soit **560 vues**, avec couleurs par composante.
Les pièces ambiguës ont aussi été examinées à une résolution trois fois supérieure.
L’orientation spéciale du Hunter et les attributs entrelacés du Wretched sont respectés.

## Défauts confirmés et corrections

| Modèle | Reprise |
| --- | --- |
| hl_heavy_1 | Bras sous les épaulières et tête dans le logement du col |
| hl_heavy_2 | Tête dans le col ; conservation du raccord des bras de la passe précédente |
| hl_heavy_3 | Bras sous les épaulières et tête abaissée puis centrée dans le col |
| hl_heavy_4 | Bras sous les épaulières et tête recentrée dans le col |
| mhi_hammer | Tête abaissée dans le col blindé |
| mhi_mg | Tête abaissée dans le col blindé |
| mhi_polearm | Assise de la tête dans le col blindé |

Pour les trois ensembles de bras Highland repris, les surfaces planes opposées
ont été identifiées sur chaque épaule. Une transformation rigide commune conserve
les deux mains et l’arme solidaires. L’écart entre les centres des faces de raccord
passe d’environ 15–17 mm à moins de 0,5 mm. La légère différence de largeur entre
les exports est conservée plutôt que de déformer les membres.
Les têtes sont placées dans le logement du col, sans les confondre avec les
échappements du paquetage. Les 133 autres fichiers restent identiques à la base.

## Limite des anciens tests et renforcement

Les positions témoins des anciens tests confirmaient l’application d’une
transformation, même si la position choisie était incorrecte. Une distance minimale
entre composants n’est pas suffisante non plus : un bras peut toucher une pièce
du torse tout en manquant sa véritable épaule.

Le contrôle global conserve désormais les composants et marqueurs des passes
successives pour un même modèle. Il vérifie en plus **13 contraintes relatives** :
les six centres de faces des épaules et sept références d’assise tête/col.
Pour une tête, la référence relie son sommet inférieur à un point barycentrique du
logement du corps ; cette mesure limite sa position dans le logement, sans exiger
que ce sommet précis touche le fond du col. Les seuils reflètent cette géométrie.
Chaque contrainte a été vérifiée sur l’ancienne et la nouvelle géométrie : les
13 rejettent l’état précédent et acceptent l’état corrigé.

## Vérification finale

- Chargement des 140 assets par Three.js et GLTFLoader embarqués : **4 340 825 triangles**.
- Registres, attributs finis, indices, bornes, marqueurs, positions témoins et raccords vérifiés.
- Topologie et attributs étrangers aux positions/normales conservés.
- Reproduction des sept corrections depuis les fichiers du commit de base : résultat identique octet pour octet.
- Réexécution des corrections sans modification supplémentaire.
- Contrôle géométrique hors d’une partie interactive ; le catalogue utilise un rendu logiciel.

Reproduction : `python3 tools/repair-all-models.py`, puis `node tools/check-all-models.js`.
Les poses supplémentaires et contraintes se trouvent dans `tools/recheck-model-joints.json`.
