# courriers

Le programme de traitement des courriers des adhérents : il lit chaque courrier
et chaque justificatif, et en tire une fiche. Les courriers d’exemple sont
fictifs, scans compris.

Il appelle un modèle local par l’API compatible OpenAI, avec le SDK `openai` :
l’adresse du serveur, la clé et le nom du modèle viennent du fichier `.env`.

```bash
cd courriers
npm install
cp .env.example .env            # la passerelle par défaut : collez-y la clé des courriers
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

- un serveur de modèles arrêté : la passerelle réessaie une fois, puis passe au modèle de secours ; le SDK, lui, ne
  réessaie plus (`maxRetries: 0` dans `client.ts`) ;
- un serveur redémarré en quelques minutes : la file réessaie trois fois, après un délai qui double ;
- une panne plus longue : la tâche finit dans la file `courriers-en-erreur` (gardée 14 jours au plus,
  `retentionSeconds` par défaut) ; une fois la cause réglée, `node --env-file=.env reprendre.ts` la relance,
  mille tâches par appel de `redrive`, jusqu’à vider la file ;
- un programme arrêté net : le signe de vie manque, la tâche est relancée sans attendre l’expiration ;
- une fiche toujours invalide, un document refusé : erreur métier, le courrier passe à `a_relire` ou
  `erreur` avec un code, sans nouvelle tentative.

## La relecture par un gestionnaire

Après chaque courrier, la règle de passage (`relecture.ts`) décide si sa fiche est relue. Elle donne des
motifs, en codes : `fiche-invalide` (le modèle n’a pas rendu de fiche valide), `doute` (un numéro ou un
montant que le contrôle ne retrouve pas dans le courrier), `sans-temoin` (une image, sans texte où
vérifier), `sans-numero` (aucun numéro d’adhérent). Sans motif, le courrier est `lu` ; avec un motif au
moins, il est `a_relire`. La règle n’attrape qu’une partie des fiches fausses : une catégorie fausse,
par exemple, ne laisse aucun signal.

```bash
npm run migrer                                 # les colonnes et les états de la relecture
node --env-file=.env relecture-web.ts          # http://127.0.0.1:3200
```

L’écran liste les courriers `a_relire`, le plus ancien en tête. Pour chacun, le document à gauche, la
fiche du modèle à droite, modifiable, avec ses motifs et les doutes du contrôle. « Valider » garde la fiche
du modèle (état `valide`) ; « Enregistrer la correction » range la fiche du gestionnaire dans
`fiche_corrigee` (état `corrige`), sans toucher à celle du modèle. Les deux décisions gardent qui a relu
(`relu_par`, la variable `RELECTURE_GESTIONNAIRE`) et quand (`relu_le`).

Le serveur n’écoute que sur l’adresse locale du poste (`127.0.0.1`) : il n’a pas de connexion par
gestionnaire. Son journal ne porte que des noms d’erreur, jamais une valeur du courrier.

## Chaque nuit, en conteneur

Le service `courriers` du `compose.yaml` fait tourner le programme sans s’arrêter (`nuit.ts`) : le travailleur
de la file, et deux horaires que pg-boss garde dans la base, à l’heure de Paris. À 22 h, la tâche `nuit`
inscrit les courriers déposés dans `courriers/arrivee/`, les met en file et rouvre la file. À 7 h, la tâche
`rapport-du-matin` met la file en pause (la carte revient à l’assistant), écrit le rapport et tire
l’échantillon contrôlé : une fiche acceptée sur cent, au moins une, envoyée en relecture avec le motif
`echantillon` (cinquième motif, « échantillon contrôlé » sur l’écran de relecture). Un horaire manqué (conteneur arrêté à l’heure dite) part une fois au redémarrage ; une nuit
rattrapée en plein jour attend 22 h.

```bash
docker compose up -d --build courriers           # la base, les migrations, puis le programme
docker compose logs courriers                    # les horaires, puis une ligne par courrier
cp courriers/exemples/lot/* courriers/arrivee/   # des courriers à lire (exemples fictifs)
docker compose exec courriers node lancer.ts nuit              # la nuit, tout de suite
docker compose exec courriers node lancer.ts rapport-du-matin  # le rapport, tout de suite
docker compose exec courriers ls rapports        # un rapport par matin, gardé un an
docker compose stop courriers                    # la lecture en cours finit d’abord
```

Le rapport ne contient que des nombres et des identifiants de courriers. Dans le conteneur, la passerelle est
le service `passerelle` (`http://passerelle:4000/v1`), pas `localhost`, et la clé vient de `CLE_COURRIERS`, dans le
`.env` de la racine.
