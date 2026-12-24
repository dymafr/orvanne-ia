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

Un adhérent absent ou un SI qui ne répond pas donnent une phrase, marquée
`isError`, jamais une exception.

## Lancer le serveur

Depuis la racine du dépôt :

```bash
docker compose up -d --build mcp-orvanne   # construit l’image, lance le SI puis le serveur
docker compose ps                          # mcp-orvanne publié sur 127.0.0.1:3300
```

Le serveur répond sur http://localhost:3300/mcp, depuis le poste seulement.
Les autres services du `compose.yaml` le joignent par http://mcp-orvanne:3000/mcp.

## Une requête à la main

Les corps des requêtes sont dans `essais/mcp/` :

```bash
curl -s http://localhost:3300/mcp \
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
| `src/outils/dossier.ts` | l’outil `dossier_adherent` |
| `src/outils/remboursements.ts` | l’outil `remboursements_adherent` |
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
  --protocol-era modern --method tools/list --format json | jq '.result.tools[].name'
./node_modules/.bin/mcp-inspector --cli --transport http --server-url http://localhost:3300/mcp \
  --protocol-era modern --method tools/call --tool-name remboursements_adherent \
  --tool-arg numero=18204 --tool-arg categorie=optique
echo $?   # 0 : réussi ; 5 : l’outil a rendu une erreur ; 4 : serveur injoignable ; 1 : autre erreur
```

Sans `--protocol-era modern`, l’inspecteur parle la révision de 2025, que le
serveur refuse. Ne passez pas par `npx` : le binaire du projet garde la version
fixée dans `package.json`.
