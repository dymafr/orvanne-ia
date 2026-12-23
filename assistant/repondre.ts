// Répondre à une question d’après les passages des documents. Le modèle rédige la réponse et cite des numéros ;
// le code vérifie ces numéros, reconnaît la phrase fixe, et les sources se lisent en base, jamais dans la réponse.
import type OpenAI from "openai";

import { client, modeleReponse } from "./client.ts";
import { CONSIGNE_REPONSE, PHRASE_SANS_REPONSE } from "./consigne.ts";
import { chercher, type Formule, type Mode, type Resultat } from "./recherche.ts";

/** Les réglages de chaque réponse. */
export const REGLAGES = {
  temperature: 0, // aucun hasard
  reasoning_effort: "none", // pas de réflexion avant la réponse
  // Le nom actuel de la limite. Le code d’avant disait max_tokens : les versions d’Ollama d’alors ignoraient
  // max_completion_tokens.
  max_completion_tokens: 400, // trois phrases en prennent bien moins : la limite coupe ce qui s’emballe
} as const;

/** La recherche des passages : hybride (sens et mots), puis les 20 candidats reclassés par le reranker. */
export const RECHERCHE: { mode: Mode; reclasser: boolean } = { mode: "hybride", reclasser: true };

/** Les passages envoyés au modèle : cinq par défaut, dix au plus. */
export const PASSAGES = 5;
// Dix passages, la consigne, la question et la réponse tiennent dans les 4 096 jetons du serveur. Au-delà, Ollama
// couperait l’invite sans rien dire, consigne comprise.
export const PASSAGES_MAX = 10;

/** La formule du contrat : son code filtre la recherche, son nom va dans l’invite. */
export type FormuleDuContrat = { code: Formule; nom: string };
/** La phrase fixe dans la réponse : seule, mêlée à autre chose, ou absente. */
export type Refus = "seule" | "melee" | null;
/** Une réponse et ce que le code y a vérifié. Le passage numéro n est passages[n - 1]. */
export type Reponse = {
  texte: string;
  passages: Resultat[]; // les passages envoyés, dans l’ordre de leurs numéros
  cites: number[]; // les numéros cités qui renvoient à un passage envoyé
  inconnus: number[]; // les numéros cités qui ne renvoient à aucun
  refus: Refus;
  fin: string | null; // finish_reason : length si la limite a coupé la réponse
};
type Options = { formule?: FormuleDuContrat; ecrire?: (bout: string) => void };

/** Une source : le contexte du passage (document, formule, article) et, pour un PDF, sa page. */
export const source = (passage: Resultat) => `${passage.contexte}${passage.page === null ? "" : `, page ${passage.page}`}`;

/** L’invite : la consigne, puis les passages numérotés avec leur source, la formule du contrat et la question. */
export function invite(question: string, passages: Resultat[], formule?: FormuleDuContrat): OpenAI.ChatCompletionMessageParam[] {
  const numerotes = passages.map((p, i) => `[${i + 1}] ${source(p)}\n${p.texte}`).join("\n\n");
  const contrat = formule ? `Formule du contrat de l’adhérent : ${formule.nom}.\n` : "";
  return [
    { role: "system", content: CONSIGNE_REPONSE },
    { role: "user", content: `Passages :\n\n${numerotes}\n\n${contrat}Question : ${question}` },
  ];
}

/** Les numéros cités entre crochets ([2], [1, 3]) : ceux qui renvoient à l’un des n passages, et les autres. */
export function citations(texte: string, n: number): { cites: number[]; inconnus: number[] } {
  const numeros = [...texte.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((m) => m[1].split(",").map(Number));
  const uniques = [...new Set(numeros)].sort((a, b) => a - b);
  return { cites: uniques.filter((c) => c >= 1 && c <= n), inconnus: uniques.filter((c) => c < 1 || c > n) };
}

const normaliser = (texte: string) => texte.replaceAll("'", "’").replace(/[«»"]/g, "").replace(/\s+/g, " ").trim();

/** La phrase fixe : toute la réponse, ou son début suivi d’autre chose (sans son point final, elle peut continuer). */
export function refus(texte: string): Refus {
  const reponse = normaliser(texte);
  const phrase = normaliser(PHRASE_SANS_REPONSE);
  if (reponse === phrase) return "seule";
  return reponse.includes(phrase.slice(0, -1)) ? "melee" : null;
}

/** La réponse du modèle aux passages donnés ; `ecrire` reçoit chaque morceau, au fil de la génération. */
export async function rediger(question: string, passages: Resultat[], { formule, ecrire }: Options = {}) {
  if (passages.length > PASSAGES_MAX) throw new Error(`${passages.length} passages : ${PASSAGES_MAX} au plus`);
  const flux = await client.chat.completions.create({
    model: modeleReponse,
    ...REGLAGES,
    messages: invite(question, passages, formule),
    stream: true,
  });
  let texte = "";
  let fin: string | null = null;
  for await (const morceau of flux) {
    const bout = morceau.choices[0]?.delta?.content ?? "";
    ecrire?.(bout);
    texte += bout;
    fin = morceau.choices[0]?.finish_reason ?? fin;
  }
  return { texte, fin };
}

/** Les options de repondre() : celles de rediger(), le nombre de passages, la recherche (RECHERCHE par défaut). */
type OptionsDeRepondre = Options & { k?: number; recherche?: typeof RECHERCHE };

/** Chercher les passages, rédiger la réponse, puis vérifier ses citations et la phrase fixe. */
export async function repondre(question: string, options: OptionsDeRepondre = {}): Promise<Reponse> {
  const { k = PASSAGES, recherche = RECHERCHE } = options;
  if (!Number.isInteger(k) || k < 1 || k > PASSAGES_MAX) throw new Error(`k : un nombre entier, de 1 à ${PASSAGES_MAX}`);
  const passages = await chercher(question, { k, formule: options.formule?.code, ...recherche });
  const { texte, fin } = await rediger(question, passages, options);
  return { texte, passages, ...citations(texte, passages.length), refus: refus(texte), fin };
}
