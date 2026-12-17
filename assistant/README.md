# assistant

L’assistant des conseillers : son API, la préparation des documents, la
recherche dans les garanties et les outils qui consultent le SI.

## Comparer deux textes par leurs vecteurs

`cosinus.ts` calcule la similarité cosinus entre le vecteur d’un premier
texte et celui de chacun des suivants. Chaque vecteur est un fichier JSON,
écrit par `ollama run` avec un modèle d’embedding. Sortie redirigée,
`ollama run` lit son entrée jusqu’à sa fin : `< /dev/null` lui donne une
entrée vide, sinon la commande attend.

```bash
docker compose up -d ollama        # depuis la racine du dépôt, si le service ne tourne pas
cd assistant
docker compose exec ollama ollama pull embeddinggemma-2:270m
mkdir vecteurs
docker compose exec ollama ollama run embeddinggemma-2:270m "Mes verres sont-ils pris en charge ?" < /dev/null > vecteurs/question.json
docker compose exec ollama ollama run embeddinggemma-2:270m "Orvanne verse un forfait pour une paire de lunettes." < /dev/null > vecteurs/lunettes.json
node cosinus.ts vecteurs/question.json vecteurs/lunettes.json
```

Le programme affiche la dimension et la norme du premier vecteur, puis une
similarité par fichier suivant, de -1 à 1. Elle sert à classer des textes du
plus proche au plus loin : ce n’est ni une probabilité ni une preuve.

Ne comparez que des vecteurs calculés par le même modèle. Le dossier
`vecteurs/` reste sur votre poste : il n’entre pas dans le dépôt.
