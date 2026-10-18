# Trench Lines

Disposition `trenchlines`, proposée dans Claim No Man’s Land, Supply Raid et Escarmouche libre. Les scénarios à champ de bataille imposé (Armoured Train et Don’t Breathe) conservent leur disposition dédiée. Trench Warfare reste désactivé.

Les tranchées sont posées en premier : la première rejoint un bord, chaque suivante rejoint le réseau existant. Deux lignes avec traverses forment un réseau continu entre deux bords opposés. Le générateur fonctionne sur les plateaux 36″ et 48″. Chaque clic sur « Régénérer le terrain » tire également un nouveau tracé du réseau (largeur, positions des lignes et traverses, orientation lorsque les objectifs le permettent), tout en conservant les objectifs fixes et les espacements réglementaires. Les entrées et sorties n’ont pas de paroi ni de sacs de sable fermant le passage au bord du plateau. Le rendu utilise les tranchées creusées en 3D existantes.

Les seuls autres types autorisés sont les angles en ruine, les terrains dangereux, les terrains difficiles et les monuments. Il faut au moins deux pièces de chacun ; une pièce dont la largeur ou la longueur dépasse strictement 8″ compte pour deux. Chaque pièce doit être à au moins 1″ des tranchées et 3″ des autres décors. Aucun petit décor supplémentaire n’est ajouté automatiquement dans les zones de déploiement. Claim conserve ses cinq objectifs, chacun doté d’un angle en ruine.

Un jet d’opposition désigne le joueur responsable de la préparation. L’éditeur propose uniquement les types autorisés et contrôle les connexions, les limites du plateau et les espacements. Avant le déploiement, il vérifie également les minimums et l’existence d’un chemin continu pour un socle de 1″ entre les bords opposés. Les raccords automatiques des autres dispositions ne modifient pas ce réseau.

Tests : ouvrir `tools/trenchlines-check.html`. La page vérifie notamment 45 générations sur différentes graines, tailles et configurations d’objectifs, puis les refus de placement, le décompte des grandes pièces, la palette et les ouvertures aux bords.
