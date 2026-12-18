Outil : npm i meshoptimizer ; node tools/stl2glb.js sortie.glb [--tris 30000] [--rot x|none] a.stl|a.obj b.stl::dx,dy,dz (Z haut -> Y haut avec --rot x). Kits modulaires : node tools/assemble-kits.js tools/kits.json (chemins à adapter). Puis régénérer models3d/<clé>.js (base64 du GLB).

Réparation des assemblages New Antioch (Python 3, sans STL ni dépendance) :
  python3 tools/repair-mhi.py
  python3 tools/repair-new-antioch.py
Exécuter dans cet ordre après une régénération des exports d’origine. Les marqueurs
GLB empêchent de déplacer deux fois les pièces. Les composants sont identifiés par
leur nombre de sommets : une nouvelle décimation exige de revoir ces identifiants
et les raccords visuellement avant de réutiliser les corrections.

Contrôle des 43 modèles New Antioch / Highland / Red Brigade avec le chargeur du jeu :
  node tools/check-new-antioch-models.js
Détails de la passe : docs/NEW-ANTIOCH-MODELS.md.

La seconde passe de repair-new-antioch.py utilise new-antioch-joints.json :
conserver ce fichier avec le script. Elle recale les véritables faces de raccord
et s’applique aussi aux assets déjà marqués par la première passe. Le contrôle
Node vérifie également les sommets témoins des 15 assemblages repris.

Heretic Naval Raiders (bande de base, Drowned Choir et Leviathan Shoal) :
  python3 tools/repair-naval-raiders.py
  node tools/check-naval-models.js
Conserver naval-raider-joints.json avec le script. La correction des trois
sculptures trooper est partagée avec les Heretic Troopers. Le contrôle charge
les dix assets, vérifie les raccords et les alias du registre réel.
Détails : docs/HERETIC-NAVAL-MODELS.md.

Toutes les sculptures :
  python3 tools/repair-all-models.py
  node tools/check-all-models.js
La réparation globale s’applique après les passes précédentes et utilise
all-model-joints.json. Le moteur standard Python model_assembly.py est partagé
avec la réparation navale. Le contrôle découvre tous les fichiers models3d,
vérifie leur présence dans le registre et valide les réparations précédentes.
Rapport et inventaire complet : docs/MODEL-AUDIT.md.

Nouvelle vérification du 20 octobre 2026 :
repair-all-models.py applique aussi recheck-model-joints.json après les corrections
initiales (marqueur indépendant modelRecheckAssemblyV1). Sept modèles sont repris :
les quatre hl_heavy et les trois mhi. check-all-models.js conserve les contraintes
des passes antérieures et contrôle treize références relatives entre les pièces,
en plus des positions témoins. Détails : docs/MODEL-RECHECK-2026-10-20.md.

Passe oblique supplémentaire sur l’état corrigé :
repair-all-models.py applique enfin oblique-model-joints.json (neuf modèles).
Le marqueur modelObliqueAssemblyV1 évite de répéter ces déplacements. Le contrôle
global vérifie désormais 37 contraintes relatives et 33 assemblages suivis.
Rapport : docs/MODEL-RECHECK-OBLIQUE-2026-10-20.md.

Effets faits dans Blender (tools/fx/) :
  ~/Applications/blender-5.3.1-linux-x64/blender -b -P tools/fx/warcross.py            (≈ 7 min, rendu Cycles sur le processeur)
  ~/Applications/blender-5.3.1-linux-x64/blender -b -P tools/fx/warcross.py -- --reuse (refait seulement la croix et la planche)
Grenade War-Cross : croix animée « Vol » (GLB) + planche WebP de l’explosion → models3d/warcross_fx.js, joués par warcross3d.js.
Images intermédiaires dans RawModels/fx/warcross/ (non versionné).
