// L’outil dossier_adherent : le dossier réduit de l’adhérent. Même nom, même description et même réduction que
// l’outil écrit dans l’assistant : seul l’endroit change, le serveur MCP, à côté du SI.
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";

import { type Dossier, dossierDe } from "../si.ts";
import { Numero, SI_EN_PANNE, aucunAdherent, erreur, texte } from "./commun.ts";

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

export function enregistrerDossier(serveur: McpServer) {
  serveur.registerTool(
    "dossier_adherent",
    {
      title: "Dossier de l'adhérent",
      description: "Lit le dossier de l'adhérent dans le SI d'Orvanne : nom, formule, statut et date d'effet du contrat, date d'adhésion. À appeler quand la question porte sur la formule, le contrat ou l'ancienneté de l'adhérent.",
      inputSchema: z.strictObject({ numero: Numero }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    // Le SDK a déjà validé les arguments avec le schéma : numero est un entier de 1 à 999 999.
    async ({ numero }) => {
      try {
        const dossier = await dossierDe(numero);
        if (!dossier) return erreur(aucunAdherent(numero));
        return texte(JSON.stringify(reduire(dossier)));
      } catch {
        return erreur(SI_EN_PANNE);
      }
    },
  );
}
