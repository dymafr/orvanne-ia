# Cinq risques, cinq responsables

Aucune mesure ne ramène un risque à zéro. Chaque ligne a un nom, et une preuve qui se rejoue.

| Risque | Responsable | Mesure | Preuve |
| --- | --- | --- | --- |
| Le modèle se trompe | service des gestionnaires | chaque fiche relue pendant l’essai, puis un échantillon chaque matin | le nombre de fiches corrigées, dans la base des courriers |
| Le serveur tombe | Claire, plateforme | un second modèle prend le relais, une alerte prévient | le serveur arrêté exprès, une fois par mois |
| Une faille paraît | RSSI | une seule porte ouverte, images à version fixe, mises à jour | `bash production/conformite/preuves.sh moteurs` |
| L’usage glisse vers le tarif | juriste et DPO | usage écrit, revu à chaque changement | la date de la dernière revue |
| La personne qui sait s’en va | direction informatique | tout est dans le dépôt, deux personnes formées | la plateforme relancée par quelqu’un d’autre que Claire |

## Si l’hébergeur s’arrête

L’hébergeur entre au registre des prestataires, avec un plan de sortie écrit et essayé.

| Ce qui part avec nous | Ce qui est à refaire |
| --- | --- |
| le modèle, aux poids publics | un contrat avec un hébergeur certifié HDS |
| les fichiers Compose et leurs réglages | l’adresse, les clés, le tunnel |
| les sauvegardes des bases | la preuve que l’ancien hébergeur a effacé les données |

Durée du déménagement : à mesurer, en le faisant une fois.
