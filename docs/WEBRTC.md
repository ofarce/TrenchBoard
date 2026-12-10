# Multijoueur Internet WebRTC — version expérimentale

## Périmètre livré

Deux humains, un navigateur hôte (Joueur 1) et un navigateur invité (Joueur 2), sans serveur de jeu ni serveur de signalisation. L’hôte prépare les deux bandes et le terrain. Les scénarios autorisés sont Escarmouche et Claim the Battlefield. Les autres scénarios et les parties à plus de deux joueurs restent locaux.

L’hôte arbitre les commandes et les dés. Les clients utilisent la même version des fichiers du jeu. Il faut faire confiance à l’hôte ; le protocole ne fournit pas de protection contre un hôte qui modifie son propre navigateur.

## Créer une partie

1. Ouvrir le jeu sur les deux ordinateurs, depuis une même version du dossier ou d’un hébergement statique HTTPS.
2. Chez le Joueur 1, cliquer **Jouer en ligne**, puis **1. Hôte : créer l’invitation**.
3. Transmettre le texte généré au Joueur 2 par une messagerie privée.
4. Chez le Joueur 2, ouvrir **Jouer en ligne**, coller l’invitation dans le champ reçu et cliquer **2. Invité : créer la réponse**.
5. Transmettre la réponse au Joueur 1, qui la colle et clique **3. Hôte : valider la réponse**.
6. Une fois la connexion établie, fermer les fenêtres de connexion. L’hôte configure les deux bandes humaines, choisit Escarmouche ou Claim the Battlefield, puis prépare le terrain.
7. L’hôte commence le déploiement. Chaque joueur contrôle ensuite sa propre bande. Les choix de protection, de relance et de ressources sont envoyés à leur destinataire.

Les invitations et réponses sont maintenant des codes compacts commençant par `TC1.` : le SDP complet est compressé avec DEFLATE, puis encodé en Base64url. Les anciennes invitations JSON restent acceptées. Les retours à la ligne ajoutés par une messagerie sont tolérés. Sur un navigateur sans compression native, la génération conserve le format JSON. La lecture des codes compacts nécessite un navigateur récent.

Un code de quelques chiffres nécessiterait un service de rendez-vous stockant les informations de connexion. Ici, le code les contient directement : sa longueur dépend notamment des candidats réseau. Aucun candidat ni secret n’est supprimé pour le raccourcir. La décompression est limitée en taille et les codes corrompus sont refusés.

La génération attend la collecte complète des candidats ICE : elle peut prendre plusieurs secondes. Une invitation contient les informations de connexion et un secret d’accès à la seconde place. Ne la publiez pas.

## STUN et TURN

La configuration initiale utilise `stun:stun.l.google.com:19302`, contacté à la création de la connexion. Il est possible de le remplacer par un autre service. `[]` permet de tester une connexion locale sans STUN.

STUN ne relaie pas la partie. Certains NAT, réseaux mobiles ou pare-feu empêchent néanmoins la connexion directe. Pour ces réseaux, renseigner un serveur TURN accessible aux deux joueurs, avec les identifiants fournis par son opérateur :

```json
[
  {"urls": "stun:stun.example.org:3478"},
  {
    "urls": "turns:turn.example.org:5349",
    "username": "identifiant-temporaire",
    "credential": "secret-temporaire"
  }
]
```

Ces adresses sont des exemples à remplacer. Le projet ne déploie aucun TURN et ne fournit aucun abonnement ni identifiant de relais. Aucun identifiant TURN n’est enregistré par le jeu. Sans TURN, le fonctionnement sur tous les réseaux Internet n’est pas garanti.

### Diagnostiquer une connexion impossible

Dans la fenêtre réseau, ouvrir **Diagnostic de connexion** sur les deux ordinateurs. Le rapport indique si le code de l’autre joueur a été importé, les états ICE et les nombres d’adresses locales, publiques et de relais. Le bouton **Copier le diagnostic** copie uniquement ces informations et les codes d’erreur des services : aucune adresse IP, invitation, session ou donnée d’authentification n’y figure.

Pour un premier essai sur le même Wi-Fi :

1. Garder l’onglet hôte ouvert. Créer une seule nouvelle invitation et la transmettre.
2. L’invité crée une réponse à cette invitation. L’hôte importe cette réponse sans recréer d’invitation entre-temps.
3. Vérifier que les deux rapports indiquent « code de l’autre joueur : importé » et contiennent des adresses de connexion.
4. Si l’échange échoue encore, essayer la configuration `[]` sur les deux ordinateurs puis recommencer tout l’échange. Ce test utilise les adresses locales disponibles et ne fournit pas de relais.
5. Vérifier si le réseau est un Wi-Fi invité ou isole les appareils. Être sur le même nom de réseau ne garantit pas que les appareils puissent communiquer entre eux.

Une erreur STUN/TURN seule ne démontre pas la cause de l’échec : une autre adresse peut fonctionner. Si aucun chemin direct ne passe, il faut changer de réseau ou utiliser un relais TURN accessible. Le diagnostic ne configure pas le réseau à la place de l’utilisateur.

## Coupure et reprise

Si l’invité perd sa connexion, conserver l’onglet de l’hôte ouvert. L’invité peut conserver ou actualiser son onglet : son identité est gardée pour cette session de navigateur. L’hôte crée une nouvelle invitation ; l’invité la traite, puis l’hôte valide la nouvelle réponse. Le choix en attente conserve son identifiant et sa promesse côté hôte. Le bouton **Connexion / reconnecter** reste accessible dans le dialogue de choix.

Si l’hôte a redémarré et créé une nouvelle session, l’invité peut coller sa nouvelle invitation puis cliquer sur « Créer la réponse ». Une confirmation propose de quitter l’ancienne session. Annuler conserve la connexion et l’état actuels ; accepter remplace l’identité mémorisée et efface uniquement l’affichage de l’ancienne partie. Exporter auparavant le point de reprise si nécessaire. Une invitation pour la même session avec un secret différent reste refusée.

L’hôte bloque les nouvelles commandes lorsqu’il n’a plus de pair connecté. Une résolution déjà engagée peut atteindre son prochain point d’attente. L’invité reçoit l’état officiel à la reconnexion.

Une actualisation ou une fermeture de l’onglet hôte détruit les continuations JavaScript : la reprise exacte au milieu d’une action n’est pas implémentée. Utiliser la dernière sauvegarde stable de l’hôte, ou la copie reçue par l’invité, puis créer une nouvelle session. La copie invitée peut être exportée depuis la fenêtre réseau ; elle est aussi conservée sous la clé locale `tc_network_checkpoint_v1`. Elle ne remplace pas la sauvegarde locale habituelle.

Pour reprendre un fichier : ouvrir une page locale neuve, importer la sauvegarde, puis héberger lorsque le moteur attend une action humaine stable. Une décision qui n’avait pas encore atteint un point sauvegardable n’est pas récupérable depuis cette copie.

## Architecture

- `webrtc.js` : connexion ICE, offre/réponse manuelle, canal fiable ordonné, fragmentation, contrôle du tampon et limites de taille.
- `online.js` : identité de session, attribution des places, commandes autorisées, révisions, dédoublonnage, décisions, dés, synchronisation et interface.
- `askFor(side, ...)` : destinataire explicite des décisions. Hors ligne, utilise le dialogue existant.
- `persistence.js` : codec de graphes partagé, avec validation des références et des clés.

L’invité envoie uniquement des commandes nommées ; aucun code transmis n’est évalué. L’hôte valide le destinataire, la révision, les paramètres et les conditions d’entrée des actions. Les commandes portent des identifiants uniques. Les réponses aux décisions transportent un indice ; la valeur originale, notamment une référence d’unité, reste chez l’hôte.

Les états sont complets, fragmentés en petits messages et envoyés avec contrôle du tampon. Les instantanés concurrents sont regroupés. Les références partagées entre unités, cibles et activation sont préservées. Les caméras ne sont pas transmises. L’invité ne lance pas la boucle de règles ni la reprise automatique des sauvegardes de l’hôte.

Le rendu des trajectoires utilise encore le moteur historique : les déplacements sont synchronisés sous forme d’états, sans interpolation réseau dédiée. L’orientation manuelle et les replays sont désactivés dans la session en ligne ; l’annulation d’une sélection vierge reste disponible, contrairement à l’annulation d’une action résolue.

## Validation

```sh
node tools/webrtc-test.cjs
```

Tests du transport, des invitations, du codec, des commandes périmées, des doubles commandes et des décisions adverses.

Le test navigateur `tools/webrtc-smoke.cjs` utilise Playwright installé séparément et un navigateur Chromium :

```sh
python3 -m http.server 8765 --bind 127.0.0.1
NODE_PATH=/chemin/vers/node_modules BROWSER_BIN=/chemin/vers/chromium node tools/webrtc-smoke.cjs
```

Il ouvre deux pages isolées, réalise une négociation WebRTC réelle avec ICE local, teste le déploiement, le déplacement, une réaction interrompue, la reconnexion après actualisation de l’invité, les dés et la fin de partie. Les tests sur deux fournisseurs Internet et un relais TURN restent nécessaires avant de présenter cette version comme validée pour tous les réseaux.

## Évolutions restantes

- Préparation indépendante des bandes et validation « Prêt » dans un salon partagé.
- Résolutions persistables à toutes les étapes, pour reprendre exactement après fermeture de l’hôte.
- Scénarios supplémentaires, avec filtrage des informations secrètes avant envoi.
- Validation systématique des capacités de chaque faction, animations réseau et plusieurs invités.
- Migration automatique de l’hôte et annulation consensuelle.

Le moteur n’est pas encore extrait en module indépendant du DOM : cette version raccorde les entrées existantes à un arbitre unique dans le navigateur hôte.

## Résultats des vérifications locales

- Quatorze tests automatisés du transport, du diagnostic, des codes compacts, du codec et de l’arbitrage : réussis.
- Deux navigateurs Chromium isolés : négociation WebRTC réelle, déploiement, initiative, déplacement, tir, dés partagés, actualisation de l’invité puis reconnexion pendant une décision et partie complète réussis. Connexion testée sur la même machine, sans STUN ni TURN.
- Parties locales contre l’IA sur Claim, Supply et Train : réussies avec l’outil `scenario-ai-smoke.js` existant.
- Visibilité et couvert : neuf vérifications réussies.
- Les pages historiques `scenario-ai-check.html`, `pride-check.html` et `breathe-check.html` échouent déjà sur la version d’origine par absence de `lootersActive` dans leur chargement de scripts. `preset-check.html` échoue déjà sur l’équipement Torture Instrument d’un Hell Knight. Ces mêmes échecs ont été reproduits avant et après la modification.
- Les deux joueurs doivent charger la même version de règles (`RULES_VERSION.id` dans `data.js`) : elle est échangée dans `HELLO` / `WELCOME`, et une différence interrompt la connexion avec un message explicite.
