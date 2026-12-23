// L’outil dossier_adherent : la formule, le contrat et l’ancienneté de l’adhérent du dossier ouvert.
import { z } from "zod";

import { dossierDe } from "../si.ts";
import { creerOutil, Numero, SI_EN_PANNE } from "./commun.ts";

export const dossierAdherent = creerOutil({
  nom: "dossier_adherent",
  description: "Lit le dossier de l'adhérent dans le SI d'Orvanne : nom, formule, statut et date d'effet du contrat, date d'adhésion. À appeler quand la question porte sur la formule, le contrat ou l'ancienneté de l'adhérent.",
  schema: z.strictObject({ numero: Numero }),
  panne: SI_EN_PANNE,
  async lire({ numero }) {
    const d = await dossierDe(numero);
    if (!d) return `Aucun adhérent n° ${numero} dans le SI.`;
    // Le dossier réduit à ce qu’une réponse demande : ni date de naissance, ni adresse.
    return JSON.stringify({
      numero: d.numero,
      prenom: d.prenom,
      nom: d.nom,
      formule: d.contrat.formule,
      statutContrat: d.contrat.statut,
      dateEffet: d.contrat.dateEffet,
      adherentDepuis: d.adherentDepuis,
    });
  },
});
