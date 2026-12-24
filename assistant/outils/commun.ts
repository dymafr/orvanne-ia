// La forme commune à tous les outils offerts au modèle, et la fabrique des outils locaux, avec leurs contrôles.
import type OpenAI from "openai";
import { z } from "zod";

import type { Resultat as Passage } from "../recherche.ts";

/** Ce que le code sait, et que le modèle ne choisit pas : le dossier ouvert, les passages déjà envoyés, les signes
 * d’une injection trouvés dans les résultats des outils, et le signal qui arrête une lecture en cours. */
export type Contexte = { dossierOuvert: number; passages: Passage[]; signes: string[]; signal?: AbortSignal };

/** Comment s’est passé un appel : bien, arguments refusés, autre dossier refusé, ou lecture impossible. */
export type Statut = "ok" | "arguments" | "refus" | "panne";

/** Un outil : sa définition, envoyée au modèle, et son exécution, par le code. */
export type Outil = {
  definition: OpenAI.ChatCompletionFunctionTool;
  executer: (argumentsTexte: string, contexte: Contexte) => Promise<{ statut: Statut; texte: string }>;
};

/** Fabrique un outil local : `lire` fait la lecture propre à l’outil, une fois les arguments vérifiés. */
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
      function: { name: outil.nom, description: outil.description, strict: true, parameters: z.toJSONSchema(outil.schema) },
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
      try {
        return { statut: "ok", texte: await outil.lire(valides.data, contexte) };
      } catch {
        return { statut: "panne", texte: outil.panne };
      }
    },
  };
}
