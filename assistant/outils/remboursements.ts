// L’outil remboursements_adherent : les derniers remboursements de l’adhérent, filtrés et plafonnés par le code.
import { z } from "zod";

import { remboursementsDe } from "../si.ts";
import { creerOutil, Numero, SI_EN_PANNE } from "./commun.ts";

// Les catégories et les statuts du SI, et eux seuls.
const CATEGORIES = ["soins courants", "dentaire", "optique", "médecines douces", "hospitalisation"] as const;
const STATUTS = ["payé", "en cours"] as const;
// Cinq lignes au plus : chacune prend une soixantaine de jetons dans l’invite, à chaque tour.
const LIGNES_MAX = 5;

// Une date du calendrier, écrite AAAA-MM-JJ : la forme, puis la date elle-même (pas de 31 février).
const Jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((t) => {
  const date = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(t);
}, "date impossible");

export const remboursementsAdherent = creerOutil({
  nom: "remboursements_adherent",
  description: "Lit les remboursements de l'adhérent dans le SI d'Orvanne (ses derniers soins, du plus récent au plus ancien) : date des soins, acte, catégorie, dépense, part de la Sécurité sociale, part d'Orvanne et statut (payé ou en cours). À appeler quand la question porte sur un soin, un remboursement ou un paiement de l'adhérent.",
  schema: z.strictObject({
    numero: Numero,
    categorie: z.enum(CATEGORIES).optional().describe("Seulement les soins de cette catégorie"),
    statut: z.enum(STATUTS).optional().describe("Seulement les remboursements payés, ou en cours"),
    depuis: Jour.optional().describe("Seulement les soins faits ce jour-là ou après (AAAA-MM-JJ)"),
  }),
  panne: SI_EN_PANNE,
  async lire({ numero, categorie, statut, depuis }) {
    const lignes = (await remboursementsDe(numero)).filter((r) =>
      (!categorie || r.categorie === categorie) && (!statut || r.statut === statut) && (!depuis || r.dateSoins >= depuis));
    const gardees = lignes.slice(0, LIGNES_MAX);
    const coupees = lignes.length - gardees.length;
    return JSON.stringify({
      remboursements: gardees,
      total: lignes.length,
      ...(coupees ? { note: `${coupees} plus anciens non affichés` } : {}),
    });
  },
});
