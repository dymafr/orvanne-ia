# courriers

Le programme de traitement des courriers des adhérents : il lit chaque courrier
et chaque justificatif, et en tire une fiche. Les courriers d’exemple sont
fictifs, scans compris.

Il appelle un modèle local par l’API compatible OpenAI, avec le SDK `openai` :
l’adresse du serveur, la clé et le nom du modèle viennent du fichier `.env`.

```bash
cd courriers
npm install
cp .env.example .env            # Ollama par défaut ; LM Studio en commentaire
node --env-file=.env lire.ts    # lit exemples/anne-laurent-lunettes.txt
node --env-file=.env lire.ts exemples/thomas-mercier-pharmacie.txt
node --env-file=.env lire.ts exemples/julie-petit-hospitalisation.pdf
node --env-file=.env lire.ts exemples/julie-petit-hospitalisation.pdf --texte
node --env-file=.env lire.ts exemples/hugo-bernard-naissance.jpg
node --env-file=.env lire.ts exemples/julie-petit-hospitalisation-scan.pdf
node --env-file=.env lire.ts exemples/anne-laurent-lunettes-scan.pdf --image
node --env-file=.env lire-justificatif.ts exemples/paul-garnier-devis-couronne.pdf
node --env-file=.env lire-justificatif.ts exemples/thomas-mercier-facture-pharmacie.pdf
node --env-file=.env lire-justificatif.ts exemples/elise-garcia-facture-implant-scan.pdf
```

Un courrier se lit en texte (`.txt`), en PDF (`.pdf`) ou en photo (`.png`, `.jpg`, `.webp`) ; une photo
est lue par le modèle à vision, et sa fiche part toujours en relecture. Le texte d’un PDF
est extrait avec `unpdf`. Avec `--texte`, le programme affiche le texte lu,
sans appeler le modèle. Un PDF scanné est lu par reconnaissance de caractères (`tesseract.js`, sur le
processeur, données de langue installées avec les paquets) ; avec `--image`, un
scan d’une page est lu par le modèle à vision. Un PDF protégé par un mot de passe
ou de plus de 20 pages est refusé avec un message, avant tout appel au modèle.

Un justificatif de soins (devis ou facture) se lit avec `lire-justificatif.ts` : un PDF natif par son
texte, un scan d’une page en image. Le programme vérifie que les montants s’accordent (somme des lignes,
parts et total) et, pour un PDF natif, qu’ils se lisent dans le document. Il ne calcule aucun remboursement.

La fiche s’affiche en JSON, au fil de l’écriture, dans la forme que décrit son
schéma. Une information que le courrier ne donne pas vaut `null`, ou une
liste vide.

## Le traitement des courriers reçus

Chaque courrier reçu est inscrit dans une base PostgreSQL, le service `courriers-base` du `compose.yaml`,
avec son état (`recu`, `en_file`, `lu`, `a_relire`, `erreur`) et sa fiche. La table se crée par des migrations, des
fichiers SQL du dossier `migrations/`, appliqués dans l’ordre par node-pg-migrate.

```bash
docker compose up -d courriers-base          # à la racine du dépôt
cd courriers
npm run migrer                               # crée ou met à jour les tables
node --env-file=.env inscrire.ts exemples/lot
node --env-file=.env mettre-en-file.ts       # une tâche par courrier reçu
node --env-file=.env travailleur.ts          # traite les tâches une à une ; Ctrl+C l’arrête proprement
```

Un fichier déjà inscrit (même empreinte) ne l’est pas deux fois. Une migration déjà appliquée ne se modifie
jamais : un changement de la base s’écrit dans une nouvelle migration (`npx node-pg-migrate create <nom> -j sql`).

Les courriers à traiter passent par une file de traitement, gérée par pg-boss dans la même base (schéma
`pgboss`, créé au premier lancement) : une tâche par courrier, qui ne porte que son identifiant. Le
travailleur prend les tâches une à une ; s’il s’arrête, celles qui restent l’attendent dans la file.

## Plusieurs courriers à la fois, et le débit

Le travailleur lit `COURRIERS_TRAVAILLEURS` courriers à la fois (1 par défaut). Gardez-en un par place du
serveur de modèles : sur le poste, Ollama a une place (`OLLAMA_NUM_PARALLEL` dans le `compose.yaml`), avec
un cache en `q8_0`. Sur une autre carte, le nombre de places se remesure (`ollama ps`, puis le débit).

```bash
npm run migrer                                           # en_file_le et pris_le
node --env-file=.env mettre-en-file.ts
COURRIERS_TRAVAILLEURS=2 node --env-file=.env travailleur.ts
node --env-file=.env debit.ts                            # un passage par mise en file : durée, débit, médiane
```

## Reprendre après une panne

Les réglages de la file sont dans `file.ts` (`REGLAGES`). Qui rattrape quoi :

- une coupure brève du serveur : le SDK réessaie deux fois (`maxRetries` de `client.ts`) ;
- un serveur redémarré en quelques minutes : la file réessaie trois fois, après un délai qui double ;
- une panne plus longue : la tâche finit dans la file `courriers-en-erreur` (gardée 14 jours au plus,
  `retentionSeconds` par défaut) ; une fois la cause réglée, `node --env-file=.env reprendre.ts` la relance,
  mille tâches par appel de `redrive`, jusqu’à vider la file ;
- un programme arrêté net : le signe de vie manque, la tâche est relancée sans attendre l’expiration ;
- une fiche toujours invalide, un document refusé : erreur métier, le courrier passe à `a_relire` ou
  `erreur` avec un code, sans nouvelle tentative.
