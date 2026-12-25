# Analyse d’impact : l’assistant et le chat

> Modèle à compléter avec votre DPO et votre juriste. Ce n’est pas un avis juridique.

| Relu par | Rôle | Date |
| --- | --- | --- |
| | DPO, pour avis | |
| | RSSI | |
| | Direction, pour décision | |

Pourquoi une seule analyse : même plateforme, mêmes personnes concernées, risques proches. Le DPO confirme ce regroupement.

## 1. Le traitement

L’assistant aide un conseiller à répondre : il cherche dans les garanties, et lit un dossier d’adhérent par un outil en lecture seule. Le
chat sert à tous les salariés, pour tout sujet. Les modèles tournent sur les machines d’Orvanne et sur le serveur loué.

## 2. Nécessité et proportion

- Buts : répondre plus vite aux adhérents ; donner aux salariés un outil interne plutôt qu’un service inconnu.
- Données : l’assistant ne lit que le dossier demandé. Le chat reçoit ce que chacun y écrit : c’est son point faible.
- Le conseiller vérifie chaque réponse avant de l’employer.
- Droits des personnes, avis des salariés et de leurs représentants : à compléter.

## 3. Les risques, pour les personnes

| Risque | Conséquence pour la personne | Gravité | Vraisemblance |
| --- | --- | --- | --- |
| Une donnée de santé reste dans une conversation | elle est gardée sans nécessité, et lisible dans la base | à évaluer | à évaluer |
| Une réponse fausse est donnée à un adhérent | il renonce à un soin, ou avance une somme | à évaluer | à évaluer |
| Le service s’arrête | la réponse à un adhérent attend | à évaluer | à évaluer |
| Les conversations, ou la trace des dossiers consultés, servent à surveiller un salarié | sa liberté au travail est atteinte | à évaluer | à évaluer |

## 4. Les mesures, et leur preuve

| Risque | Mesure | Preuve |
| --- | --- | --- |
| Donnée de santé dans une conversation | consigne aux salariés, durée d’effacement appliquée | la note signée ; la date du dernier effacement |
| Réponse fausse | sources affichées, relecture par le conseiller | le jeu de questions, rejoué à chaque changement |
| Le service s’arrête | base de la passerelle sauvegardée, et restauration essayée | `bash production/conformite/preuves.sh sauvegarde` |
| Surveillance d’un salarié | usage interdit par la note ; tableaux par application, jamais par personne | la liste des tableaux de bord |

## Ce qui reste

Risque restant, après ces mesures : à évaluer. S’il reste élevé, la CNIL est consultée avant la mise en service.

À revoir si l’usage, le modèle ou l’hébergement change, et au moins une fois par an.
