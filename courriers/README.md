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
```

Un courrier se lit en texte (`.txt`) ou en PDF (`.pdf`). Le texte d’un PDF
est extrait avec `unpdf`. Avec `--texte`, le programme affiche le texte lu,
sans appeler le modèle. Un PDF scanné, protégé par un mot de passe ou de plus
de 20 pages est refusé avec un message, avant tout appel au modèle.

La fiche s’affiche en JSON, au fil de l’écriture, dans la forme que décrit son
schéma. Une information que le courrier ne donne pas vaut `null`, ou une
liste vide.
