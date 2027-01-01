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

### Comment l’arrêt était demandé le 5 novembre

Le Mac envoyait une demande d’arrêt USB distincte. Un échange du 5 novembre cite un délai d’une seconde pour l’un des essais sur le moteur avant droit. La note technique SkyMind rédigée le 12 à partir des traces du 5 rapporte deux délais, environ 200 ms et une seconde. Cette note décrit également des accusés de réception et une relecture des paramètres à zéro. Les deux journaux originaux manquent pour vérifier ces mentions.

L’opérateur a trouvé la durée de rotation comparable lors d’un essai censé être plus court. Les échanges du 5 laissaient encore ouverte la question du rôle de la demande d’arrêt par rapport à une éventuelle fin automatique du test. Aucun geste de coupure de la batterie n’est rapporté. La présence d’une batterie accessible n’établit pas qu’elle a été débranchée.

Ces délais décrivent les actions rapportées du Mac. Ils ne constituent ni un réglage validé, ni une mesure mécanique. On ne peut pas attribuer aux quatre moteurs les deux délais rapportés pour le premier.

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

### Contrôle de la chronologie avec Hobbits

[Hobbits Runner 0.53.2](https://github.com/Mahlet-Inc/hobbits/releases/tag/v0.53.2) a séparé les temps relatifs et les catégories de 141 événements du 12 novembre, soit 139 réceptions et deux intentions d’envoi. Les deux colonnes recomposées correspondent aux 705 octets de données anonymisées. Les mesures ci-dessous concordent avec un second calcul sur les horodatages du journal.

| Événement du Mac | Temps relatif à la première intention d’envoi |
| --- | ---: |
| Dernière réception avant les deux demandes | −0,157 ms |
| Intention de demander le démarrage | 0 ms |
| Intention de demander l’arrêt | +207,207 ms |
| Première réception suivante, associée à la demande d’arrêt | +209,825 ms |

Les deux réceptions encadrantes sont séparées de **209,982 ms**, dont 2,618 ms entre l’intention de demander l’arrêt et la réception suivante. Ces temps sont arrondis à la microseconde pour contrôler les calculs. La série de lectures ultérieure a commencé environ **25 secondes après la clôture du journal**. Elle ne permet pas de dater l’arrêt.

Pour reproduire ce calcul sans drone ni archive privée, utiliser le [CSV anonymisé](../tools/hobbits/chronologie.csv) et le [vérificateur](../tools/hobbits/verify.mjs). Les temps sont relatifs à la première réception du fichier. A et B désignent les deux intentions d’envoi. R et U indiquent une réception respectivement associée ou non à une requête par le programme de novembre. Les lignes ne contiennent aucun octet de commande ni identifiant. Avec Node.js et le chemin local de Hobbits Runner, lancer depuis la racine du dépôt.

```sh
node tools/hobbits/verify.mjs "/chemin/vers/hobbits-runner"
```

La commande utilise deux opérations « Take Skip » de Hobbits sur des enregistrements de cinq octets, puis vérifie la recomposition. La vérification de la chronologie publique ne permet pas de rétablir les événements que le programme n’a pas enregistrés.

### Vérification de la bibliothèque avec LIEF

L’empreinte SHA-256 du paquet [DJI Assistant 2 Consumer Drones Series](https://www.dji.com/downloads/softwares/dji-assistant-2-consumer-drones-series) 2.1.42 et celle de sa bibliothèque correspondent aux deux empreintes du dossier du 12 novembre. Le paquet n’a pas été installé. [LIEF](https://lief.re/doc/stable/formats/macho/index.html) a lu le fichier sans l’exécuter. Il s’agit d’une bibliothèque Mach-O x86-64 de 15 065 048 octets, avec 17 sections et sans segment de débogage DWARF. Aucune signature de code n’a été détectée. La comparaison d’empreintes établit la correspondance avec la référence locale.

Le [contrôle LIEF](../tools/verify-lief.py) nécessite Python avec LIEF 1.0.0 et une copie locale de la bibliothèque correspondante. Le fichier du fournisseur reste hors du dépôt. Son identification ne permet pas de retrouver le programme Python du 5 novembre ni d’attribuer à un message l’arrêt d’un rotor.

```sh
python3 tools/verify-lief.py "/chemin/vers/libDJIUavService.dylib"
```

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
