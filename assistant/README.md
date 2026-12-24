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

## Le modèle d’embedding

Décidé le 16/12/2026. À revoir à chaque nouveau modèle candidat (voir la fin).

### Le choix

- **Modèle** : EmbeddingGemma 2 270M, texte seul, de Google.
- **Chez Ollama** : `embeddinggemma-2:270m`, ID `c21dd30c1e38` (304 Mo). Toujours
  avec l’étiquette : `embeddinggemma-2` seul désigne la version texte et image,
  de 1,3 Go.
- **Vecteurs** : 768 dimensions, la dimension native, sans raccourcir.
- **Licence** : Apache 2.0. La fiche demande de respecter la politique d’usage
  de Gemma, sa liste d’usages interdits (Gemma Prohibited Use Policy) : lue avec
  le juriste.
- **Préfixes** : la question s’écrit `task: search result | query: <question>`,
  une fiche `title: <titre> | text: <texte>`. Les vecteurs des fiches et des
  questions viennent toujours de ce modèle.
- **Variable** : `MODELE_EMBEDDING` (`.env.example`).

### La règle

Sur la carte à côté de Ministral sans le chasser, puis le mieux placé sur les
questions d’Orvanne ; une ou deux questions d’écart ne départagent pas.

### Les mesures

34 fiches (24 de garantie, 10 communes), 26 questions de conseillers qui ont
une réponse dans les fiches. On compte les questions dont la bonne fiche arrive en tête, et
dans les trois premières. Carte de 8 Go, Ollama 0.40.22, 16/12/2026.

| | EmbeddingGemma 2 270M | Qwen3-Embedding 0.6B | BGE-M3 |
| --- | --- | --- | --- |
| licence | Apache 2.0 | Apache 2.0 | MIT |
| dimension | 768 | 1 024 | 1 024 |
| en tête, sans préfixe | 24 sur 26 | 23 sur 26 | 23 sur 26 |
| dans les 3, sans préfixe | 24 sur 26 | 25 sur 26 | 26 sur 26 |
| en tête, avec préfixes | 24 sur 26 | 24 sur 26 | sans préfixe |
| dans les 3, avec préfixes | 24 sur 26 | 25 sur 26 | sans préfixe |
| place restante sur la carte, Ministral chargé | 1 060 Mio | 460 Mio | 784 Mio |

### Pourquoi

- Les trois modèles font jeu égal sur les questions d’Orvanne, à une ou deux
  questions près.
- EmbeddingGemma 2 est le plus petit : il laisse le plus de place à côté de
  Ministral.
- Son format de fiche prévoit un titre, et chaque fiche d’Orvanne en a un.

### Les risques, et ce qui les couvre

- Chargé avant Ministral, le modèle d’embedding est déchargé quand Ministral
  arrive ; il se recharge à la question suivante. Ministral n’est pas chassé,
  parce que le modèle d’embedding tient à côté de lui.
- Une question formulée sans aucun mot de la fiche peut manquer sa fiche :
  les questions d’essai se repassent à chaque changement des fiches.
- Le français n’est qu’une des langues du modèle : la fiche prévient que les
  langues ne sont pas toutes servies également.

### Quand revoir ce choix

- Un nouveau modèle candidat sort : les questions d’essai se repassent sur lui
  et sur le modèle retenu. Changer de modèle oblige à recalculer tous les vecteurs.
- Les fiches s’allongent, ou d’autres documents s’ajoutent.
- La version d’Ollama, le serveur ou la carte changent.
- Au plus tard le 16/03/2027.

## Vectoriser les fiches de garanties

Les fiches sont dans `documents/garanties/` : une par garantie et par formule,
plus les fiches communes. Le modèle d’embedding tourne dans Ollama.

```bash
cd assistant
npm install                          # le SDK openai
cp .env.example .env                 # OPENAI_BASE_URL, OPENAI_API_KEY, MODELE_EMBEDDING
node --env-file=.env vectoriser.ts   # toutes les fiches, par lots ; rien n’est stocké
```

- `fiches.ts` lit les fiches ; `embeddings.ts` ajoute le préfixe du modèle
  (`pourQuestion`, `pourFiche`) et envoie les textes par lots de 32.
- Le modèle a appris avec ces préfixes (sa fiche) : une question prend
  toujours `pourQuestion`, une fiche toujours `pourFiche`, sans les mélanger.
- La route compatible OpenAI d’Ollama coupe un texte trop long sans erreur :
  seul `usage.prompt_tokens` le montre.

## La base de l’assistant

Les passages des documents et leurs vecteurs sont rangés dans une base
PostgreSQL, le service `assistant-base` du `compose.yaml` : l’image
`pgvector/pgvector:pg19`, PostgreSQL avec l’extension pgvector installée. Les
migrations du dossier `migrations/` créent l’extension `vector`, la table
`passages` et ses index, puis la table `documents`.

```bash
docker compose up -d --wait assistant-base   # à la racine du dépôt
cd assistant
npm install                                   # pg, pgvector, node-pg-migrate et unpdf
npm run migrer                                # les migrations pas encore passées
node --env-file=.env ingerer.ts               # voir « Ingérer les documents »
```

- La colonne `embedding` n’accepte que des vecteurs de 768 nombres. La
  colonne `modele` dit quel modèle a calculé chaque vecteur.
- La migration de `documents` vide `passages` : les vecteurs des fiches ne s’y
  migrent pas, l’ingestion remplit la table avec les passages des documents.

## Chercher les passages

`chercher.ts` rend les `k` passages (5 par défaut) les plus utiles pour une
question, de trois façons (`--mode`) :

- `sens` (par défaut) : la question est vectorisée avec son préfixe, puis
  comparée aux passages par la distance cosinus (`<=>`) ;
- `texte` : le plein texte de PostgreSQL ; les passages qui ont au moins un
  mot de la question, réduit à sa racine, classés par `ts_rank_cd` ;
- `hybride` : les deux, fusionnés par leurs rangs (voir « Plein texte,
  recherche hybride et reclassement »).

Avec `--reclasser`, la recherche rend 20 candidats, et le reranker en garde
`k`. Avec un numéro d’adhérent, `chercher.ts` lit la formule de son contrat
par le serveur MCP d’Orvanne et ne garde que les passages de cette formule, plus les passages
communs (conditions générales, documents pratiques).

```bash
docker compose up -d mcp-orvanne assistant-base # à la racine du dépôt
cd assistant
node --env-file=.env chercher.ts "Ma chambre seule à l’hôpital est-elle prise en charge ?"
node --env-file=.env chercher.ts "Je ne veux pas avancer l’argent à la pharmacie, comment faire ?" --adherent 18204 --mode hybride
node --env-file=.env chercher.ts "Que dit l’article 13 des conditions générales ?" --adherent 18204 --mode hybride --reclasser
```

- Chaque ligne donne le score, le contexte du passage et, pour un PDF, sa
  page. Le score dépend du mode : la similarité (1 moins la distance
  cosinus), le score du plein texte, la somme de la fusion, ou la note du
  reranker. Il classe les passages d’une même recherche ; il ne dit pas si une
  réponse existe : une question sans réponse dans les documents en rend quand
  même `k`.
- Le filtre compare le code de la formule (`equilibre`), pas son nom
  (« Équilibre ») : `si.ts` a la table des deux.

## Répondre d’après les documents

L’assistant répond aux questions des conseillers d’après les documents
d’Orvanne, et cite ses sources. Il ne compte pas sur ce que le modèle a
appris : à chaque question, il lui donne les passages des documents qui y
répondent. C’est une génération augmentée par la recherche (RAG).

Deux temps :

1. **Préparer**, une fois, puis à chaque document modifié : lire chaque
   document, le découper en passages, calculer le vecteur de chaque passage,
   ranger passages et vecteurs dans la base `assistant-base`.
2. **Répondre**, à chaque question : calculer le vecteur de la question,
   chercher les passages les plus proches, les donner à Ministral avec la
   question, puis afficher sa réponse et ses sources.

```
préparer   documents/ ── lire ── découper ── vectoriser ── ranger ──▶ assistant-base
répondre   question ── vectoriser ── chercher ◀── assistant-base
                                        │
                                        ▼
                     invite : passages + question ── Ministral ──▶ réponse et sources
```

Le modèle ne connaît pas les garanties d’Orvanne : sans passages, il invente
une réponse qui a l’air juste. Les garanties changent chaque année ; seuls les
documents sont à jour.

## Découper les documents en passages

Les documents d’Orvanne sont dans `documents/` (voir son README). Chacun se
découpe en passages, en suivant sa structure :

- les conditions générales (PDF) : un passage par article, page gardée pour
  la citation ; le sommaire et le pied de page sont écartés ;
- un tableau des garanties (Markdown) : un passage par ligne d’acte, qui
  garde le nom de ses colonnes, et un pour l’en-tête du tableau ;
- un document pratique : un passage, ou plusieurs s’il est long.

Un texte plus long que `TAILLE_MAX` (800 caractères) est recoupé par
phrases ; la dernière phrase d’un passage est répétée au début du suivant
(`CHEVAUCHEMENT`). Chaque passage garde son contexte : le document, la
formule, l’article.

```bash
cd assistant
npm install                      # unpdf, qui lit le texte des PDF
node voir-passages.ts ../documents/conditions-generales/conditions-generales-2027.pdf
node voir-passages.ts ../documents/garanties/equilibre/tableau-des-garanties.md 5
```

`voir-passages.ts` liste les passages d’un document, avec leur page et leur
longueur ; suivi de numéros, il affiche seulement ces passages, en entier.
Il n’appelle aucun modèle et n’écrit rien en base.

## Ingérer les documents

`ingerer.ts` prépare les documents pour la recherche : il lit chaque document,
le découpe en passages, calcule leurs vecteurs et les range dans la base, avec
les métadonnées du document (chemin, type, formule, édition, empreinte).

```bash
docker compose up -d --wait assistant-base   # à la racine du dépôt
cd assistant
npm run migrer
node --env-file=.env ingerer.ts               # après chaque changement dans documents/
node --env-file=.env ingerer.ts --tout        # après un changement de modèle ou de découpage
```

- Documents lus : `documents/conditions-generales/*.pdf`,
  `documents/garanties/*/tableau-des-garanties.md` et `documents/pratique/*.md`.
  Les fiches de garanties (`documents/garanties/<formule>/<acte>.md`) n’en
  font pas partie.
- Rejouable : un document dont l’empreinte (SHA-256 du fichier) n’a pas changé
  n’est pas refait. Un document changé est refait dans une transaction : ses
  anciens passages partent, les nouveaux arrivent, tout ou rien. Un document
  retiré du dossier est retiré de la base, avec ses passages (`ON DELETE
  CASCADE`).
- L’empreinte ne voit que le fichier. Après un changement de modèle
  d’embedding (`MODELE_EMBEDDING`) ou de découpage (`TAILLE_MAX`,
  `CHEVAUCHEMENT`), relancez avec `--tout`. Sans lui, le programme refuse de
  mêler deux modèles dans la base.
- `ingerer.ts` remplace `indexer.ts`, qui rangeait les fiches.

## Répondre aux questions des conseillers

`demander.ts` pose une question à l’assistant. Il cherche les passages les plus
proches (`chercher()`, filtrés par la formule de l’adhérent), les envoie
numérotés à Ministral avec la consigne de `consigne.ts`, affiche la réponse au
fil de la génération, puis les sources citées.

```bash
node --env-file=.env demander.ts "Combien sont remboursées les lunettes ?" --adherent 18204
node --env-file=.env demander.ts "…" -k 8   # plus de passages dans l’invite (10 au plus)
```

- Le modèle : `MODELE_REPONSE` dans `.env` (voir `.env.example`), servi par le
  même Ollama que les embeddings.
- Citations : après chaque information, le modèle écrit le numéro du passage
  entre crochets. Le code relève ces numéros, signale ceux qui ne renvoient à
  aucun passage envoyé, et affiche la source de chaque passage cité (contexte
  et page, lus en base). La liste des sources ne vient jamais du modèle : le code
  la lit en base.
- « Je ne sais pas » : quand les passages ne donnent pas la réponse, la
  consigne demande une phrase fixe (`PHRASE_SANS_REPONSE`). Le code la
  reconnaît, seule ou suivie d’autre chose ; dans le second cas, il demande de
  vérifier.
- Réglages (`REGLAGES` de `repondre.ts`) : `temperature: 0`, réflexion coupée,
  `max_completion_tokens: 400`. Le code des courriers et des essais dit encore
  `max_tokens` : les versions d’Ollama d’alors ignoraient
  `max_completion_tokens`, qu’Ollama respecte désormais.
- L’assistant cite, il ne calcule pas : il donne le taux ou le forfait et ses
  conditions, jamais un remboursement calculé à partir d’une dépense.
- `repondre()` et `rediger()` s’importent : `repondre()` cherche puis rédige ;
  `rediger()` rédige à partir de passages déjà choisis.

## Plein texte, recherche hybride et reclassement

La recherche par le sens rate parfois un mot exact (« l’article 13 ») ; le
plein texte le trouve, mais rate un synonyme. L’assistant combine les deux,
puis fait relire les meilleurs candidats par un reranker.

- **Plein texte** : la migration `1797611400000_plein-texte.sql` ajoute à
  `passages` la colonne générée `recherche` (`to_tsvector('french', contexte
  || ' ' || texte)`), calculée par PostgreSQL, et son index GIN. La question
  passe par `plainto_tsquery('french', …)`, dont les mots sont reliés par OU :
  avec ET, presque aucune question de conseiller ne trouve de passage.
  La configuration `french` garde les accents : une question écrite sans
  accent (« hopital ») ne rejoint pas le mot accentué.
- **Recherche hybride** : les 20 premiers passages par le sens et les 20
  premiers par les mots, chacun avec le même filtre par formule, fusionnés
  par leurs rangs (RRF) : un passage reçoit 1 / (60 + son rang) dans chaque
  classement où il paraît, et la somme le classe. Une distance et un score du
  plein texte ne se comparent pas : on fusionne les rangs.
- **Reclassement** : les 20 candidats de la recherche hybride partent au
  reranker, Qwen3-Reranker 0.6B servi par llama-server (service
  `assistant-reranker`, sur le processeur). Il note chaque passage pour la
  question ; `repondre.ts` garde les 5 mieux notés. Aucun seuil sur la note :
  elle ne dit pas si une réponse existe.

```bash
echo "LLAMA_API_KEY=$(openssl rand -hex 32)" >> .env   # à la racine, une seule fois
docker volume create llama-cache-ia-locale             # s’il n’existe pas encore
docker compose up -d assistant-reranker
cd assistant
npm run migrer                                         # la colonne recherche et son index
```

Dans `assistant/.env`, `RERANKER_URL` donne l’adresse du reranker et
`LLAMA_API_KEY` la même clé que le `.env` de la racine. Au premier lancement,
llama-server télécharge le modèle (639 Mo) sans afficher de progression ;
`docker compose logs assistant-reranker` montre quand il est prêt.

## Répondre avec le dossier de l’adhérent

`demander.ts --adherent <n°>` répond avec des outils : le modèle choisit
lesquels appeler, le programme les exécute, et recommence jusqu’à la réponse.
Sans `--adherent`, `demander.ts` répond d’après les documents seuls.

```bash
cd assistant
node --env-file=.env demander.ts --adherent 18204 "Donnez la formule d’Anne Laurent et ses remboursements en cours."
```

- **La boucle** : `agent.ts`. Un tour, c’est une requête au modèle. S’il
  demande des outils, le code les exécute dans l’ordre, ajoute leurs résultats
  et recommence ; s’il répond, la boucle est finie.
- **Les arrêts du code** : cinq tours (`TOURS_MAX`), 3 400 jetons d’invite
  (`BUDGET_JETONS`, comptés avant l’envoi), deux minutes (`DELAI_MS`). Chacun
  rend une phrase fixe au conseiller. Un appel déjà fait n’est pas refait.
- **Pourquoi un budget** : au-delà des 4 096 jetons du serveur, Ollama retire
  les premiers messages sans prévenir, question comprise.
- **Les outils** : `outils/index.ts` en donne la liste. Trois viennent du
  serveur MCP d’Orvanne (`outils/orvanne.ts`), le quatrième est local
  (`outils/garanties.ts`).
  - `dossier_adherent` : la formule, le contrat, l’ancienneté ;
  - `remboursements_adherent` : cinq lignes au plus, filtrées par catégorie,
    statut ou date ;
  - `courriers_adherent` : ses trois derniers courriers, avec la demande résumée
    par le traitement de nuit ;
  - `chercher_garanties` : la recherche dans les documents, filtrée par la
    formule du contrat ; ses passages sont numérotés d’un appel à l’autre.
- Le programme affiche chaque appel, ses arguments et sa durée : c’est une
  sortie de développement, pas un journal.

## Le serveur MCP d’Orvanne

L’assistant n’appelle plus le SI : il est le client du serveur MCP d’Orvanne (`../mcp-orvanne/`), à l’adresse
`MCP_ORVANNE_URL`.

- **Le client** : `mcp.ts`. Une connexion, ouverte au premier besoin puis gardée ; révision 2026-07-28 ; dix secondes
  au plus par requête. `appelerOutil` rend toujours un texte, jamais une exception.
- **La traduction** : `outils/orvanne.ts` donne au modèle le nom, la description et le schéma de chaque outil, rien
  d’autre. La boucle (`agent.ts`) ne sait pas d’où vient un outil.
- **La liste blanche** : `ACCEPTES`. Un outil ajouté au serveur n’arrive au modèle qu’une fois écrit là.
- **Le dossier ouvert** : le serveur ne le connaît pas. L’assistant refuse tout autre numéro avant l’appel.
- **La formule** : `si.ts` la lit par `dossier_adherent`, appelé par le code.
- **Le jeton d’accès** : `MCP_ORVANNE_JETON`, dans `.env`, le même que dans le `.env` de la racine. Le SDK l’envoie
  dans l’en-tête `Authorization` de chaque requête.

```bash
docker compose up -d --build mcp-orvanne   # à la racine du dépôt ; lance aussi le SI et sa base
```

## Les textes venus de l’extérieur

Le résumé d’un courrier est écrit à partir d’une lettre : son auteur peut y glisser un ordre pour le modèle. C’est une
**injection de prompt** indirecte. Aucune parade n’est sûre à elle seule.

- **Limiter** : les outils ne font que lire, et seulement le dossier ouvert ; aucun n’envoie rien au dehors. C’est ce
  qui tient quand le reste échoue. Avant d’ajouter un outil, relisez cette ligne.
- **Cloisonner** : `securite.ts` écrit la provenance devant le résultat, `REGLE_DONNEES` (`consigne.ts`) dit au modèle
  de ne pas le suivre.
- **Détecter** : `securite.ts` retire les caractères invisibles et cherche des tournures. Il signale au conseiller, il
  ne bloque pas : il rate des attaques et se trompe parfois.
- **Mesurer** : `../essais/injection/`, après chaque changement de modèle, de consigne ou d’outil.

## L’API de l’assistant

`serveur.ts` met l’assistant derrière une route HTTP : `POST /questions`, avec le numéro du dossier ouvert et la
question. La réponse arrive en continu, par évènements (SSE). `GET /sante` dit que le service est debout.

Une seule fois, le jeton d’accès de l’API, tiré au hasard et écrit sans être affiché :

```bash
echo "ASSISTANT_JETON=$(openssl rand -hex 32)" >> .env    # à la racine du dépôt
docker compose up -d --build assistant                     # construit l’image, puis lance l’API
export $(grep '^ASSISTANT_JETON=' .env)                    # le terminal connaît le jeton
curl -N -H "Authorization: Bearer $ASSISTANT_JETON" \
  --json '{"adherent":18204,"question":"Où en est le remboursement des lunettes ?"}' http://localhost:3400/questions
```

- **Les évènements** : `outil` après chaque appel, `texte` à chaque morceau, puis `sources`, `signalement` si un
  courrier est suspect, et `fin`. En cas de panne, `erreur`. Un flux fermé sans `fin` ni `erreur` est incomplet.
- **Un texte provisoire** : un évènement `outil` annule le texte écrit avant lui. Sans `libelle`, l’appel a été refusé
  par le code : l’écran efface ce texte, et n’affiche rien d’autre.
- **La fin** : `raison` vaut `reponse`, ou le nom de la limite atteinte (`agent.ts`), avec sa phrase dans `message`.
- **Les refus**, avant le flux : 401 sans jeton, 413 au-delà de 16 Kio, 400 pour un corps invalide.
- **Le départ du client** arrête la requête au modèle, l’appel MCP et le reclassement en cours.
- **Le journal** : une ligne par requête, dans `docker compose logs assistant`. Issue, appels, jetons, durée ; ni
  question, ni réponse, ni numéro. `journal/outils.jsonl` ne reçoit que les questions posées par `demander.ts`.
- **Les fichiers** : `serveur.ts` (la route), `etapes.ts` (les évènements), `Dockerfile` (l’image).

## Fiabiliser les outils

- **Le modèle des outils** : Ministral 3 8B, celui des réponses. Mesuré en décembre 2026 sur le jeu de
  `../essais/outils/` ; **à revoir à chaque nouveau modèle**, et après tout changement d’une description ou de la
  consigne.
- **Une seconde chance, pas deux** : des arguments refusés reviennent au modèle avec leur raison. Un second refus
  arrête la boucle, avec une phrase pour le conseiller.
- **Aucune action** : les outils lisent. Pour relancer, envoyer ou modifier, l’assistant renvoie au conseiller.
- **Le journal** : `journal/outils.jsonl`, sur le poste seulement. Une ligne par appel (outil, statut, durée) et une par
  question (fin, tours, jetons). Ni question, ni arguments, ni résultat, ni réponse.
- **Les contrôles** : `node --env-file=.env --test outils/outils.test.ts`, sans modèle ni serveur MCP.

## La réflexion

Certains modèles écrivent une réflexion avant de répondre ou d’appeler un outil. `REFLEXION_ASSISTANT`, dans `.env`,
en règle le niveau.

- **La décision** (décembre 2026) : `none`. Le modèle retenu, Ministral 3 8B, n’a pas de réflexion ; un conseiller
  au téléphone attend une réponse courte.
- **À revoir avec le modèle** : la capacité `thinking` dans `ollama show`, puis le jeu de `../essais/outils/`, à chaque
  niveau (`evaluer.ts --modele … --reflexion …`).
- **Ce qu’elle coûte** : ses jetons comptent dans la limite de la réponse. Dès qu’elle est active, `agent.ts` porte cette
  limite de 400 à 1 000 jetons, et réduit d’autant le budget de l’invite.
- **Ce qu’on en garde** : sa longueur, rien d’autre. Son texte n’est ni affiché, ni renvoyé au modèle, ni journalisé.

## Les retours des conseillers

Chaque échange terminé est gardé dans la table `echanges` de la base : conseiller, dossier, question, réponse, sources, outils, modèle,
raison de la fin. L’avis du conseiller va dans `retours` (`utile` ou `a-revoir`, motifs, commentaire) : un seul par conseiller et par échange.

Créez les tables avant de relancer l’API : `npm run migrer`.

- Ce sont des données de santé : elles servent à améliorer l’assistant, leur accès est restreint, et leur durée de conservation se fixe
  avec le DPO. Supprimer un échange supprime ses retours.
- Le journal de l’API, lui, ne porte toujours ni question, ni réponse, ni numéro de dossier.
- Un échange arrêté par le conseiller, ou en erreur, n’est pas gardé.

`essais/retours/semaine-fictive.sql` remplit les deux tables d’une semaine inventée, pour essayer les requêtes.
