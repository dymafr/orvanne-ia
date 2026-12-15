// Le justificatif de soins (un devis ou une facture), décrit une seule fois avec Zod, comme la fiche d’un courrier :
// le schéma JSON envoyé au serveur, le type TypeScript et la validation en découlent.
import * as z from "zod";

// Un montant en texte, tel qu’imprimé, sans espace entre les milliers : « 420,00 », « 1250,00 ».
// En texte et non en nombre : c’est la chaîne qu’on cherche dans le document, et on la convertit soi-même en centimes.
// [0-9] et non \d : ni Ollama ni LM Studio n’appliquent un motif écrit avec \d. Pas de zéro en tête : « 05,00 » est refusé.
const Montant = z.string().regex(/^(0|[1-9][0-9]*),[0-9]{2}$/);

// strictObject : un champ en trop est une erreur, comme pour la fiche.
export const Justificatif = z.strictObject({
  type: z.enum(["devis", "facture"]),
  numero: z.string().nullable(), // le numéro du document : null s’il n’en a pas
  date: z.iso.date(), // la date du document, AAAA-MM-JJ, vérifiée par Zod
  professionnel: z.string(),
  adherent: z.strictObject({
    nom: z.string(),
    numero: z.string().regex(/^[1-9][0-9]{0,5}$/).nullable(), // comme le numéro de la fiche
  }),
  lignes: z.array(z.strictObject({ designation: z.string(), montant: Montant })),
  total: Montant,
  partAssuranceMaladie: Montant.nullable(), // null : le document ne l’imprime pas
  resteACharge: Montant.nullable(),
});

/** Le type d’un justificatif, déduit du schéma. */
export type Justificatif = z.infer<typeof Justificatif>;

/** Le format de réponse demandé au serveur : du JSON qui suit le schéma du justificatif. */
export const FORMAT_JUSTIFICATIF = {
  type: "json_schema",
  json_schema: { name: "justificatif", strict: true, schema: z.toJSONSchema(Justificatif) },
} as const;

/** Un scan de plusieurs pages : la voie image lit une page par requête. */
export class ScanTropLong extends Error {}
