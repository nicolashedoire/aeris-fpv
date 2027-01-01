# SkyMind · Essais USB du DJI Avata 2

**Les observations du 5 novembre 2026 confirment que les quatre moteurs ont tourné séparément au banc.** Le drone était relié directement au Mac en USB et les quatre hélices étaient retirées. Les éléments conservés ne permettent pas de déterminer ce qui a arrêté chaque rotation ni d’en garantir la durée.

## 5 novembre · Ce que l’opérateur a observé

Les échanges décrivent un essai de maintenance visant un moteur à la fois. Le tableau reprend les positions signalées sur cet appareil. La numérotation provient des observations de l’époque et ne constitue pas une spécification DJI.

| Repère historique | Position sur le drone | Observation |
| --- | --- | --- |
| 1 | Avant droit | Après une tentative sans mouvement, rotation puis arrêt. Une tentative prévue plus courte a semblé durer autant que la précédente. |
| 2 | Avant gauche | Rotation confirmée par l’opérateur. |
| 3 | Arrière gauche | Rotation confirmée par l’opérateur. |
| 4 | Arrière droit | Rotation confirmée par l’opérateur. |

L’opérateur a ensuite confirmé que les moteurs étaient arrêtés. Aucun relevé de vitesse de rotation ne permet de dater l’arrêt de chacun. Les observations ne valident ni la régulation en vol ni le décollage par USB.

### Pièces d’origine à retrouver

L’inventaire et les échanges mentionnent ces fichiers. Aucun exemplaire complet n’a été retrouvé lors de cette recherche.

| Fichier du 5 novembre | Indice pour reconnaître une copie |
| --- | --- |
| `bench_motor_matrix.py` | Programme d’essai original |
| `ESSAIS-ROTATION-MOTEUR.json` | 74 502 octets |
| `ESSAIS-MOTEURS-1-4.json` | 218 968 octets |

Les tailles servent au tri des copies éventuelles. Elles ne suffisent pas à les authentifier.

## 12 novembre · Ce que le Mac a enregistré

Une réécriture du programme a visé le seul repère 1. Le journal de cette reprise distingue deux demandes. Les temps proviennent de l’horloge monotone du Mac.

| Événement | Résultat dans le journal |
| --- | --- |
| Lectures initiales et contrôle avant essai | Huit réponses réussies par série, dont quatre valeurs de paramètres à zéro |
| Demande de démarrage | Envoi consigné, aucune réponse associée retrouvée |
| Demande d’arrêt | Intention d’envoi consignée 207,2 ms après celle du démarrage |
| Réponse associée à l’arrêt | Réception 2,6 ms après l’intention d’envoi de l’arrêt |
| Lectures ultérieures | Huit réponses réussies, dont quatre valeurs de paramètres à zéro |
| Bilan du programme | Essai incomplet, arrêt physique non vérifié |

**Les 207,2 ms séparent deux intentions d’envoi sur le Mac.** Le délai de 2,6 ms inclut le traitement côté hôte. Ces mesures n’indiquent ni quand le rotor a commencé à tourner, ni quand il s’est immobilisé. Une valeur de paramètre à zéro ne mesure pas un régime moteur. Aucun retour visuel de l’opérateur n’a été retrouvé pour cet essai.

Sur les 139 trames consignées pendant cet essai, le programme a associé neuf réponses à des requêtes. Huit correspondent aux lectures de contrôle et une à la demande d’arrêt. Aucune des 130 autres trames ne porte le numéro de séquence de l’une des deux dernières demandes. Une réponse manquante dans la capture ne permet pas de savoir si le drone l’a émise.

Le programme du 12 a ensuite été modifié pour continuer à écouter pendant l’intervalle entre les deux demandes. Cette modification est postérieure à la capture. Aucun second essai physique n’est documenté. La cause de l’absence de réponse au démarrage reste inconnue.

### Seconde lecture avec Kaitai Struct

Le catalogue [re-list](https://github.com/extremecoders-re/re-list) réunit des outils d’analyse binaire. [Kaitai Struct](https://kaitai.io/) a servi à vérifier indépendamment la structure des 139 réceptions du journal du 12. Le [schéma en lecture seule](skymind-rx.ksy) ignore les données métier. Il a été compilé en JavaScript avec Kaitai Struct 0.11.0 dans un environnement de travail distinct d’Aeris.

Les 139 réceptions correspondent chacune à une trame du journal. Les marqueurs et longueurs annoncées concordent pour les 139. La comparaison des numéros de séquence sur toutes les réceptions, indépendamment du classement du programme, confirme une correspondance pour l’arrêt et aucune pour le démarrage.

| Intervalle sur l’horloge du Mac | Réceptions consignées |
| --- | ---: |
| Avant la première des deux demandes | 124 |
| Entre les deux demandes | 0 |
| À partir de la demande d’arrêt | 15 |

Le programme initial n’écoutait pas pendant l’intervalle central. Le journal ne permet donc pas de conclure que le drone est resté silencieux. Le vérificateur Node recalcule ces trois effectifs sans dépendance supplémentaire.

[Hobbits](https://github.com/Mahlet-Inc/hobbits) pourrait aider à visualiser des données binaires déjà enregistrées. Aucun outil spécifique à l’Avata 2 ou à la récupération de ces sources Python supprimées n’a été identifié dans le catalogue. Le traitement des données enregistrées ne peut pas restituer la mesure physique manquante.

## 1er janvier 2027 · Contrôle en lecture seule

Le récepteur Aeris a lu 27 messages de télémétrie en six secondes sur le Mac. Le flux décrit l’attitude et les déplacements de l’appareil. Il ne donne pas le régime individuel des moteurs. Aucun ordre moteur n’a été envoyé pendant cette vérification.

Lors du branchement des DJI Goggles 3, seul le casque apparaissait dans le registre USB. Son profil présente les mêmes identifiants de fabricant et de produit USB que l’appareil des essais. Aucune mesure compatible avec le décodeur du drone n’a été reçue pendant cette écoute du casque. Le diagnostic distingue désormais les deux profils et signale « Casque seul » si le drone est absent.

## Vérification hors ligne

Les 14 fichiers de l’archive ZIP du 12 novembre correspondent à la copie extraite. Pour les 13 pièces inscrites au manifeste, la taille et l’empreinte SHA-256 concordent. Cette vérification établit la cohérence interne de la copie.

Le [vérificateur](../tools/verify-skymind.mjs) se limite aux trois journaux nécessaires au tableau. Il vérifie leurs tailles et empreintes, compare les événements avec les réponses enregistrées et associe chaque réponse par son numéro de séquence. Il ne charge aucun programme de l’archive et n’ouvre aucun périphérique. Le [résultat agrégé](skymind-verification.json) conserve `null` pour la durée de rotation inconnue.

Avec une copie personnelle du dossier extrait, lancer à la racine du dépôt sous Node.js 22 ou plus récent en remplaçant le chemin entre guillemets.

```sh
node tools/verify-skymind.mjs "/chemin/vers/SkyMind-reprise"
```

Sans les journaux, `node --test tests/skymind.test.mjs` permet de vérifier le traitement sur des exemples synthétiques. Ces tests couvrent notamment les réponses tardives, les captures incomplètes, les horloges incohérentes et les fichiers modifiés.

Les conversations, identifiants, captures USB brutes et programmes expérimentaux d’actionnement restent hors du dépôt public. L’interface Aeris sépare la télémétrie USB et le pilotage simulé.
