# DJI Avata 2 · Lecture des trois planches

Ces illustrations ont été générées avec l’outil intégré ImageGen. La géométrie des pièces et leur position sont illustratives. Les dessins ne constituent pas un schéma électrique constructeur.

## 01 · Électronique embarquée

![Vue de principe d'un drone ouvert et détails de deux cartes et d'un moteur](01-Electronique-embarquee.png)

La carte principale est représentée par une carte allongée munie de blindages métalliques. La carte de puissance est plus compacte. Pour comparer les formes, consulter les photos de [la carte principale](https://reboot-hub.com/pages/wiki-dji-avata-2-motherboard) et de [la carte ESC](https://reboot-hub.com/pages/wiki-dji-avata-2-esc-board). Le [dossier d’homologation de l’Avata 2](https://fccid.io/SS3-QF3W4K23/Internal-Photos/Internal-Photos-7181273) répertorie les [photos internes déposées par DJI](https://device.report/m/c154f8ed26528bb22d63dcffe46aa1eac1b224fb444fbafc5bf7420373ac69dc.pdf). Le dessin est une interprétation fondée sur les descriptions publiques des pièces. La disposition des composants n’a pas été vérifiée sur l’appareil.

## 02 · De la consigne au moteur

![Les informations en blanc rejoignent la puissance électrique en cyan au niveau des variateurs](02-De-la-consigne-au-moteur.png)

**Blanc · Information**
Le calculateur de vol utilise les consignes du pilote et les mesures de mouvement du châssis pour calculer les corrections à appliquer à chaque moteur.

**Cyan · Puissance**
Chaque variateur électronique, ou ESC, module l’énergie fournie par la batterie au moteur correspondant. Les quatre moteurs sont regroupés pour simplifier le dessin. L’alimentation des autres composants est omise.

Le [guide de PX4](https://docs.px4.io/main/en/getting_started/px4_basic_concepts#escs-motors) explique cette architecture générale. Cette référence n’implique pas que DJI utilise PX4. La [FAQ de DJI](https://www.dji.com/fr/avata-2/faq) décrit notamment le transfert de fichiers par USB. Le trajet interne d’une demande de maintenance USB reste indéterminé. La réponse logicielle enregistrée par le Mac ne mesure pas la vitesse de rotation du moteur.

## 03 · USB-C et moteur avant droit

![Planche bleue. Le trajet depuis le port USB-C est incertain. La consigne arrive au variateur, qui module la puissance fournie au moteur avant droit.](03-USB-C-et-moteur-avant-droit.png)

Le petit schéma situe l’avant droit sur le drone vu de dessus, nez vers le haut. La carte ESC est représentée par sa fonction pour un seul moteur. Les trois autres moteurs sont omis pour faciliter la lecture.

- Les **pointillés** signalent que le traitement interne des données USB de maintenance reste à confirmer. La [documentation DJI](https://www.dji.com/fr/avata-2/faq) décrit notamment le transfert de fichiers.
- La **flèche blanche** représente la consigne issue du calculateur de vol. Celui-ci est représenté de manière symbolique par la carte principale.
- Les **flèches cyan** représentent la puissance fournie par la batterie puis modulée par le variateur pour le moteur. Cette [architecture fonctionnelle générale](https://docs.px4.io/main/en/getting_started/px4_basic_concepts#escs-motors) ne donne pas le tracé des pistes du circuit DJI.

Une réponse USB confirme un échange de données. Elle ne mesure pas la rotation du moteur.
