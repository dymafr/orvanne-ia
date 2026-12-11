// Lit un courrier d’adhérent, en tire une fiche en JSON et le classe dans une catégorie.
// La fiche s’affiche au fil de l’écriture ; Ctrl+C annule la génération en cours.
import fs from "node:fs/promises";
import type OpenAI from "openai";

import { chauffer, client, modele } from "./client.ts";
import { CONSIGNE } from "./consigne.ts";
import { expliquer } from "./erreurs.ts";
import { REGLAGES } from "./reglages.ts";
import { FORMAT_FICHE, Fiche } from "./fiche.ts";

type Message = OpenAI.ChatCompletionMessageParam;

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

async function demander(messages: Message[]): Promise<string> {
  const flux = await client.chat.completions.create(
    {
      model: modele,
      reasoning_effort: "none",
      ...REGLAGES,
      messages,
      response_format: FORMAT_FICHE, // le serveur n’écrit que du JSON qui suit le schéma de la fiche
      stream: true,
    },
    { signal: annulation.signal },
  );
  let texte = "";
  let fin: string | null = null;
  for await (const morceau of flux) {
    const bout = morceau.choices[0]?.delta?.content ?? "";
    process.stdout.write(bout);
    texte += bout;
    fin = morceau.choices[0]?.finish_reason ?? fin;
  }
  process.stdout.write("\n");
  // Annulé en cours de route, le SDK arrête la boucle sans erreur : on la lève ici.
  annulation.signal.throwIfAborted();
  // length : la limite de jetons a coupé la réponse en cours de phrase.
  if (fin === "length") console.warn(`(réponse coupée à ${REGLAGES.max_tokens} jetons)`);
  return texte;
}

const fichier = process.argv[2] ?? "exemples/anne-laurent-lunettes.txt";
const courrier = await fs.readFile(fichier, "utf8");

const messages: Message[] = [
  { role: "system", content: CONSIGNE },
  { role: "user", content: courrier },
];
try {
  const duree = await chauffer(annulation.signal);
  const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  console.error(`(modèle ${modele} prêt en ${secondes} s)`);
  const texte = await demander(messages);
  // JSON.parse lit le texte ; Fiche.parse vérifie chaque champ, et lève une erreur sinon.
  const fiche: Fiche = Fiche.parse(JSON.parse(texte));
  console.error(`(fiche valide : ${fiche.categorie}, confiance ${fiche.confiance})`);
} catch (erreur) {
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
}
