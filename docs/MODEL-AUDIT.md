# Contrôle de toutes les sculptures

Dernier état : [passe oblique sur les fichiers corrigés](MODEL-RECHECK-OBLIQUE-2026-10-20.md), avec neuf reprises et 37 contraintes de raccord.

Une [nouvelle vérification du 20 octobre](MODEL-RECHECK-2026-10-20.md) reprend les fichiers corrigés et apporte sept ajustements supplémentaires.

Passe du 19 octobre 2026 : **140 sculptures embarquées, toutes contrôlées**.
Les 140 fichiers correspondent aux clés enregistrées dans les tables de modèles
du jeu, variantes régionales incluses. Les corrections précédentes de New Antioch
et des Heretic Naval Raiders sont conservées.

## Corrections supplémentaires

- **Amalgam** : l’export était encore en Z vertical et apparaissait couché.
  Rotation de l’ensemble vers Y vertical, normales comprises, et fermeture du
  petit raccord restant sur le bras portant l’arme. Les pieds déterminent à
  nouveau correctement la base de la sculpture et la peinture par hauteur.
- **Brazen Bull** : recalage des deux armes sur les véritables faces planes
  d’emboîtement, puis remise en place de l’épaulière détachée sur le joint nu.
  Un simple rapprochement des surfaces les plus proches aurait laissé les armes
  au mauvais endroit.
- **Anchorite Shrine** : fermeture de la jonction de la scie, ajustement du bras
  gauche et assise de la flèche sur le sommet de la cabine.

Les autres sculptures ont été conservées : les éléments volontairement séparés
(socles, chaînes, décorations) ne sont pas assimilés à des membres flottants.
La silhouette verticale de l’Amalgam a aussi été comparée à la
[fiche du fabricant](https://only-games.co/products/trench-crusade-amalgam-the-black-grail).

## Vérifications

- Catalogue de 420 vues : face, dos et profil pour chaque sculpture, avec rendu
  logiciel à tampon de profondeur et couleurs distinctes par composant.
- Respect des attributs entrelacés, des scènes embarquées et de l’orientation
  particulière du Hunter utilisée par le jeu.
- Inventaire des composantes connexes, contrôle numérique des écarts suspects,
  puis gros plans et inspection des véritables surfaces de raccord.
- Chargement effectif des 140 assets avec les bibliothèques Three.js et
  GLTFLoader embarquées, soit **4 340 825 triangles** ; contrôle des attributs,
  indices, bornes et sommets témoins des réparations.
- Vérification que les tables de modèles ne référencent aucun fichier absent.
- Conservation de la topologie, reproduction des corrections depuis les assets
  sauvegardés et réexécution sans modification des fichiers déjà réparés.

Contrôle hors d’une partie interactive. Les scripts de réparation utilisent
uniquement la bibliothèque standard Python ; le jeu conserve son fonctionnement
sans serveur ni installation supplémentaire.

## Reproduction

Pour reconstruire les corrections depuis les exports d’origine :

```sh
python3 tools/repair-mhi.py
python3 tools/repair-new-antioch.py
python3 tools/repair-naval-raiders.py
python3 tools/repair-all-models.py
node tools/check-all-models.js
```

Le moteur commun `tools/model_assembly.py` déplace uniquement les composants
explicitement désignés dans les manifestes JSON et actualise leurs normales et
leurs bornes. Le marqueur `globalModelAssemblyV1` empêche de répéter les
transformations de cette passe. Une nouvelle décimation nécessite de recalibrer
les identifiants des composants et les positions de raccord.

## Inventaire contrôlé

Les noms ci-dessous sont les clés exactes des fichiers de sculptures. « Conservé »
signifie inchangé pendant cette passe globale, y compris lorsqu’une réparation
avait déjà été appliquée lors des passes précédentes.

| Sculpture | Résultat de cette passe |
| --- | --- |
| `alchemist` | Conservé |
| `amalgam` | Corrigé |
| `anointed_axe` | Conservé |
| `anointed_flamer` | Conservé |
| `artillerywitch` | Conservé |
| `assassin` | Conservé |
| `azeb_1` | Conservé |
| `azeb_2` | Conservé |
| `azeb_3` | Conservé |
| `azeb_4` | Conservé |
| `bull` | Corrigé |
| `castigator` | Conservé |
| `cath` | Conservé |
| `chorister` | Conservé |
| `communicant` | Conservé |
| `corpseguard_1` | Conservé |
| `corpseguard_2` | Conservé |
| `crimson` | Conservé |
| `deathcommando` | Conservé |
| `dog` | Conservé |
| `engineer` | Conservé |
| `faris` | Conservé |
| `flythrall_1` | Conservé |
| `flythrall_2` | Conservé |
| `flythrall_3` | Conservé |
| `gh_butcher_1` | Conservé |
| `gh_butcher_2` | Conservé |
| `gh_butcher_3` | Conservé |
| `gh_butcher_4` | Conservé |
| `gh_butcher_5` | Conservé |
| `gh_gula_1` | Conservé |
| `gh_gula_2` | Conservé |
| `gh_hound_1` | Conservé |
| `gh_hound_2` | Conservé |
| `gh_husk_1` | Conservé |
| `gh_husk_2` | Conservé |
| `gh_husk_3` | Conservé |
| `gh_husk_4` | Conservé |
| `gh_matagot` | Conservé |
| `gh_maw_1` | Conservé |
| `gh_maw_2` | Conservé |
| `gh_thrall_1` | Conservé |
| `gh_thrall_2` | Conservé |
| `gh_thrall_3` | Conservé |
| `gh_thrall_4` | Conservé |
| `gh_thrall_5` | Conservé |
| `gh_thrall_6` | Conservé |
| `gh_thrall_7` | Conservé |
| `gh_thrall_8` | Conservé |
| `gh_thrall_9` | Conservé |
| `guardian` | Conservé |
| `hellknight_1` | Conservé |
| `hellknight_2` | Conservé |
| `hellknight_3` | Conservé |
| `herald` | Conservé |
| `hereticpriest` | Conservé |
| `hl_cleric` | Conservé |
| `hl_engineer` | Conservé |
| `hl_heavy_1` | Conservé |
| `hl_heavy_2` | Conservé |
| `hl_heavy_3` | Conservé |
| `hl_heavy_4` | Conservé |
| `hl_lieutenant` | Conservé |
| `hl_shock_1` | Conservé |
| `hl_shock_2` | Conservé |
| `hl_shock_3` | Conservé |
| `hl_sniper` | Conservé |
| `hl_yeoman_1` | Conservé |
| `hl_yeoman_2` | Conservé |
| `hl_yeoman_3` | Conservé |
| `hl_yeoman_4` | Conservé |
| `hl_yeoman_5` | Conservé |
| `homunculus` | Conservé |
| `hound_1` | Conservé |
| `hound_2` | Conservé |
| `hunter` | Conservé |
| `janissary_1` | Conservé |
| `janissary_2` | Conservé |
| `janissary_3` | Conservé |
| `janissary_4` | Conservé |
| `lieutenant` | Conservé |
| `lion` | Conservé |
| `locust` | Conservé |
| `mamluk` | Conservé |
| `medic` | Conservé |
| `mhi_hammer` | Conservé |
| `mhi_mg` | Conservé |
| `mhi_polearm` | Conservé |
| `monk` | Conservé |
| `observer` | Conservé |
| `pilgrim_1` | Conservé |
| `pilgrim_2` | Conservé |
| `pilgrim_3` | Conservé |
| `pilgrim_4` | Conservé |
| `plagueknight` | Conservé |
| `praetor` | Conservé |
| `prisoner_1` | Conservé |
| `prisoner_2` | Conservé |
| `rb_cleric` | Conservé |
| `rb_lieutenant` | Conservé |
| `rb_medic` | Conservé |
| `saint` | Conservé |
| `sapper` | Conservé |
| `shock_1` | Conservé |
| `shock_2` | Conservé |
| `shock_3` | Conservé |
| `shock_4` | Conservé |
| `shrine` | Corrigé |
| `sineater` | Conservé |
| `sniper_mg` | Conservé |
| `sniper_s` | Conservé |
| `sorcerer` | Conservé |
| `stigmaticnun` | Conservé |
| `thrall_1` | Conservé |
| `thrall_2` | Conservé |
| `thrall_3` | Conservé |
| `thrall_4` | Conservé |
| `trenchcleric` | Conservé |
| `trooper_1` | Conservé |
| `trooper_2` | Conservé |
| `trooper_3` | Conservé |
| `tumours` | Conservé |
| `warlock` | Conservé |
| `warprophet` | Conservé |
| `warwolf` | Conservé |
| `witchburner` | Conservé |
| `wretched` | Conservé |
| `yeoman2_1` | Conservé |
| `yeoman2_2` | Conservé |
| `yeoman2_3` | Conservé |
| `yeoman2_4` | Conservé |
| `yeoman_b1` | Conservé |
| `yeoman_b2` | Conservé |
| `yeoman_b3` | Conservé |
| `yeoman_s2` | Conservé |
| `yeoman_s3` | Conservé |
| `yokefiend_1` | Conservé |
| `yokefiend_2` | Conservé |
| `yokefiend_3` | Conservé |
| `yubazi` | Conservé |
