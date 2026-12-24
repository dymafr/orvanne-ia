// L’outil courriers_adherent : ce que l’adhérent a demandé par courrier, résumé par le traitement de nuit. Ce résumé
// vient d’une lettre : celui qui l’a écrite a choisi ses mots.
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";

import { courriersDe } from "../si.ts";
import { Numero, SI_EN_PANNE, erreur, texte } from "./commun.ts";

// Trois courriers au plus : chaque résumé coûte des jetons.
const COURRIERS_MAX = 3;

export function enregistrerCourriers(serveur: McpServer) {
  serveur.registerTool(
    "courriers_adherent",
    {
      title: "Courriers de l'adhérent",
      description: "Lit les derniers courriers de l'adhérent reçus par Orvanne : type, date de réception, état du traitement, et sa demande résumée en une phrase. À appeler quand la question porte sur un courrier ou sur ce que l'adhérent a demandé par écrit.",
      inputSchema: z.strictObject({ numero: Numero }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ numero }) => {
      try {
        const courriers = await courriersDe(numero);
        return texte(JSON.stringify({ courriers: courriers.slice(0, COURRIERS_MAX), total: courriers.length }));
      } catch {
        return erreur(SI_EN_PANNE);
      }
    },
  );
}
