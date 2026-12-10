// Lit un courrier d’adhérent : une fiche en trois lignes, puis un résumé d’une phrase.
import fs from "node:fs/promises";
import type OpenAI from "openai";

import { client, modele } from "./client.ts";
import { CONSIGNE } from "./consigne.ts";

type Message = OpenAI.ChatCompletionMessageParam;

async function demander(messages: Message[]): Promise<string> {
  const reponse = await client.chat.completions.create({
    model: modele,
    reasoning_effort: "none",
    messages,
  });
  return reponse.choices[0].message.content ?? "";
}

const fichier = process.argv[2] ?? "exemples/anne-laurent-lunettes.txt";
const courrier = await fs.readFile(fichier, "utf8");

// La consigne en message système, le courrier en message de l’utilisateur.
const messages: Message[] = [
  { role: "system", content: CONSIGNE },
  { role: "user", content: courrier },
];
const fiche = await demander(messages);
console.log(fiche);

// Le serveur ne garde rien : pour poursuivre, on renvoie tout l’échange.
messages.push({ role: "assistant", content: fiche });
messages.push({ role: "user", content: "Résume ta réponse en une phrase, pour le gestionnaire." });
console.log(`\nRésumé : ${await demander(messages)}`);
