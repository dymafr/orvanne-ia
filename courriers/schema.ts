// Le schéma JSON de la fiche : les champs, leur type, et ceux qui sont obligatoires.
// Le serveur s’en sert pour n’écrire que du JSON de cette forme.
export const SCHEMA_FICHE = {
  type: "object",
  properties: {
    nom: { type: "string" },
    numero: { type: ["integer", "null"] }, // null : le courrier ne donne pas de numéro
    demande: { type: "string" },
    pieces: { type: "array", items: { type: "string" } },
  },
  required: ["nom", "numero", "demande", "pieces"],
  additionalProperties: false, // aucun autre champ
};
