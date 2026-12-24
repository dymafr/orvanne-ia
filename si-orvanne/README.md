# si-orvanne

Le système d’information (SI) de démonstration d’Orvanne : une API en lecture
seule, en TypeScript, sur une base PostgreSQL. Toutes les données sont
fictives : 180 000 adhérents, leur contrat, les garanties des trois formules
(Essentielle, Équilibre, Confort) et les remboursements des douze derniers
mois. Le dossier n° 18 204, celui d’Anne Laurent, sert d’exemple d’un bout à
l’autre de la formation.

Le SI est fourni : la formation s’en sert sans l’enseigner. Il se lance depuis
la racine du dépôt, avec `docker compose up -d`, et répond sur
http://localhost:3100.

## Routes

| Route | Réponse |
| --- | --- |
| `GET /sante` | l’état du SI et le nombre d’adhérents |
| `GET /formules` | les trois formules et leurs garanties |
| `GET /adherents?nom=Laurent` | les vingt premiers adhérents de ce nom |
| `GET /adherents/18204` | un adhérent et son contrat |
| `GET /adherents/18204/remboursements` | ses cinquante derniers remboursements |
| `GET /adherents/1721/courriers` | ses vingt derniers courriers : type, date, état, demande résumée |

La dernière route lit la base du traitement de nuit (`courriers-base`), par une
seconde connexion que PostgreSQL limite à la lecture. Elle ne rend jamais le
texte d’un courrier.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/serveur.ts` | le serveur HTTP |
| `src/routes.ts` | les routes et leurs requêtes |
| `src/base.ts` | la connexion à la base, préparée au premier lancement |
| `src/courriers.ts` | la lecture des fiches de courriers, dans `courriers-base` |
| `base/schema.sql` | les tables |
| `base/donnees-fictives.sql` | les données, recréées à l’identique à chaque nouvelle base |
| `Dockerfile` | la recette de l’image du SI |

Node.js exécute directement ces fichiers TypeScript : ils n’emploient que des
annotations de type, qu’il efface au chargement. `npm run typecheck` vérifie
les types (après `npm install`).
