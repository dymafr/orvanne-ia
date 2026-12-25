# Analyse d’impact : la lecture des courriers

> Modèle à compléter avec votre DPO et votre juriste. Ce n’est pas un avis juridique.

| Relu par | Rôle | Date |
| --- | --- | --- |
| | DPO, pour avis | |
| | RSSI | |
| | Direction, pour décision | |

Pourquoi une analyse : des données de santé, 180 000 adhérents, une technologie nouvelle. Le DPO donne son avis avant la mise en service.

## 1. Le traitement

Chaque nuit, un programme lit les courriers reçus. Un modèle qu’Orvanne fait tourner elle-même remplit une fiche : qui écrit, pour demander quoi, avec
quelles pièces. Un gestionnaire décide de la suite. Le détail des données et des durées est dans le registre des activités de traitement.

## 2. Nécessité et proportion

- But : traiter plus vite les demandes des adhérents.
- Données : le courrier entier est lu, seule la fiche est gardée dans la base. Le journal n’a aucun contenu.
- Autre moyen étudié : à compléter (saisie à la main, règles sans modèle).
- Droits des personnes : à qui s’adresser, comment obtenir une correction : à compléter.
- Avis des personnes concernées ou de leurs représentants : à recueillir, ou dire pourquoi on ne le fait pas.

## 3. Les risques, pour l’adhérent

| Risque | Conséquence pour la personne | Gravité | Vraisemblance |
| --- | --- | --- | --- |
| Des courriers fuient | sa santé est connue de tiers | à évaluer | à évaluer |
| Un journal en garde trop | sa santé se lit là où personne n’en a besoin | à évaluer | à évaluer |
| Une fiche est fausse | son remboursement tarde, ou une demande se perd | à évaluer | à évaluer |
| Le service s’arrête | son courrier attend, et son remboursement tarde | à évaluer | à évaluer |
| La base des courriers est perdue | son dossier est incomplet | à évaluer | à évaluer |

## 4. Les mesures, et leur preuve

| Risque | Mesure | Preuve |
| --- | --- | --- |
| Des courriers fuient | aucun moteur joignable depuis l’entrée | `bash production/conformite/preuves.sh moteurs` |
| Un journal en garde trop | aucun contenu dans la base de la passerelle | `bash production/conformite/preuves.sh journal` |
| Une fiche est fausse | relecture humaine quand la fiche est douteuse | le nombre de fiches relues et corrigées, dans la base |
| Le service s’arrête | base de la passerelle sauvegardée, et restauration essayée | `bash production/conformite/preuves.sh sauvegarde` |
| La base des courriers est perdue | sauvegarde, et restauration essayée | à prouver : `preuves.sh sauvegarde` ne vérifie que la base de la passerelle |

## Ce qui reste

Risque restant, après ces mesures : à évaluer. S’il reste élevé, la CNIL est consultée avant la mise en service.

À revoir si l’usage, le modèle ou l’hébergement change, et au moins une fois par an.
