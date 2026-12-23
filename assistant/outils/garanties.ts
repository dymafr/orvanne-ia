// L’outil chercher_garanties : la recherche de l’assistant dans les documents, demandée par le modèle.
import { z } from "zod";

import { chercher } from "../recherche.ts";
import { PASSAGES, RECHERCHE, source } from "../repondre.ts";
import { dossierDe, formuleDe } from "../si.ts";
import { creerOutil } from "./commun.ts";

export const chercherGaranties = creerOutil({
  nom: "chercher_garanties",
  description: "Cherche dans les garanties de la formule de l'adhérent ce qu'Orvanne rembourse pour un soin. Rend des passages numérotés. À appeler quand la question porte sur ce que prévoit la formule.",
  schema: z.strictObject({
    requete: z.string().min(3).describe("Ce que vous cherchez dans les garanties, en quelques mots (le soin, l'acte)"),
  }),
  panne: "La recherche dans les garanties ne répond pas pour le moment.",
  async lire({ requete }, { dossierOuvert, passages }) {
    const contrat = (await dossierDe(dossierOuvert))?.contrat;
    if (contrat && contrat.statut !== "actif") return `Contrat ${contrat.numero} ${contrat.statut} : aucune garantie à chercher.`;
    // La formule vient du SI, jamais du modèle : elle filtre les passages.
    const { code } = await formuleDe(dossierOuvert);
    const trouves = await chercher(requete, { k: PASSAGES, formule: code, ...RECHERCHE });
    // Les numéros continuent d’un appel à l’autre : [6] ne désigne qu’un passage dans toute la conversation.
    const debut = passages.length;
    passages.push(...trouves);
    return trouves.map((p, i) => `[${debut + i + 1}] ${source(p)}\n${p.texte}`).join("\n\n") || "Aucun passage trouvé.";
  },
});
