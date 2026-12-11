// La fiche d’un courrier, décrite une seule fois avec Zod :
// le schéma JSON envoyé au serveur, le type TypeScript et la validation en découlent.
import * as z from "zod";

export const Fiche = z.object({
  nom: z.string(),
  numero: z.int().nullable(), // null : le courrier ne donne pas de numéro
  demande: z.string(),
  pieces: z.array(z.string()),
});

/** Le type d’une fiche, déduit du schéma : aucun champ à recopier à la main. */
export type Fiche = z.infer<typeof Fiche>;

/** Le format de réponse demandé au serveur : du JSON qui suit le schéma de la fiche. */
export const FORMAT_FICHE = {
  type: "json_schema",
  json_schema: { name: "fiche", strict: true, schema: z.toJSONSchema(Fiche) },
} as const;
