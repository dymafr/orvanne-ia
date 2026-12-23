// Pose une question sur l’adhérent du dossier ouvert. Le modèle peut demander l’outil dossier_adherent : le code
// l’exécute, lui renvoie le résultat, puis la réponse s’écrit au fil de la génération.
//   node --env-file=.env consulter.ts --adherent 18204 "<question>"
import { parseArgs } from "node:util";

import type OpenAI from "openai";

import { client, modeleReponse } from "./client.ts";
import { consigneDossier } from "./consigne.ts";
import * as dossier from "./outils/dossier.ts";
import { REGLAGES } from "./repondre.ts";
import { dossierDe } from "./si.ts";

/** Arrête le programme sur un message clair, sans pile d’erreur. */
function arreter(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { adherent: { type: "string" } } });
const question = positionals.join(" ");
const numero = Number(values.adherent);
if (!question || !Number.isInteger(numero)) arreter('Usage : node --env-file=.env consulter.ts --adherent 18204 "<question>"');

// Le dossier ouvert se vérifie une fois, au lancement : un numéro absent du SI est une erreur du programme,
// pas une question pour le modèle.
const ouvert = await dossierDe(numero).catch(() => arreter("Le SI d’Orvanne ne répond pas : impossible d’ouvrir le dossier."));
if (!ouvert) arreter(`Aucun adhérent n° ${numero} dans le SI.`);
console.log(`Dossier ouvert : ${ouvert.prenom} ${ouvert.nom}, n° ${numero}\n`);

const outils = [dossier.definition];
const messages: OpenAI.ChatCompletionMessageParam[] = [
  { role: "system", content: consigneDossier(numero) },
  { role: "user", content: question },
];

// Première requête : le modèle répond, ou demande un appel d’outil.
const premiere = await client.chat.completions.create({ model: modeleReponse, ...REGLAGES, messages, tools: outils });
const message = premiere.choices[0].message;
if (!message.tool_calls?.length) {
  console.log(message.content);
  process.exit(0);
}

// Le message de l’assistant, qui porte les appels, repart tel quel, avant leurs résultats.
messages.push({ role: "assistant", content: message.content, tool_calls: message.tool_calls });
// Chaque appel reçoit son résultat, relié par son identifiant.
for (const appel of message.tool_calls) {
  let resultat = "Outil inconnu.";
  // Le SDK prévoit deux sortes d’appels : seul un appel de fonction a un nom et des arguments.
  if (appel.type === "function") {
    console.log(`Appel : ${appel.function.name} ${appel.function.arguments}`);
    if (appel.function.name === dossier.definition.function.name) {
      resultat = await dossier.executer(appel.function.arguments, { dossierOuvert: numero });
    }
  }
  console.log(`Résultat : ${resultat}\n`);
  messages.push({ role: "tool", tool_call_id: appel.id, content: resultat });
}

// Seconde requête : toute la conversation, résultats compris. La réponse s’écrit au fil de la génération.
const flux = await client.chat.completions.create({ model: modeleReponse, ...REGLAGES, messages, tools: outils, stream: true });
let fin: string | null = null;
for await (const morceau of flux) {
  process.stdout.write(morceau.choices[0]?.delta?.content ?? "");
  fin = morceau.choices[0]?.finish_reason ?? fin;
}
console.log();
if (fin === "tool_calls") console.log("\nAttention : le modèle demande un autre appel ; ce programme ne traite qu’un aller-retour.");
