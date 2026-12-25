# orvanne-ia

![La plateforme d’Orvanne](production/dossier/architecture.svg)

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
| `essai-sdk/` | l’essai du SDK TypeScript de LM Studio, sur le serveur d’équipe |
| `modelfiles/` | les Modelfile des modèles d’Orvanne, à créer avec `ollama create` |
| `compose.yaml` | les services à lancer avec docker compose |
| `votre-cas/` | une fiche, un jeu d’essai et un plan à remplir pour votre propre cas |

## Votre propre cas

Copiez le dossier à côté du dépôt, qui est public, puis remplissez les trois fichiers :

```bash
cp -r votre-cas ../mon-cas
cd ../mon-cas
node verifier.ts          # compte les cases encore vides
```

`votre-cas/exemple/` contient le cas de Paliorne, une entreprise imaginaire.

## Le fichier .env, avant tout

Avant la première commande `docker compose`, générez les secrets du dépôt :
leurs noms sont dans `.env.example`, et leurs commandes dans les README. Tant
qu’il manque un des quatre secrets de la passerelle (`passerelle/README.md`),
Compose refuse toutes les commandes du dépôt, même pour un autre service, et
nomme la variable absente.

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

## La règle d’Orvanne pour Ollama

1. Le cloud d’Ollama est coupé sur chaque serveur Ollama, par
   `OLLAMA_NO_CLOUD` dans `compose.yaml`.
2. Aucun compte Ollama n’est connecté (`ollama signin`), et aucune clé d’API
   d’ollama.com n’est créée, sur un poste qui touche aux données des
   adhérents.
3. Après chaque mise à jour d’Ollama, on vérifie la ligne du journal :

```bash
docker compose logs ollama 2>&1 | grep "cloud disabled"   # msg="Ollama cloud disabled: true"
```

Ce réglage ne coupe ni les téléchargements de modèles, ni un programme qui
appellerait directement ollama.com avec une clé. Bloquer ollama.com sur le
réseau relève du RSSI.

## llmster sur le serveur d’équipe

llmster, le cœur de LM Studio sans son interface, tourne sur le serveur
d’équipe. Il n’écoute que `127.0.0.1` : il sert les programmes du serveur
lui-même. Le GGUF de Granite est dans le dossier des modèles du serveur,
`/srv/modeles`.

```bash
curl -fsSL https://lmstudio.ai/install.sh | bash      # lisez le script d’abord
source ~/.bashrc
lms daemon up
lms import /srv/modeles/ibm-granite/granite-4.2-8b-GGUF/granite-4.2-8b-Q4_K_M.gguf --symbolic-link --user-repo ibm-granite/granite-4.2-8b-GGUF
```

Le service `/etc/systemd/system/lmstudio.service` le démarre avec le serveur :

```ini
[Unit]
Description=LM Studio Server

[Service]
Type=oneshot
RemainAfterExit=yes
User=claire
Environment="HOME=/home/claire"
ExecStartPre=/home/claire/.lmstudio/bin/lms daemon up
ExecStartPre=/home/claire/.lmstudio/bin/lms load granite-4.2-8b --yes
ExecStart=/home/claire/.lmstudio/bin/lms server start
ExecStop=/home/claire/.lmstudio/bin/lms daemon down

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable lmstudio.service
sudo systemctl start lmstudio.service
```

## L’essai du SDK TypeScript

Le projet tourne sur le serveur d’équipe, à côté de llmster : le client s’y
connecte sans `baseUrl`. Node.js 26, la version à support long, exécute les
fichiers `.ts` tels quels.

```bash
cd essai-sdk
npm install
node lister.ts
node repondre.ts
node decharger.ts
```

npm signale une faille dans zod, une dépendance du SDK : aucune version
récente du SDK ne la corrige encore.

## llama-server sur le serveur d’équipe

llama-server sert Granite avec sa clé d’API, qui vient du fichier `.env`.
Son service, dans `compose.yaml`, ne se lance qu’avec le profil
`serveur-equipe` : un `docker compose up -d` sur un poste ne le démarre pas à
côté d’Ollama.

```bash
echo "LLAMA_API_KEY=$(openssl rand -hex 32)" >> .env    # une seule fois
docker compose --profile serveur-equipe up -d llama-server
curl localhost:8080/health                               # {"status":"ok"}
```

## Lancer la passerelle

```bash
docker compose up -d passerelle                # LiteLLM et sa base, sur le port 4000
curl http://localhost:4000/health/readiness    # {"status":"healthy","db":"connected"}
```

Ses secrets se génèrent une fois, avant toute commande `docker compose` : voir
`passerelle/README.md`. `docker compose up -d`, sans nom de service, lance aussi
la passerelle.

## La règle d’Orvanne pour les outils

Orvanne garde les trois outils, chacun à sa place :

- sur le poste : LM Studio pour essayer et régler les modèles, Ollama pour
  les programmes ;
- sur le serveur d’équipe : llmster, pour les programmes du serveur
  lui-même, et llama-server, que les postes joindront par le réseau, avec sa
  clé d’API, et qui sert aussi le reranking.

Une réserve : LM Studio et llmster attendent l’avis du juriste sur leurs
conditions d’utilisation.

Les règles qui vont avec :

1. Aucune fonction cloud : ni achetée ni utilisée dans LM Studio, et le
   cloud d’Ollama coupé.
2. Des versions épinglées, mises à jour quand l’équipe le décide.
3. Seul llama-server s’ouvre au réseau, avec sa clé d’API et l’accord du
   RSSI ; llmster ne sert que le serveur lui-même.
4. À chaque mise à jour, relire les conditions d’utilisation et la politique
   de confidentialité de chaque outil, et noter leur date.

## Commandes par leçon

| Leçon | Commandes |
| --- | --- |
| C01-L02 | `node --version`, `git --version`, `git clone https://github.com/dymafr/orvanne-ia`, `cd orvanne-ia`, `git switch chapitre-01`, `git log --oneline`, `git switch --detach <commit>`, `ls -1F`, `cd si-orvanne`, `npm install`, `npm run typecheck`, `nvidia-smi --query-gpu=name,memory.total --format=csv` |
| C01-L03 | `docker compose version`, `docker compose up -d`, `docker compose up -d --build`, `docker compose ps`, `curl http://localhost:3100/sante`, `curl http://localhost:3100/adherents/18204`, `docker compose logs si`, `docker compose down`, `docker volume ls --filter name=orvanne-ia`, `docker compose down -v` |
