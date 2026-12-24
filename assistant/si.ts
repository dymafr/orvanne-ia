// Le dossier d’un adhérent, demandé au serveur MCP d’Orvanne par le code, et non par le modèle : sa formule filtre les
// passages.
import { appelerOutil } from "./mcp.ts";
import type { Formule } from "./recherche.ts";

/** Le dossier, tel que l’outil dossier_adherent le rend. */
export type Dossier = {
  numero: number;
  prenom: string;
  nom: string;
  formule: string;
  statutContrat: string;
  dateEffet: string;
  adherentDepuis: string;
};

// Le contrat donne le nom de la formule (« Équilibre ») ; les documents gardent son code (equilibre).
const CODES: Record<string, Formule> = { Essentielle: "essentielle", Équilibre: "equilibre", Confort: "confort" };

export function codeFormule(nom: string): Formule {
  const code = CODES[nom];
  if (!code) throw new Error(`Formule inconnue : ${nom}`);
  return code;
}

/** Le dossier de l’adhérent. Absent, ou illisible pour le moment : une erreur, avec la phrase du serveur. */
export async function dossierDe(numero: number): Promise<Dossier> {
  const { erreur, texte } = await appelerOutil("dossier_adherent", { numero });
  if (erreur) throw new Error(texte);
  return JSON.parse(texte) as Dossier;
}

/** La formule du contrat de l’adhérent : son code, son nom, et le nom de l’adhérent. */
export async function formuleDe(numero: number): Promise<{ code: Formule; nom: string; adherent: string }> {
  const { formule, statutContrat, prenom, nom } = await dossierDe(numero);
  // Un contrat résilié ne donne plus droit aux garanties : rien à chercher pour lui.
  if (statutContrat !== "actif") throw new Error(`Contrat ${statutContrat} : aucune garantie à chercher`);
  return { code: codeFormule(formule), nom: formule, adherent: `${prenom} ${nom}` };
}
