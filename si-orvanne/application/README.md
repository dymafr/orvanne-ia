# application

L’application des conseillers d’Orvanne : chercher un adhérent par son nom ou
son numéro, ouvrir sa fiche, et interroger l’assistant sur ce dossier. Elle
lit le SI par son API, sans rien y écrire. Toutes les données sont fictives.

L’application est fournie : la formation y ajoute le panneau de l’assistant.
Elle se lance depuis la racine du dépôt, avec `docker compose up -d
application`, et répond sur http://localhost:3500.

| Variable | Rôle |
| --- | --- |
| `APPLICATION_CONSEILLER` | qui utilise l’application (`prenom.nom`) |
| `SI_URL` | l’adresse du SI |
| `ASSISTANT_URL` | l’adresse de l’API de l’assistant ; sans elle, la fiche s’affiche sans panneau |
| `ASSISTANT_JETON` | le jeton d’accès de cette API, jamais envoyé au navigateur |

`traces/acces.jsonl`, sur le volume `application-traces`, garde qui a lu quel
dossier. Le journal du service (`docker compose logs application`) ne porte ni
nom, ni numéro de dossier, ni question.
