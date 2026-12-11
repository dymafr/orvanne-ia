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
```

La fiche s’affiche en JSON, au fil de l’écriture, dans la forme que décrit son
schéma. Une information que le courrier ne donne pas vaut `null`, ou une
liste vide.
