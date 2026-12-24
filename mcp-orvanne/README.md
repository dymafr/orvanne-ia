# mcp-orvanne

Le serveur MCP d’Orvanne : il ouvre le SI à l’assistant des conseillers, en
lecture seule, par le protocole MCP (révision 2026-07-28, transport Streamable
HTTP). Il n’appelle que des routes `GET` de l’API du SI, et ne garde rien d’une
requête à l’autre.

## Les outils

| Outil | Ce qu’il rend |
| --- | --- |
| `dossier_adherent` | le dossier réduit de l’adhérent : nom, formule, statut et date d’effet du contrat, date d’adhésion |
| `remboursements_adherent` | ses derniers remboursements, cinq au plus, filtrés par catégorie, statut ou date |
| `courriers_adherent` | ses derniers courriers, trois au plus : type, date, état, et la demande résumée par le traitement de nuit |

Un adhérent absent ou un SI qui ne répond pas donnent une phrase, marquée
`isError`, jamais une exception.

## Lancer le serveur

Une seule fois, le jeton d’accès : tiré au hasard, écrit sans être affiché, puis
donné à l’assistant.

```bash
echo "MCP_ORVANNE_JETON=$(openssl rand -hex 32)" >> .env   # à la racine du dépôt
grep '^MCP_ORVANNE_JETON=' .env >> assistant/.env          # la même valeur pour l’assistant
```

Depuis la racine du dépôt :

```bash
docker compose up -d --build mcp-orvanne   # construit l’image, lance le SI puis le serveur
docker compose ps                          # mcp-orvanne publié sur 127.0.0.1:3300
```

Le serveur répond sur http://localhost:3300/mcp, depuis le poste seulement.
Les autres services du `compose.yaml` le joignent par http://mcp-orvanne:3000/mcp.

## Qui peut appeler le serveur

Chaque requête passe cinq contrôles, dans cet ordre, avant d’atteindre un outil :

| Contrôle | Sinon |
| --- | --- |
| `Host` : un nom qui mène au serveur | 403 |
| `Origin` : absent, ou une page du poste | 403 |
| le jeton d’accès, dans l’en-tête `Authorization: Bearer …` | 401 |
| 120 requêtes par minute au plus | 429 |
| l’adresse `/mcp` | 404 |

Le jeton est partagé avec un seul appelant, l’assistant. Il ne dit pas quel
conseiller pose la question, et n’expire pas : pour le changer, retirez les deux
lignes `MCP_ORVANNE_JETON`, recréez-les, puis relancez le serveur et
l’assistant. Avec plusieurs applications ou des droits par personne, il faut un
fournisseur d’identité et OAuth 2.1.

## Le journal des appels

Une ligne JSON par requête : la date, l’appelant, l’outil, le statut, la durée
et la taille de la réponse. Jamais d’argument ni de résultat.

```bash
docker compose logs --no-log-prefix mcp-orvanne --tail 5
```

## Une requête à la main

Le terminal a besoin du jeton, lu dans le `.env` de la racine sans être affiché :

```bash
export $(grep '^MCP_ORVANNE_JETON=' .env)
```

Les corps des requêtes sont dans `essais/mcp/` :

```bash
curl -s http://localhost:3300/mcp \
  -H "Authorization: Bearer $MCP_ORVANNE_JETON" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "MCP-Protocol-Version: 2026-07-28" \
  -H "Mcp-Method: tools/list" \
  -d @essais/mcp/tools-list.json | jq '.result.tools[].name'
```

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/serveur.ts` | la fabrique, le gestionnaire du SDK, les gardes `Host` et `Origin`, le serveur HTTP |
| `src/acces.ts` | le jeton d’accès et la limite de débit |
| `src/journal.ts` | une ligne par requête, sans argument ni résultat |
| `src/outils/dossier.ts` | l’outil `dossier_adherent` |
| `src/outils/remboursements.ts` | l’outil `remboursements_adherent` |
| `src/outils/courriers.ts` | l’outil `courriers_adherent` |
| `src/outils/commun.ts` | le schéma du numéro, la forme des résultats et des erreurs |
| `src/si.ts` | les lectures de l’API du SI |
| `Dockerfile` | la recette de l’image |

Comme le SI, Node.js exécute directement ces fichiers TypeScript. `npm run
typecheck` vérifie les types (après `npm install`).

## Inspecter le serveur

L’inspecteur MCP est une dépendance de développement, à une version fixée.
Après `npm install` dans `mcp-orvanne/`, le serveur lancé :

```bash
cd mcp-orvanne
./node_modules/.bin/mcp-inspector --cli --transport http --server-url http://localhost:3300/mcp \
  --protocol-era modern --header "Authorization: Bearer $MCP_ORVANNE_JETON" \
  --method tools/list --format json | jq '.result.tools[].name'
./node_modules/.bin/mcp-inspector --cli --transport http --server-url http://localhost:3300/mcp \
  --protocol-era modern --header "Authorization: Bearer $MCP_ORVANNE_JETON" \
  --method tools/call --tool-name remboursements_adherent \
  --tool-arg numero=18204 --tool-arg categorie=optique
echo $?   # 0 : réussi ; 3 : jeton refusé ; 5 : l’outil a rendu une erreur ; 4 : serveur injoignable ; 1 : autre erreur
```

Sans `--protocol-era modern`, l’inspecteur parle la révision de 2025, que le
serveur refuse. Ne passez pas par `npx` : le binaire du projet garde la version
fixée dans `package.json`, et npm garderait la commande entière, jeton compris,
dans son journal.
