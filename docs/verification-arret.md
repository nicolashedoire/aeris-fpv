# SkyMind · Vérifier l’arrêt du moteur avant droit

**Résultat des archives disponibles — cause de l’arrêt indéterminée.**

Le 5 novembre 2026, une personne a vu le rotor avant droit tourner puis s’immobiliser. Le 12 novembre, lors d’un autre essai, le Mac a enregistré une demande d’arrêt puis une réponse. Il n’existe pas de mesure physique synchronisée pour l’un ou l’autre essai. Les [observations du 5 et la capture du 12](skymind-essais-au-banc.md) ne peuvent donc pas être réunies en une seule preuve.

## Demande à transmettre au service technique

> **Objet — DJI Avata 2, diagnostic du moteur avant droit**
>
> Je souhaite savoir si votre atelier peut vérifier l’arrêt individuel du moteur avant droit de mon DJI Avata 2 dans le cadre d’une procédure de maintenance prise en charge par DJI. Un essai antérieur a montré une rotation suivie d’un arrêt, sans permettre d’en identifier la cause.
>
> Si ce diagnostic est possible, pourriez-vous fournir pour **un même essai** les éléments suivants ?
>
> - L’identification du moteur réellement observé et la référence de l’essai.
> - Une trace horodatée de la demande d’arrêt sur USB, en distinguant émission par l’ordinateur et réception par le contrôleur.
> - Une mesure indépendante du régime du rotor avant droit, synchronisée avec cette trace, accompagnée de la résolution à basse vitesse, de l’incertitude temporelle et des indicateurs de validité.
> - Si disponible, le motif d’arrêt consigné par le contrôleur, pour distinguer demande USB, expiration interne, coupure d’alimentation et défaut.
>
> Si votre équipement ne permet pas de confirmer le motif, merci de le préciser dans votre conclusion. Je ne demande pas l’exécution d’un programme de maintenance non officiel.

Le [support DJI](https://www.dji.com/fr/support) peut préciser les possibilités de prise en charge. La disponibilité d’un tel diagnostic sur ce modèle n’est pas confirmée.

## Interpréter le résultat

Un capteur optique externe peut fournir un relevé sans contact. Certains [tachymètres optiques](https://monarchinstrument.com/product/smart-laser-sensor-for-measuring-speed-with-nist-calibration-certificate/) délivrent une impulsion par tour. Une absence d’impulsions peut aussi résulter d’une perte du signal ou d’une vitesse trop faible pour la fenêtre de mesure. Un silence du capteur ne doit jamais être converti automatiquement en vitesse nulle.

| Résultat obtenu | Conclusion possible |
| --- | --- |
| Réponse USB seule | Le logiciel a enregistré une réponse. Le régime reste inconnu. |
| Seuil de vitesse franchi avant la demande | Ce franchissement ne peut pas avoir été provoqué par cette demande ultérieure. |
| Fenêtre de franchissement chevauchant la demande | L’ordre des événements reste incertain. |
| Seuil franchi après la demande | L’ordre est compatible avec un arrêt demandé. Une autre cause reste possible. |
| Trace interne attribuant l’arrêt à la demande et mesure physique concordante | Éléments à faire valider par le technicien pour cet essai uniquement. |

Aucun des résultats du comparateur ne valide une fonction d’arrêt d’urgence ni un comportement lors d’une perte de liaison.

## Comparer un relevé existant hors ligne

L’[outil de comparaison](../tools/verify-stop.mjs) fonctionne localement avec Node.js 22 ou plus récent. Il ne communique avec aucun appareil. Les données restent sur le poste. Lancer à la racine du dépôt avec un relevé normalisé par le laboratoire.

```sh
node tools/verify-stop.mjs "/chemin/vers/releve.json"
```

Le fichier JSON contient deux objets, `reference` et `trace`. Les temps sont exprimés en microsecondes entières sur un axe commun. Le repère de synchronisation doit être indépendant de l’arrêt recherché. Ne pas aligner les deux courbes sur la baisse de vitesse.

| Champ | Signification |
| --- | --- |
| `reference.trial` et `trace.trial` | Même identifiant d’essai non vide, issu des pièces originales. |
| `reference.rotor` et `trace.rotor` | `avant-droit` dans les deux documents. |
| `reference.event`, `reference.stopUs` | `intention-hote` ou `arret-usb` pour une demande effectivement observée sur la liaison, et son horodatage. |
| `trace.commonClock`, `trace.syncErrorUs` | `true` si la mise en correspondance est établie, puis borne d’incertitude globale fournie par le laboratoire, incluant la synchronisation, la dérive et le retard de mesure. |
| `trace.maxGapUs`, `trace.holdUs` | Espacement maximal admis entre échantillons et durée minimale d’observation continue sous le seuil, selon le protocole de mesure. |
| `trace.thresholdRpm` | Seuil de détection retenu par le laboratoire, en tours par minute. |
| `trace.samples` | Liste chronologique de triplets `[tempsUs, toursParMinute, valide]`. Seul le booléen `true` indique une mesure valide. Aucun point manquant ne doit être remplacé par un zéro. |

L’outil calcule la fenêtre comprise entre la dernière vitesse au-dessus du seuil et la première mesure au seuil ou en dessous. Il l’élargit de l’incertitude et l’exprime par rapport à la demande. Les limites de mesure viennent du rapport, sans valeur par défaut. L’outil vérifie la cohérence des champs déclarés, sans authentifier leur provenance.

Sans argument, le programme consulte uniquement le repère du 12 novembre et signale le manque de relevé physique. Code de sortie 2 pour les preuves insuffisantes, 1 pour un fichier illisible ou incompatible et 0 pour un intervalle calculé. Aucun code ne certifie l’arrêt physique. Les tests de format et de calcul sont dans [tests/stop.test.mjs](../tests/stop.test.mjs).
