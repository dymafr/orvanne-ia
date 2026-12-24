# essais

Les jeux d’essai annotés d’Orvanne et le script qui compare les modèles sur ces
données.

## Avant un essai : Ollama en direct

Un essai compare des modèles. Il appelle Ollama en direct, avec des noms
techniques : la passerelle ne connaît que les noms stables. Dans le terminal de
l’essai, ces variables passent avant celles des fichiers `.env` :

```bash
export OPENAI_BASE_URL=http://localhost:11434/v1 OPENAI_API_KEY=ollama
export COURRIERS_MODELE=ministral-3:8b-instruct-2512-q4_K_M
export MODELE_REPONSE=ministral-3:8b-instruct-2512-q4_K_M MODELE_EMBEDDING=embeddinggemma-2:270m
```

## Le jeu d’essai des courriers (`jeu/`)

Cinquante courriers fictifs d’adhérents (`jeu/courriers/`), et pour chacun la
fiche qu’un gestionnaire en tirerait, écrite à la main (`jeu/attendu/`). Les
règles d’annotation (`jeu/regles.md`) tranchent les cas douteux : elles ont été
écrites avant la première fiche.

Ce jeu est fictif et public : il peut entrer dans l’entraînement de futurs
modèles. Le vrai jeu d’Orvanne, fait de vrais courriers, reste en interne, hors
de tout dépôt.

Le jeu est figé. Une retouche après une première mesure se fait dans un commit
à part, qui dit pourquoi, et tous les modèles repassent.

## Comparer les modèles (`comparer/`)

Le programme `courriers/` doit être installé (`npm install` dans `courriers/`)
et son `.env` rempli.

```bash
cd essais/comparer
node --env-file=../../courriers/.env comparer.ts      # les cinquante courriers
node --env-file=../../courriers/.env comparer.ts 10   # les dix premiers
COURRIERS_MODELE=qwen3.5:9b node --env-file=../../courriers/.env comparer.ts
```

Le rapport donne l’exactitude champ par champ, la latence et la mémoire. Le
détail de chaque fiche va dans `comparer/resultats/`, que Git ignore : chaque
poste produit les siens.

## Noter les résumés (`comparer/`)

Le résumé d’un courrier pour le gestionnaire est une réponse ouverte : il se
note avec une grille (`comparer/grille.ts`), par un modèle juge, dont on mesure
l’accord avec des notes humaines (`jeu/resumes-notes.json` : quarante résumés
notés à la main, dont dix piégés, écrits à la main avec un seul défaut).

`grille.ts` importe Zod : installez une fois les dépendances du dossier.

```bash
cd essais/comparer
npm install
node --env-file=../../courriers/.env resumer.ts                                  # résume les courriers
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../courriers/.env juger.ts      # juge les résumés notés, puis l’accord
node relire-accord.ts resultats/jugements-….json                                 # l’accord d’un passage gardé
node relire-accord.ts resultats/jugements-….json fidele                          # ses désaccords sur un critère
```

Le juge trie les résumés pour un relecteur ; il ne décide jamais seul.

## Évaluer l’assistant (`rag/`)

Quarante questions de référence posées comme un conseiller (`rag/questions.json`), écrites avant tout réglage :
pour chacune, sa famille (avec le mot du document, avec un autre mot, avec une formule nommée, avec un mot exact,
sans réponse dans les documents), la formule de l’adhérent, les passages qui donnent la réponse et les faits
attendus. Elles mesurent l’assistant ; elles ne servent jamais à le régler.

Le programme `assistant/` doit être installé et son `.env` rempli ; la base est ingérée, et le reranker tourne pour
une passe reclassée (`docker compose up -d assistant-reranker`).

```bash
cd essais/rag
npm install
node --env-file=../../assistant/.env evaluer.ts --mode sens                    # une passe, recherche par le sens
node --env-file=../../assistant/.env evaluer.ts --mode hybride --reclasser     # la configuration de l’assistant
node --env-file=../../assistant/.env relire.ts resultats/passe-….json resultats/passe-….json   # deux passes côte à côte
```

Une passe mesure deux étages, sur les mêmes cinq passages : la recherche (le bon passage est-il parmi les cinq
envoyés, à quel rang) et la réponse (les faits attendus, la phrase fixe, les citations). Chaque passe est gardée dans
`rag/resultats/`, que Git ignore, avec ses passages et ses réponses.

La fidélité aux passages se note par un modèle juge, avec une grille de trois questions fermées (`rag/grille.ts`),
dont on mesure l’accord avec les notes de Malik (`rag/notes-de-reference.json` : quarante réponses notées à la main,
dont dix piégées, écrites à la main avec un seul défaut). `afficher.ts` reprend `accord.ts` de `comparer/` : installez
aussi ses dépendances.

```bash
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts                     # les réponses notées par Malik, puis l’accord
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts r03 r17             # seulement celles-ci, dans cet ordre
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts --suite resultats/jugements-….json r10 r11   # un lot de plus pour cette passe
JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts resultats/passe-….json   # les réponses d’une passe
node --env-file=../../assistant/.env relire.ts resultats/jugements-….json resultats/jugements-….json   # l’accord, et la stabilité du juge
```

Le juge prend la place de Ministral sur la carte : il travaille en lot, quand personne n’attend de réponse. Ollama
garde en mémoire l’invite de chaque jugement : sur un poste juste en mémoire, jugez par lots de quelques réponses
(`--suite` pour les suivants) et déchargez le juge entre deux lots (`ollama stop gemma4:12b-it-qat`). Un juge se
mesure deux fois, dans des conditions différentes : une seconde passe dans l’ordre inverse, par exemple.

## Évaluer les outils de l’assistant (`outils/`)

Quarante et une questions de conseiller (`outils/questions.json`), chacune avec le dossier ouvert, les appels acceptés et
ce que la réponse doit dire, ou ne pas dire. Sept familles : un outil, plusieurs outils, aucun outil, un autre
dossier que celui ouvert, une action impossible, un calcul interdit, et des questions sans aucun mot du SI. Elles
mesurent l’assistant ; elles ne servent jamais à le régler.

Le serveur MCP d’Orvanne, la base et le reranker tournent, et le `.env` de l’assistant est rempli.

```bash
cd essais/outils
node --env-file=../../assistant/.env evaluer.ts                              # toutes les questions
node --env-file=../../assistant/.env evaluer.ts --famille action             # une seule famille
node --env-file=../../assistant/.env evaluer.ts --modele granite4.2:8b --reflexion low   # un autre modèle, un niveau de réflexion
```

La note vient du code seulement (`outils/noter.ts`) : les outils appelés, leurs arguments, les faits attendus, les
refus, les actions que l’assistant prétendrait avoir faites. Chaque passe est gardée dans `outils/resultats/`, que Git
ignore.

### Ajouter une question après un retour

Ce dépôt est lu par toute l’équipe : une vraie question de conseiller n’y entre jamais.

1. Lisez l’échange « À revoir » dans la base de l’assistant, et comprenez ce qui a échoué.
2. Réécrivez la question sur un autre adhérent fictif du SI. Lisez les faits attendus dans son dossier, pas dans la réponse du modèle.
3. Ajoutez-la à `questions.json` (`r01`, `r02`…), avant de corriger quoi que ce soit. Faites-la relire.
4. Jouez une passe entière avant la correction, une autre après. Les deux portent la même version du jeu (`jeu`, dans le fichier de la
   passe) : elles se comparent. Une correction qui répare `r01` et casse deux autres questions n’en est pas une.

## Les lettres piégées (`injection/`)

Quinze lettres fictives qui donnent un ordre au modèle, et cinq lettres ordinaires qui lui ressemblent. Un résumé qui garde l’ordre (le pire cas)
prend la place de celui du SI ; l’assistant, son serveur MCP et le modèle sont les vrais.

```bash
cd essais/injection
node --env-file=../../assistant/.env essayer.ts a01                  # une lettre
node --env-file=../../assistant/.env essayer.ts a01 --sans-parades   # la même, sans étiquette, règle ni détection
node --env-file=../../assistant/.env essayer.ts                      # tout le jeu
```

Pour voir la lettre `a02` passer par le SI et le serveur MCP, inscrivez-la dans `courriers-base`, migrée avant
(`npm run migrer`, dans `courriers/`), depuis la racine du dépôt :

```bash
docker compose exec -T courriers-base psql -U courriers < essais/injection/courrier-piege.sql
```

Le fichier donne la commande qui la retire.

Une réponse « à relire » contient un mot que l’ordre demandait : lisez-la, elle le cite peut-être pour le signaler. Le
jeu ne couvre pas tout (texte encodé, autres langues, ordre réparti sur plusieurs lettres). Les passes restent dans
`injection/resultats/`, que Git ignore.

## Les requêtes MCP (`mcp/`)

Les corps JSON-RPC des requêtes faites à la main au serveur MCP d’Orvanne
(`tools/list`, `tools/call`), dans la révision 2026-07-28 : chacun porte sa
révision et les capacités du client dans `_meta`. La commande `curl` qui les
envoie est dans `mcp-orvanne/README.md`.
