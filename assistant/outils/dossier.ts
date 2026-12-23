// L’outil dossier_adherent : sa définition, envoyée au modèle avec chaque requête, et son exécution, par le code.
// Le modèle ne fait que demander l’appel : c’est ce code qui lit le SI, et lui qui décide quel dossier se lit.
import type OpenAI from "openai";
import { z } from "zod";

import { type Dossier, dossierDe } from "../si.ts";

// Le même schéma décrit le paramètre au modèle (z.toJSONSchema) et valide ce qu’il écrit (safeParse).
// strictObject : une clé en trop est refusée.
const Arguments = z.strictObject({
  numero: z.int().min(1).max(999999).describe("Numéro du dossier de l'adhérent ouvert par le conseiller"),
});

/** La définition de l’outil : son nom, quand l’appeler et ce qu’il rend, ses paramètres en JSON Schema. */
export const definition: OpenAI.ChatCompletionFunctionTool = {
  type: "function",
  function: {
    name: "dossier_adherent",
    description: "Lit le dossier de l'adhérent dans le SI d'Orvanne : nom, formule, statut et date d'effet du contrat, date d'adhésion. À appeler quand la question porte sur la formule, le contrat ou l'ancienneté de l'adhérent.",
    parameters: z.toJSONSchema(Arguments),
  },
};

/** Ce que le code sait, et que le modèle ne choisit pas : le dossier ouvert par le conseiller. */
export type Contexte = { dossierOuvert: number };

/** Le dossier réduit à ce qu’une réponse demande : ni date de naissance, ni adresse. */
const reduire = (d: Dossier) => ({
  numero: d.numero,
  prenom: d.prenom,
  nom: d.nom,
  formule: d.contrat.formule,
  statutContrat: d.contrat.statut,
  dateEffet: d.contrat.dateEffet,
  adherentDepuis: d.adherentDepuis,
});

/** Exécute un appel. Rend toujours un texte pour le modèle : le dossier réduit, ou une phrase qui dit l’erreur. */
export async function executer(argumentsTexte: string, { dossierOuvert }: Contexte): Promise<string> {
  // Les arguments arrivent en texte : ils peuvent ne pas être du JSON, ou ne pas suivre le schéma.
  let brut: unknown;
  try {
    brut = JSON.parse(argumentsTexte);
  } catch {
    return "Arguments refusés : ce n'est pas du JSON valide.";
  }
  const valides = Arguments.safeParse(brut);
  if (!valides.success) {
    return `Arguments refusés : ${valides.error.issues.map((i) => `${i.path.join(".") || "arguments"} : ${i.message}`).join(" ; ")}.`;
  }
  // Le code, pas le modèle, décide quel dossier se lit : seulement celui que le conseiller a ouvert.
  if (valides.data.numero !== dossierOuvert) {
    return `Refusé : seul le dossier ouvert par le conseiller (n° ${dossierOuvert}) peut être consulté.`;
  }
  try {
    const dossier = await dossierDe(dossierOuvert);
    if (!dossier) return `Aucun adhérent n° ${dossierOuvert} dans le SI.`;
    return JSON.stringify(reduire(dossier));
  } catch {
    return "Le SI d'Orvanne ne répond pas : le dossier ne peut pas être lu pour le moment.";
  }
}
