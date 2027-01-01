# Aeris FPV

Cockpit web local en français pour consulter la télémétrie USB d’un DJI Avata 2 sur Mac et s’entraîner au pilotage en simulation.

**Aucune commande de vol ne part vers le drone.** Les mesures USB réelles apparaissent uniquement dans le panneau bleu de télémétrie. Le paysage, la carte, le niveau de batterie et les instruments du simulateur sont fictifs.

![Cockpit Aeris en vol de démonstration](docs/cockpit.png)

## Démarrer

Le simulateur et le diagnostic de présence USB fonctionnent avec Node.js 22 ou plus récent, sans paquet npm supplémentaire.

```sh
git clone https://github.com/nicolashedoire/aeris-fpv.git
cd aeris-fpv
npm start
```

Ouvrez [Aeris sur cet ordinateur](http://127.0.0.1:4287). Sur Mac, vous pouvez aussi double-cliquer sur `Lancer Aeris.command`. Gardez le terminal ouvert pendant l’utilisation. Pour arrêter le serveur, utilisez Ctrl+C. Si le port est occupé, lancez par exemple `PORT=4290 npm start`.

## Télémétrie réelle sur macOS

Le récepteur facultatif nécessite un compilateur C, libusb 1.0 et pkg-config. Avec les outils en ligne de commande Apple, Homebrew et Node déjà installés, exécutez ces commandes dans le dossier du projet.

```sh
brew install libusb pkgconf
npm run usb
npm start
```

Reliez directement l’Avata 2 sous tension au Mac par USB. Ouvrez le [panneau de télémétrie](http://127.0.0.1:4287/#usb) ou cliquez sur le nom de l’appareil en bas à gauche. Le récepteur attend les messages spontanés. Fermer le panneau, masquer l’onglet ou choisir **Arrêter** interrompt la lecture. Une session dure deux minutes au maximum. Vous pouvez ensuite la relancer.

- Si le panneau affiche **Goggles 3 · Casque seul**, le Mac voit uniquement le casque. Branchez directement le drone puis cliquez sur **Relancer**. Avec un drone et un casque reconnus, le lecteur sélectionne le drone. Le branchement simultané a été testé sur des données fictives uniquement.
- Les deux contrôles d’intégrité et la taille de chaque message sont vérifiés avant affichage. Les mesures sont effacées après 2,5 secondes sans mise à jour. Le mode USB ne se rabat jamais sur des données de simulation.
- Le décodage de la hauteur relative, de la vitesse et de l’attitude est expérimental. La compatibilité dépend du matériel et du micrologiciel. Vérification au repos uniquement. Les axes et les unités en mouvement restent à valider. Ne pas utiliser pour naviguer, piloter ou déterminer si les moteurs sont à l’arrêt.
- Les coordonnées, identifiants, données brutes et champs de batterie ne sont ni publiés par le serveur ni enregistrés dans le journal. Le lecteur ne détache aucun pilote et ne modifie pas la configuration du drone.
- Un message de liaison occupée peut signaler une autre fenêtre active ou une autre application qui utilise déjà le canal. Si le module natif manque, le simulateur reste disponible.

## Moteur avant droit simulé

Ouvrez **Moteur** dans la barre de navigation, ou le [panneau du moteur](http://127.0.0.1:4287/#moteur). Sur mobile, vous pouvez aussi choisir **Simulation** puis **Simuler le moteur avant droit**.

Cliquez sur **Démarrer** pour animer le seul moteur avant droit, en vert sur la vue de dessus. **Arrêter** interrompt immédiatement la simulation. Chaque essai se termine automatiquement après cinq secondes. Fermer le panneau, masquer l’onglet ou quitter la fenêtre interrompt aussi l’essai, sans reprise automatique. L’animation fonctionne sans drone et n’envoie aucune commande USB.

## Archives SkyMind

La [fiche de vérification de l’arrêt](docs/verification-arret.md) précise les mesures à demander à un atelier et comment comparer un relevé de vitesse avec une trace USB du même essai. Les archives disponibles ne permettent pas de déterminer la cause de l’arrêt observé.

Le [compte rendu des essais USB au banc](docs/skymind-essais-au-banc.md) rassemble les observations des quatre moteurs du 5 novembre 2026 et l’analyse du journal du 12. L’intervalle de 207,2 ms relevé sur le Mac ne mesure pas la durée de rotation. Un [outil hors ligne](tools/verify-skymind.mjs) permet de contrôler les trois journaux de la reprise et de retrouver le [résultat agrégé](docs/skymind-verification.json).

La [chronologie publique](tools/hobbits/chronologie.csv) permet de reproduire la [vérification avec Hobbits](docs/skymind-essais-au-banc.md#contrôle-de-la-chronologie-avec-hobbits) sans drone. Le [contrôle LIEF](tools/verify-lief.py) compare une bibliothèque locale à la référence du 12 novembre. Ces deux outils sont facultatifs.

## Premier vol simulé

- **Vol démo** effectue un circuit automatique de 43 secondes depuis la base jusqu’à environ 62 m de distance et 17 m de hauteur, puis revient se poser. Agissez sur un axe pour reprendre la main.
- **Décoller** stabilise le drone virtuel à 2,5 m. Choisissez Ciné, Normal ou Sport pour des vitesses horizontales maximales de 4, 9 ou 16 m/s.
- **Retour** rejoint le point H et atterrit. **Atterrir** lance une descente à la position actuelle. Le rayon d’exercice est de 180 m et le plafond de 90 m.
- Cliquez sur la carte pour voir la trajectoire. L’ouverture d’un panneau, le changement de fenêtre ou la perte d’une commande tactile suspend le vol. Utilisez **Reprendre** pour continuer.

| Commande | AZERTY | QWERTY |
| --- | --- | --- |
| Monter / descendre | Z / S | W / S |
| Pivoter à gauche / à droite | Q / D | A / D |
| Avancer / reculer | ↑ / ↓ | ↑ / ↓ |
| Translation latérale | ← / → | ← / → |
| Pause et reprise en vol | Espace | Espace |
| Photo ou démarrage et arrêt vidéo | C | C |
| Plein écran | F | F |

Utilisez les manches à la souris ou avec deux doigts. Pour une manette à deux sticks, activez **Manette de jeu standard** dans les réglages, puis appuyez sur un bouton avec les axes centrés. Le navigateur doit la reconnaître avec le profil Gamepad standard. La compatibilité avec une radiocommande DJI n’a pas été vérifiée.

## DJI Avata 2

Les [trois planches sur fond bleu quadrillé](docs/avata-2/README.md) présentent l’électronique embarquée et le rôle des variateurs entre le calculateur, la batterie et les moteurs. La troisième planche distingue le trajet USB non confirmé de la consigne et de l’alimentation du moteur avant droit.

DJI indique que [l’Avata 2 ne prend pas en charge les SDK Mobile, Windows ou Onboard](https://support.dji.com/help/content?customId=01700000763&lang=en&paperDocType=ARTICLE&re=US&spaceId=17). Sa [FAQ](https://www.dji.com/fr/avata-2/faq) décrit le transfert de fichiers vers un ordinateur par USB et les accessoires nécessaires au vol réel.

| Casque | Commande compatible |
| --- | --- |
| Goggles 3 ou Goggles N3 | RC Motion 3 ou FPV Remote Controller 3 |
| Goggles 2 ou Goggles Integra | RC Motion 2 ou FPV Remote Controller 2 |

L’Avata 2 et les Goggles 3 observés partagent leurs identifiants USB de fabricant et de produit. Le diagnostic macOS lit le registre avec `ioreg` et distingue les profils d’après le début du nom de produit. Il renvoie `status`, `storage` et, en cas de détection, une catégorie `source`. Le nom complet ne quitte jamais le Mac. Le lecteur natif revérifie le profil avant d’ouvrir l’interface de télémétrie. Un modèle inconnu ou une sélection ambiguë bloque la lecture. Cette reconnaissance expérimentale ne certifie pas l’identité de l’appareil. Le récepteur de télémétrie est distinct et reste inactif tant que son panneau est fermé. Les autres systèmes peuvent exécuter le simulateur sans détection USB.

## Médias et données locales

- Le serveur écoute uniquement sur `127.0.0.1`. Il fournit les ressources du cockpit et le diagnostic en lecture seule. Pas de compte, de télémétrie distante ni de service tiers requis.
- Dans **Médias**, choisissez les photos et vidéos sur votre ordinateur ou le disque du drone. Le navigateur les lit localement selon les codecs disponibles. Retirer un média de la galerie conserve le fichier d’origine.
- Les captures du simulateur montrent le paysage sans instruments. La vidéo est muette, limitée à deux minutes par prise et dépend de MediaRecorder. Téléchargez les prises avant de recharger ou fermer la page.
- Le journal conserve les 30 derniers bilans de simulation dans le stockage local du navigateur. Les trajectoires détaillées restent en mémoire.

## Développement

`npm test` lance les tests du simulateur, du diagnostic USB, du serveur et du vérificateur d’archives avec le lanceur intégré à Node.js. Les tests utilisent des périphériques fictifs. La commande `npm run usb` vérifie également le décodeur sur une trame fictive et des données altérées avant de compiler le récepteur.

- `src/flight.js` calcule le mouvement, les limites et le vol automatique. Ce modèle simplifié ne simule ni les obstacles ni l’aérodynamique exacte de l’appareil.
- `src/scene.js` projette le panorama sur un cylindre et un plan d’eau dans WebGL 2. La vue arrière réutilise le paysage en miroir. Un rendu Canvas prend le relais sans WebGL.
- `src/map.js` dessine une carte fictive. Elle ne sert pas à la navigation réelle.
- `native/listen.c` lit le canal entrant uniquement. `native/telemetry.h` limite le décodage aux sept champs admis. Le format général des données OSD est décrit dans [les travaux de Christof sur la télémétrie DJI](https://www.digidow.eu/publications/2021-christof-masterthesis/Christof_2021_MasterThesis_DJIProtocolReverseEngineering.pdf#page=56).
- `server/usb.mjs` gère la détection. `server/telemetry.mjs` renvoie les mesures validées par un flux NDJSON local. Ces modules sont indépendants du moteur de simulation.

### Ressources

Le [panorama](public/atlantic.png) a été généré avec ImageGen à partir de cette [description](docs/landscape-prompt.txt). Les polices [Manrope](docs/licenses/manrope.txt) et [JetBrains Mono](docs/licenses/jetbrains-mono.txt) et les [icônes Lucide](docs/licenses/lucide.txt) sont incluses avec leurs licences. Mention intégrée à la police Manrope © 2019 The Manrope Project Authors. Projet indépendant de DJI.
