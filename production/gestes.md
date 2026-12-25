# Que faire quand une alerte arrive

| Alerte | Quoi regarder | Quoi faire |
| --- | --- | --- |
| Serveur injoignable | `docker compose ps`, puis le journal du service ; pour vLLM, le tunnel | relancer le service ou rouvrir le tunnel |
| Repli actif | le journal du modèle principal : Ollama ou vLLM | le remettre en route ; le service tient, mais sans filet |
| Premier jeton trop long | la file, puis les demandes par clé | décaler un traitement de nuit, ou réduire la taille des textes envoyés |
| File d’attente qui dure | les demandes par clé : quel usage a changé ? | prévenir son équipe, puis ajouter des places si cela dure |

Une alerte sans geste n’a rien à faire ici : retirez-la. Une alerte ignorée trois fois se règle, ou se retire.
