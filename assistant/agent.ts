// La boucle de l’assistant : à chaque tour, le modèle répond ou demande des outils ; le code exécute, borne et contrôle.
import type OpenAI from "openai";

import { client, modeleReponse, reflexion } from "./client.ts";
import type { Contexte, Outil } from "./outils/index.ts";
import { REGLAGES } from "./repondre.ts";

/** Les limites de la boucle : c’est le code qui les tient, pas le modèle. */
export const TOURS_MAX = 5; // un tour : une requête au modèle
// La réflexion compte dans la limite de la réponse : sans place pour elle, la réponse n’arriverait jamais.
const REPONSE_MAX = reflexion === "none" ? 400 : 1000;
export const BUDGET_JETONS = 4096 - REPONSE_MAX - 296; // les jetons du serveur, moins la réponse et une marge
export const REFUS_MAX = 2; // arguments refusés : une seconde chance, puis l’arrêt
export const DELAI_MS = 120_000; // pour toute la question

/** Pourquoi la boucle s’est arrêtée : le modèle a répondu, ou le code l’a arrêtée. */
export type Arret = "reponse" | "coupee" | "tours" | "budget" | "delai" | "arguments";
/** La phrase du conseiller pour chaque arrêt du code : fixe, écrite d’avance. */
export const PHRASES: Record<Exclude<Arret, "reponse">, string> = {
  coupee: "Réponse incomplète. Reposez la question, ou consultez le dossier de l’adhérent.",
  tours: "Je n’ai pas pu répondre en assez peu d’étapes. Consultez le dossier de l’adhérent.",
  budget: "Il y a trop d’informations à lire pour cette question. Précisez-la, ou consultez le dossier de l’adhérent.",
  arguments: "Je n’ai pas réussi à lire les informations demandées. Consultez le dossier de l’adhérent.",
  delai: "La réponse prend trop de temps. Réessayez, ou consultez le dossier de l’adhérent.",
};

/** Un appel d’outil et son issue ; un tour : ses jetons, la longueur de sa réflexion (en caractères), sa durée, ses appels. */
export type AppelFait = { tour: number; nom: string; arguments: string; statut: string; ms: number };
export type Tour = { tour: number; invite: number; reponse: number; reflexion: number; ms: number; appels: AppelFait[] };

type Options = {
  outils: Outil[];
  toursMax?: number;
  budget?: number;
  client?: AbortSignal; // déclenché quand celui qui a posé la question s’en va
  ecrire?: (bout: string) => void | Promise<void>; // chaque morceau du texte, au fil de la génération
  suivre?: (appel: AppelFait, tour: Tour) => void | Promise<void>; // chaque appel, une fois exécuté
};

// Avant d’envoyer, une estimation prudente : un jeton pour trois caractères.
const estimer = (contenu: unknown) => Math.ceil(JSON.stringify(contenu).length / 3);

/** Un tour : la requête au modèle, en flux. Rend son texte, ses appels, la raison de fin et les jetons comptés. */
async function demander(messages: OpenAI.ChatCompletionMessageParam[], outils: Outil[], ecrire: Options["ecrire"], signal: AbortSignal) {
  const flux = await client.chat.completions.create({
    model: modeleReponse,
    ...REGLAGES,
    reasoning_effort: reflexion,
    max_completion_tokens: REPONSE_MAX,
    messages,
    tools: outils.map((o) => o.definition),
    stream: true,
    stream_options: { include_usage: true }, // un dernier morceau donne les jetons
  }, { signal });
  let texte = "";
  let longueur = 0; // de la réflexion : son texte ne va ni à l’écran, ni dans la conversation, ni dans le journal
  let fin: string | null = null;
  let usage: OpenAI.CompletionUsage | null | undefined;
  const appels: OpenAI.ChatCompletionMessageFunctionToolCall[] = [];
  for await (const morceau of flux) {
    usage = morceau.usage ?? usage;
    const choix = morceau.choices[0];
    if (!choix) continue; // le morceau des jetons n’a pas de choix
    if (choix.delta.content) await ecrire?.(choix.delta.content);
    texte += choix.delta.content ?? "";
    // Ollama rend la réflexion dans un champ à part, que les types du SDK ne connaissent pas.
    longueur += (choix.delta as { reasoning?: string }).reasoning?.length ?? 0;
    // Un appel peut arriver en plusieurs morceaux : son index dit lequel compléter.
    for (const bout of choix.delta.tool_calls ?? []) {
      const appel = (appels[bout.index] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
      appel.id ||= bout.id ?? "";
      appel.function.name += bout.function?.name ?? "";
      appel.function.arguments += bout.function?.arguments ?? "";
    }
    fin = choix.finish_reason ?? fin;
  }
  signal.throwIfAborted(); // un flux annulé s’arrête sans lever d’erreur
  return { texte, longueur, appels, fin, invite: usage?.prompt_tokens ?? 0, reponse: usage?.completion_tokens ?? 0 };
}

/** Répond à une question avec des outils. Rend le texte final (ou la phrase de l’arrêt), la raison et les tours. */
export async function repondreAvecOutils(depart: OpenAI.ChatCompletionMessageParam[], contexte: Contexte, options: Options) {
  const { outils, toursMax = TOURS_MAX, budget = BUDGET_JETONS, client: parti, ecrire, suivre } = options;
  const messages = [...depart];
  const tours: Tour[] = [];
  const dejaFaits = new Set<string>();
  let refuses = 0;
  // Deux raisons d’arrêter ce qui attend : trop de temps, ou plus personne pour lire.
  const signal = AbortSignal.any([AbortSignal.timeout(DELAI_MS), ...(parti ? [parti] : [])]);
  const arreter = (arret: Exclude<Arret, "reponse">) => ({ texte: PHRASES[arret], arret, tours });

  let prevus = estimer(messages) + estimer(outils.map((o) => o.definition));
  for (let n = 1; n <= toursMax; n++) {
    // Trop long, Ollama couperait l’invite sans rien dire : on compte avant d’envoyer.
    if (prevus > budget) return arreter("budget");
    const depuis = performance.now();
    let resultat;
    try {
      resultat = await demander(messages, outils, ecrire, signal);
    } catch (erreur) {
      if (parti?.aborted) throw erreur; // aucune phrase à écrire
      if (signal.aborted) return arreter("delai");
      throw erreur;
    }
    const { texte, longueur, appels, fin, invite, reponse } = resultat;
    const tour: Tour = { tour: n, invite, reponse, reflexion: longueur, ms: Math.round(performance.now() - depuis), appels: [] };
    tours.push(tour);

    // Aucun appel : le modèle a répondu, la boucle est finie. Toute autre fin que « stop » est une réponse incomplète.
    if (!appels.length) return { texte, arret: (fin === "stop" ? "reponse" : "coupee") as Arret, tours };

    // Sinon, le message de l’assistant repart tel quel, suivi d’un résultat par appel, dans l’ordre.
    messages.push({ role: "assistant", content: texte, tool_calls: appels });
    prevus = invite + reponse;
    for (const { id, function: { name, arguments: args } } of appels) {
      const debut = performance.now();
      const outil = outils.find((o) => o.definition.function.name === name);
      const cle = `${name} ${args}`;
      let issue: { statut: string; texte: string };
      if (!outil) issue = { statut: "inconnu", texte: `Outil inconnu : ${name}. Outils disponibles : ${outils.map((o) => o.definition.function.name).join(", ")}.` };
      else if (dejaFaits.has(cle)) issue = { statut: "répété", texte: "Cet appel a déjà été fait : reprenez son résultat plus haut." };
      else issue = await outil.executer(args, { ...contexte, signal });
      dejaFaits.add(cle);
      messages.push({ role: "tool", tool_call_id: id, content: issue.texte });
      prevus += estimer(issue.texte);
      tour.appels.push({ tour: n, nom: name, arguments: args, statut: issue.statut, ms: Math.round(performance.now() - debut) });
      await suivre?.(tour.appels.at(-1)!, tour);
    }
    // Un tour aux arguments refusés : le modèle en reçoit la raison. Un second, et le code s’arrête.
    if (tour.appels.some((a) => a.statut === "arguments")) refuses++;
    if (refuses >= REFUS_MAX) return arreter("arguments");
  }
  return arreter("tours");
}
