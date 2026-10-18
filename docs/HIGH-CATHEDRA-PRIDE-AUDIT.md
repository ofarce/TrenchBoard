# High Cathedra of Pride — audit

Référence : règles anglaises fournies dans la conversation. Audit du 18 octobre 2026. La variante reste **partiellement automatisée** ; ne pas la marquer comme entièrement vérifiée.

## Recrutement et arsenal

- Limites contrôlées : Praetor/Sorcerer 0–1 chacun avec au moins un des deux, Hell Knights et Pit Locusts 0–3, Hunter et Saint 0–1.
- Correction : les Wretched doivent être strictement moins nombreux que les modèles DEMONIC.
- Correction : Troop Flag obligatoire à la création ; ajouté à la composition générée et vérifié lors de la validation.
- Correction : Torture Instrument vérifie DEMONIC plutôt que le nom de l’unité.
- Correction : Cloak remplace aussi l’armure intégrée du Hell Knight ou du Saint ; −3 au total, sans cumul, INNATE et immunité aux déplacements forcés. Sa limite reste comptabilisée.
- Les restrictions Glorious Light, Petals et Laurels sont vérifiées. Combat Helmet et Laurels ne peuvent pas être cumulés comme Headgear.
- Les restrictions de la liste Court héritée restent applicables, notamment celles du Sorcerer.

## Règles de partie

| Règle | Résultat |
| --- | --- |
| Superior | Ajouté : Wretched ami ou ennemi à 18 pouces, voyant le noble, +1 Péché à l’activation. |
| Non Pavebo | Corrigé : terrain ouvert et contact avec un couvert de hauteur réelle suffisante ; +2 Péchés. Mortal Suffering reste désactivé pour Pride. |
| Prideful | Ajouté : Yoke Fiend sans muzzle, NEGATE FEAR et retraite volontaire interdite. |
| Burning Shame | Corrigé : après un déplacement réel de retraite, choix du bénéficiaire par l’adversaire, avec possibilité de refuser. |
| Proud Standard | Ajouté aux attaques et aux probabilités affichées : critique sur 11+ tant qu’un porteur vivant et debout est présent. |
| Oppressive Brilliance | Aura de fin d’activation à 8 pouces conservée ; description du Saint corrigée et Aura of Sin remplacée. |
| Light of Samael | Corrigé : seuil de socle de 40 mm, recul D6 même À terre, immunité de la Cloak respectée. |
| Proud Defiance | Vérifié : dispense de moral même si le porteur est À terre, tant qu’il reste sur le champ de bataille. |
| Too Proud to Fall | Vérifié sur les jets de blessure, y compris Tough : paie 2, conserve le sang et Tough consommé. Voir limite ci-dessous. |
| Wounded Pride | Corrigé : compte le sang supplémentaire Feu/Gaz/Éclats ; reflète les marqueurs de sang plutôt que les marqueurs d’infection. |
| Glorious Light | Malus de −1 dé aux attaques vérifié. |
| Laurels of the Supreme | Ajouté : NEGATE SHRAPNEL et une bénédiction par activation si un ennemi visible est au moins 2 pouces plus bas. |
| Lightbringer Rifle | Bonus de +3 dés ajouté contre une cible debout au moins 2 pouces plus haut ; chute non automatisée. |
| Petals of Blood Roses | Ajouté : déplacement exactement D6 avec choix de direction, arrivée sur le plateau en ligne de vue, et réévaluation des victimes Blast. Interaction géométrique encore partielle, voir ci-dessous. |

## Limites restantes

1. **Lightbringer : chute automatique manquante.** Le moteur ne représente pas complètement les rebords, fenêtres et portes servant de points de chute. Le bonus d’altitude est calculé, mais la chute dans les 2 pouces doit encore être résolue manuellement.
2. **Too Proud to Fall : certaines mises À terre directes contournent la réaction.** Les jets de blessure passent par le bon mécanisme, mais des effets particuliers (barbelés, certains équipements et pouvoirs) affectent directement `down`. Leur traitement doit être centralisé pour une couverture complète.
3. **Petals : géométrie verticale partielle.** Les arrivées sur un autre socle ne sont pas interdites, mais le moteur ne représente pas la hauteur d’une figurine posée sur un autre socle. La validité de la ligne de vue reste celle du moteur de jeu. Les réactions successives à une même explosion et les nouvelles victimes dues à ces déplacements nécessitent encore une validation exhaustive.
4. **Campagne : persistance non gérée.** La conservation permanente de la Cloak et le rachat obligatoire d’un Troop Flag perdu ne sont pas simulés par un suivi de campagne. La validation de recrutement impose le drapeau présent.
5. **Décors : approximations existantes.** Non Pavebo emploie les empreintes et hauteurs disponibles ; les décors dépourvus de hauteur explicite utilisent la hauteur de leur type.

## Vérification reproductible

Ouvrir `tools/pride-check.html` dans Chromium : 44 contrôles ciblés (recrutement, restrictions, armures, activation, critique, moral, blessures, pouvoirs et équipements). Ce sont des tests de règles et non une validation visuelle ou une partie complète.

Non-régression : `tools/preset-check.html`, `tools/scenario-ai-check.html` et `tools/breathe-check.html` passent également. `git diff --check` ne signale aucune erreur d’espacement.
