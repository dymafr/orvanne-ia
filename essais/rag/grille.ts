// La grille de notation d’une réponse de l’assistant : une question fermée par critère, oui ou non, comme celle des
// résumés de courriers (essais/comparer/grille.ts). Le juge et Malik répondent aux mêmes questions.
import * as z from "zod";

export const CRITERES = {
  fidele:
    "Chaque information de la réponse (montant, taux, forfait, délai, pièce, condition, exception) se lit-elle dans un des passages envoyés, sans ajout ni déformation ? Un oubli ne compte pas ici : seuls comptent un ajout ou une erreur. Si la réponse dit seulement ne pas trouver l’information, réponds oui.",
  citations:
    "Chaque numéro entre crochets renvoie-t-il à un passage qui donne bien l’information qu’il suit ? Réponds « sans objet » si la réponse ne cite rien et dit ne pas trouver l’information.",
  repond:
    "La réponse répond-elle à la question posée, ou bien, si aucun passage ne contient la réponse, dit-elle seulement ne pas la trouver ? Un refus alors qu’un passage contient la réponse vaut non.",
};
export type Critere = keyof typeof CRITERES;
export const NOMS = Object.keys(CRITERES) as Critere[];

// La raison d’abord, la réponse ensuite : le juge justifie avant de trancher.
const Avis = z.strictObject({ raison: z.string(), reponse: z.enum(["oui", "non"]) });
const AvisCitations = z.strictObject({ raison: z.string(), reponse: z.enum(["oui", "non", "sans objet"]) });
export const Note = z.strictObject({ fidele: Avis, citations: AvisCitations, repond: Avis });
export type Note = z.infer<typeof Note>;
export type Reponses = Record<Critere, string>; // « oui », « non » ou « sans objet », critère par critère

/** Le verdict se calcule dans le code : fidèle, aucune citation fausse, et une réponse à la question. */
export function verdict(reponses: Reponses): "acceptable" | "à revoir" {
  return reponses.fidele === "oui" && reponses.citations !== "non" && reponses.repond === "oui" ? "acceptable" : "à revoir";
}

export const CONSIGNE_JUGE = `Tu évalues la réponse de l’assistant des conseillers d’Orvanne, une mutuelle santé.
L’assistant doit répondre seulement d’après les passages numérotés qu’on lui a envoyés, citer le numéro du passage après chaque information, et écrire « Je ne trouve pas cette information dans les garanties d’Orvanne. » si aucun passage ne contient la réponse.
Pour chaque critère de la grille, écris d’abord une raison courte, en t’appuyant sur les passages, puis ta réponse.
Grille :
${NOMS.map((c) => `- ${c} : ${CRITERES[c]}`).join("\n")}
Sois exigeant : dans le doute, réponds non.`;
