# orvanne-ia

Le dépôt de la formation Dyma « L’IA en local ». Orvanne est une mutuelle santé
imaginaire : 420 salariés, 180 000 adhérents. Toutes les données de ce dépôt
sont fictives.

## Prérequis

- Git (`git --version`)
- Un terminal Bash : sous Windows, Git Bash, installé avec Git
- Node.js 24 ou plus récent, en version LTS (`node --version`)
- Un éditeur qui comprend TypeScript, Visual Studio Code par exemple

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

## Commandes par leçon

| Leçon | Commandes |
| --- | --- |
| C01-L02 | `node --version`, `git --version`, `git clone https://github.com/dymafr/orvanne-ia`, `cd orvanne-ia`, `git switch chapitre-01`, `git log --oneline`, `git switch --detach <commit>`, `ls -1F`, `cd si-orvanne`, `npm install`, `npm run typecheck`, `nvidia-smi --query-gpu=name,memory.total --format=csv` |
