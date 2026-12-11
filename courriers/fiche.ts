// La fiche d’un courrier, décrite une seule fois avec Zod :
// le schéma JSON envoyé au serveur, le type TypeScript et la validation en découlent.
import * as z from "zod";

/** Les catégories d’un courrier, et ce que chacune couvre. La consigne cite cette liste. */
export const CATEGORIES = {
  remboursement: "des frais de soins déjà payés",
  devis: "un devis, avant des soins",
  réclamation: "une contestation d’un remboursement",
  adresse: "un changement d’adresse",
  bénéficiaire: "l’ajout d’une personne au contrat",
  résiliation: "la fin du contrat",
  autre: "aucune des catégories ci-dessus",
};
type Categorie = keyof typeof CATEGORIES;

const Montant = z.object({ objet: z.string(), euros: z.number() });
// AAAA-MM-JJ et une date qui existe.
// Ni Ollama ni LM Studio n’appliquent ce motif (écrit avec \d) : Zod le vérifie.
const DateCitee = z.object({ objet: z.string(), date: z.iso.date() });

export const Fiche = z.object({
  nom: z.string(),
  numero: z.int().nullable(), // null : le courrier ne donne pas de numéro
  demande: z.string(),
  categorie: z.enum(Object.keys(CATEGORIES) as [Categorie, ...Categorie[]]),
  montants: z.array(Montant),
  dates: z.array(DateCitee),
  pieces: z.array(z.string()),
  confiance: z.enum(["haute", "moyenne", "basse"]),
});

/** Le type d’une fiche, déduit du schéma : aucun champ à recopier à la main. */
export type Fiche = z.infer<typeof Fiche>;

/** Le format de réponse demandé au serveur : du JSON qui suit le schéma de la fiche. */
export const FORMAT_FICHE = {
  type: "json_schema",
  json_schema: { name: "fiche", strict: true, schema: z.toJSONSchema(Fiche) },
} as const;
