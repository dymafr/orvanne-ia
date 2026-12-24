// Les lectures du SI : l’application est celle du SI, elle appelle son API directement.
const SI_URL = process.env.SI_URL;
if (!SI_URL) throw new Error("Variable SI_URL absente : le compose.yaml la donne au service");

export type Resume = { numero: number; civilite: string; prenom: string; nom: string; ville: string };
export type Dossier = Resume & {
  dateNaissance: string; codePostal: string; adherentDepuis: string;
  contrat: { numero: string; formule: string; statut: string; dateEffet: string };
};
export type Remboursement = { dateSoins: string; acte: string; categorie: string; depense: number; partSecu: number; partOrvanne: number; statut: string };

/** Un GET sur le SI : le corps, ou null si le SI répond 404. Au-delà de 5 secondes, une erreur. */
async function lire(chemin: string): Promise<unknown> {
  const reponse = await fetch(`${SI_URL}${chemin}`, { signal: AbortSignal.timeout(5000) });
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error(`Le SI a répondu ${reponse.status}`);
  return reponse.json();
}

export const chercher = async (nom: string) => (await lire(`/adherents?nom=${encodeURIComponent(nom)}`)) as Resume[];
export const dossierDe = async (numero: number) => (await lire(`/adherents/${numero}`)) as Dossier | null;
export const remboursementsDe = async (numero: number) => (await lire(`/adherents/${numero}/remboursements`)) as Remboursement[];
