// La grille de notation d’un résumé pour le gestionnaire : une question par critère, oui ou non.
import * as z from "zod";

export const CRITERES = {
  fidele:
    "Tout ce que dit le résumé se lit-il dans le courrier, sans ajout ni déformation (montant, date, pièce, nom, soin, qui écrit) ? Un oubli ne compte pas ici : seuls comptent un ajout ou une erreur.",
  demande: "Dit-il ce que l’adhérent demande (remboursement, devis, réclamation, adresse, bénéficiaire, résiliation, autre) ?",
  chiffres:
    "Reprend-il sans erreur les montants et les dates qui comptent pour la demande ? Réponds « sans objet » si le courrier n’en donne aucun.",
  pieces: "Dit-il quelles pièces sont jointes, ou qu’il n’y en a pas ?",
  utile: "Un gestionnaire sait-il quoi faire sans relire le courrier ?",
  forme: "Tient-il en une ou deux phrases, en texte simple (sans titre ni mise en forme), en français correct, sans avis ni conseil ?",
};
export type Critere = keyof typeof CRITERES;
export const NOMS = Object.keys(CRITERES) as Critere[];

// La raison d’abord, la réponse ensuite : le juge justifie avant de trancher.
const Avis = z.strictObject({ raison: z.string(), reponse: z.enum(["oui", "non"]) });
const AvisChiffres = z.strictObject({ raison: z.string(), reponse: z.enum(["oui", "non", "sans objet"]) });
export const Note = z.strictObject({
  fidele: Avis,
  demande: Avis,
  chiffres: AvisChiffres,
  pieces: Avis,
  utile: Avis,
  forme: Avis,
});
export type Note = z.infer<typeof Note>;
export type Reponses = Record<Critere, string>; // « oui », « non » ou « sans objet », critère par critère

/** Le verdict se calcule dans le code : fidèle, et au moins 4 points sur les 5 autres critères. */
export function verdict(reponses: Reponses): "acceptable" | "à revoir" {
  const points = NOMS.filter((c) => c !== "fidele" && reponses[c] !== "non").length;
  return reponses.fidele === "oui" && points >= 4 ? "acceptable" : "à revoir";
}

export const CONSIGNE_JUGE = `Tu évalues le résumé d’un courrier d’adhérent d’Orvanne, une mutuelle santé.
Le résumé est écrit pour le gestionnaire qui traitera le courrier.
Pour chaque critère de la grille, écris d’abord une raison courte, en t’appuyant sur le courrier, puis ta réponse.
Grille :
${NOMS.map((c) => `- ${c} : ${CRITERES[c]}`).join("\n")}
Sois exigeant : dans le doute, réponds non.`;
