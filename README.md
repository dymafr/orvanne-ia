# orvanne-ia

Le dépôt de la formation Dyma « L’IA en local ». Orvanne est une mutuelle santé
imaginaire : 420 salariés, 180 000 adhérents. Toutes les données de ce dépôt
sont fictives.

## Prérequis

- Git (`git --version`)
- Un terminal Bash : sous Windows, Git Bash, installé avec Git
- Node.js 24 ou plus récent, en version LTS (`node --version`)
- Un éditeur qui comprend TypeScript, Visual Studio Code par exemple
- Docker, avec docker compose (`docker compose version`)

## Branches

Une branche par chapitre, nommée d’après son numéro. Chacune part de la
précédente et garde tout son code ; chaque leçon y a son commit.

```bash
git clone https://github.com/dymafr/orvanne-ia
cd orvanne-ia
git switch chapitre-01
```

## Le dépôt

| Dossier | Contenu |
| --- | --- |
| `si-orvanne/` | le système d’information de démonstration : adhérents, contrats, garanties, remboursements |
| `courriers/` | le programme de traitement des courriers des adhérents |
| `essais/` | les jeux d’essai et la comparaison des modèles |
| `assistant/` | l’assistant des conseillers |
| `documents/` | les conditions générales et les tableaux de garanties |
| `mcp-orvanne/` | le serveur MCP du SI |
| `passerelle/` | la passerelle IA et ses services |
| `production/` | le serveur de modèles, la supervision, les tests de charge |
| `modelfiles/` | les Modelfile des modèles d’Orvanne, à créer avec `ollama create` |
| `compose.yaml` | les services à lancer avec docker compose |

## Lancer le SI d’Orvanne

```bash
docker compose up -d              # construit l’image du SI, puis lance la base et l’API
docker compose up -d --build      # reconstruit d’abord l’image, quand le code du SI a changé
curl http://localhost:3100/sante  # {"statut": "ok", "adherents": 180000}
docker compose down               # arrête et supprime les conteneurs ; les données restent
```

Au premier lancement, le SI crée ses données fictives : une quinzaine de
secondes de plus ; attendez la ligne « SI d’Orvanne prêt » dans
`docker compose logs si`. `docker compose down -v` supprime aussi le volume des données ; elles
sont recréées, identiques, au lancement suivant.

## Lancer Ollama

Le service `ollama` du `compose.yaml` garde ses modèles dans un volume qui
existe déjà : créez-le une fois, avant le premier lancement.

```bash
docker volume create ollama-ia-locale        # une seule fois : le volume des modèles
docker compose up -d                         # lance le SI et Ollama
curl http://localhost:11434/api/version      # {"version":"…"}
```

Le service demande une carte NVIDIA et, sous Linux, le NVIDIA Container
Toolkit. Sur Mac, installez plutôt l’application Ollama, et lancez seulement
le SI : `docker compose up -d si`.

Le modèle des courriers se crée dans le conteneur, depuis son Modelfile :

```bash
docker cp modelfiles/courriers.Modelfile ollama:tmp/
docker exec ollama ollama create orvanne-courriers -f tmp/courriers.Modelfile
```

## Commandes par leçon

| Leçon | Commandes |
| --- | --- |
| C01-L02 | `node --version`, `git --version`, `git clone https://github.com/dymafr/orvanne-ia`, `cd orvanne-ia`, `git switch chapitre-01`, `git log --oneline`, `git switch --detach <commit>`, `ls -1F`, `cd si-orvanne`, `npm install`, `npm run typecheck`, `nvidia-smi --query-gpu=name,memory.total --format=csv` |
| C01-L03 | `docker compose version`, `docker compose up -d`, `docker compose up -d --build`, `docker compose ps`, `curl http://localhost:3100/sante`, `curl http://localhost:3100/adherents/18204`, `docker compose logs si`, `docker compose down`, `docker volume ls --filter name=orvanne-ia`, `docker compose down -v` |
