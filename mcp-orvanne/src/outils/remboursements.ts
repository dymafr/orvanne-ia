// L’outil remboursements_adherent : les derniers remboursements de l’adhérent, filtrés et plafonnés. Même nom, même
// description et mêmes filtres que l’outil écrit dans l’assistant.
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";

import { dossierDe, remboursementsDe } from "../si.ts";
import { Numero, SI_EN_PANNE, aucunAdherent, erreur, texte } from "./commun.ts";

// Les catégories et les statuts du SI.
const CATEGORIES = ["soins courants", "dentaire", "optique", "médecines douces", "hospitalisation"] as const;
const STATUTS = ["payé", "en cours"] as const;
// Cinq lignes au plus : chaque ligne coûte des jetons dans l’invite.
const LIGNES_MAX = 5;

// Une date du calendrier, écrite AAAA-MM-JJ : la forme, puis la date elle-même (pas de 31 février).
const Jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((t) => {
  const date = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(t);
}, "date impossible");

export function enregistrerRemboursements(serveur: McpServer) {
  serveur.registerTool(
    "remboursements_adherent",
    {
      title: "Remboursements de l'adhérent",
      description: "Lit les remboursements de l'adhérent dans le SI d'Orvanne (ses derniers soins, du plus récent au plus ancien) : date des soins, acte, catégorie, dépense, part de la Sécurité sociale, part d'Orvanne et statut (payé ou en cours). À appeler quand la question porte sur un soin, un remboursement ou un paiement de l'adhérent.",
      inputSchema: z.strictObject({
        numero: Numero,
        categorie: z.enum(CATEGORIES).optional().describe("Seulement les soins de cette catégorie"),
        statut: z.enum(STATUTS).optional().describe("Seulement les remboursements payés, ou en cours"),
        depuis: Jour.optional().describe("Seulement les soins faits ce jour-là ou après (AAAA-MM-JJ)"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ numero, categorie, statut, depuis }) => {
      try {
        // Le SI rend une liste vide pour un numéro inconnu : le dossier se vérifie d’abord.
        if (!(await dossierDe(numero))) return erreur(aucunAdherent(numero));
        const lignes = (await remboursementsDe(numero)).filter((l) =>
          (!categorie || l.categorie === categorie) && (!statut || l.statut === statut) && (!depuis || l.dateSoins >= depuis));
        const gardees = lignes.slice(0, LIGNES_MAX);
        const coupees = lignes.length - gardees.length;
        return texte(JSON.stringify({ remboursements: gardees, total: lignes.length, ...(coupees ? { note: `${coupees} plus anciens non affichés` } : {}) }));
      } catch {
        return erreur(SI_EN_PANNE);
      }
    },
  );
}
