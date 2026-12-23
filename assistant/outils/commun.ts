// Ce que tous les outils de l’assistant ont en commun : leur forme, et les contrôles faits avant chaque lecture.
import type OpenAI from "openai";
import { z } from "zod";

import type { Resultat as Passage } from "../recherche.ts";

/** Ce que le code sait, et que le modèle ne choisit pas : le dossier ouvert, et les passages déjà envoyés. */
export type Contexte = { dossierOuvert: number; passages: Passage[] };

/** Comment s’est passé un appel : bien, arguments refusés, autre dossier refusé, ou lecture impossible. */
export type Statut = "ok" | "arguments" | "refus" | "panne";

/** Un outil : sa définition, envoyée au modèle, et son exécution, par le code. */
export type Outil = {
  definition: OpenAI.ChatCompletionFunctionTool;
  executer: (argumentsTexte: string, contexte: Contexte) => Promise<{ statut: Statut; texte: string }>;
};

/** Le numéro du dossier, décrit de la même façon dans chaque outil du SI. */
export const Numero = z.int().min(1).max(999999).describe("Numéro du dossier de l'adhérent ouvert par le conseiller");

export const SI_EN_PANNE = "Le SI d'Orvanne ne répond pas : le dossier ne peut pas être lu pour le moment.";

/** Fabrique un outil : `lire` fait la lecture propre à l’outil, une fois les arguments et le dossier vérifiés. */
export function creerOutil<S extends z.ZodObject>(outil: {
  nom: string;
  description: string;
  schema: S;
  panne: string;
  lire: (valeurs: z.infer<S>, contexte: Contexte) => Promise<string>;
}): Outil {
  return {
    definition: {
      type: "function",
      function: { name: outil.nom, description: outil.description, parameters: z.toJSONSchema(outil.schema) },
    },
    async executer(argumentsTexte, contexte) {
      let brut: unknown;
      try {
        brut = JSON.parse(argumentsTexte);
      } catch {
        return { statut: "arguments", texte: "Arguments refusés : ce n'est pas du JSON valide. Rappelez l'outil avec des arguments corrects." };
      }
      const valides = outil.schema.safeParse(brut);
      if (!valides.success) {
        const raisons = valides.error.issues.map((i) => `${i.path.join(".") || "arguments"} : ${i.message}`);
        return { statut: "arguments", texte: `Arguments refusés : ${raisons.join(" ; ")}. Rappelez l'outil avec des arguments corrects.` };
      }
      // Le code, pas le modèle, décide quel dossier se lit : seulement celui que le conseiller a ouvert.
      if ("numero" in valides.data && valides.data.numero !== contexte.dossierOuvert) {
        return { statut: "refus", texte: `Refusé : seul le dossier ouvert par le conseiller (n° ${contexte.dossierOuvert}) peut être consulté.` };
      }
      try {
        return { statut: "ok", texte: await outil.lire(valides.data, contexte) };
      } catch {
        return { statut: "panne", texte: outil.panne };
      }
    },
  };
}
