// Rédige un brouillon de la lettre d’information, à partir des textes déjà publiés.
//   node --env-file=.env rediger.ts
// Une personne relit le brouillon : ce programme n’envoie rien aux adhérents.
import { readdir, readFile, writeFile } from "node:fs/promises";
import OpenAI from "openai";

function variable(nom: string): string {
  const valeur = process.env[nom];
  if (!valeur) throw new Error(`Variable ${nom} absente : lancez creer-cle.sh`);
  return valeur;
}

const client = new OpenAI({
  baseURL: variable("OPENAI_BASE_URL"),
  apiKey: variable("OPENAI_API_KEY"),
  timeout: 600_000, // le même délai que la passerelle : après un repli, le modèle local peut être lent
  maxRetries: 0, // la passerelle réessaie déjà
});

const CONSIGNE = `Vous rédigez la lettre d’information d’Orvanne, une mutuelle santé, pour ses adhérents.
Un titre, puis un court paragraphe par texte fourni. Le lecteur est toujours vouvoyé.
Reprenez seulement ce que disent les textes : n’ajoutez ni date, ni chiffre, ni conseil.`;

// Le seul dossier que ce programme lit : des textes déjà publiés sur le site d’Orvanne.
const DOSSIER = new URL("../../documents/communication/", import.meta.url);
const noms = (await readdir(DOSSIER)).filter((nom) => nom.endsWith(".md")).sort();
const textes = await Promise.all(noms.map((nom) => readFile(new URL(nom, DOSSIER), "utf8")));
console.log(`Textes lus : ${noms.join(", ")}`);

try {
  const { data, response } = await client.chat.completions
    .create({
      model: variable("LETTRE_MODELE"),
      max_completion_tokens: 900,
      messages: [
        { role: "system", content: CONSIGNE },
        { role: "user", content: textes.join("\n\n") },
      ],
    })
    .withResponse();

  const [choix] = data.choices;
  const repli = Number(response.headers.get("x-litellm-attempted-fallbacks") ?? 0) > 0;
  console.log(`Réponse de : ${response.headers.get("x-litellm-model-group")}${repli ? ", par repli" : ""}`);
  if (choix.finish_reason === "length") console.log("Attention : brouillon coupé avant la fin.");

  await writeFile(new URL("brouillon.md", import.meta.url), `${choix.message.content}\n`);
  console.log(`Brouillon à relire, dans brouillon.md :\n\n${choix.message.content}`);
} catch (erreur) {
  if (!(erreur instanceof OpenAI.APIError)) throw erreur;
  console.error(`Aucun brouillon. La passerelle répond : ${erreur.message}`);
  process.exitCode = 1;
}
