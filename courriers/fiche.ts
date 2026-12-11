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

const Montant = z.strictObject({ objet: z.string(), euros: z.number() });
// AAAA-MM-JJ et une date qui existe.
// Ni Ollama ni LM Studio n’appliquent ce motif (écrit avec \d) : Zod le vérifie.
const DateCitee = z.strictObject({ objet: z.string(), date: z.iso.date() });

// strictObject : un champ en trop est une erreur, au lieu d’être retiré sans bruit.
export const Fiche = z.strictObject({
  nom: z.string(),
  // En texte : en nombre, le modèle recopiait mal « n° 11 720 » (11270).
  // De 1 à 6 chiffres, sans zéro en tête : les numéros d’adhérent vont de 1 à 180 000.
  // [0-9] et non \d : ni Ollama ni LM Studio n’appliquent un motif écrit avec \d.
  numero: z.string().regex(/^[1-9][0-9]{0,5}$/).nullable(), // null : le courrier ne donne pas de numéro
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

/** Levée quand le modèle n’a pas rendu de fiche correcte : après une reprise, ou d’emblée si la réponse est coupée. */
export class FicheInvalide extends Error {
  essais: number;
  constructor(problemes: string, essais: number) {
    super(problemes);
    this.essais = essais;
  }
}
