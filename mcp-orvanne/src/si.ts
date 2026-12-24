// Les lectures du SI d’Orvanne : des GET sur son API, jamais d’écriture.
const SI_URL = process.env.SI_URL;
if (!SI_URL) throw new Error("Variable SI_URL absente : le compose.yaml la donne au service");

/** Le dossier d’un adhérent, tel que le SI le rend. */
export type Dossier = {
  numero: number;
  civilite: string;
  prenom: string;
  nom: string;
  dateNaissance: string;
  codePostal: string;
  ville: string;
  adherentDepuis: string;
  contrat: { numero: string; formule: string; statut: string; dateEffet: string };
};

/** Un remboursement, tel que le SI le rend. */
export type Remboursement = {
  dateSoins: string;
  acte: string;
  categorie: string;
  depense: number;
  partSecu: number;
  partOrvanne: number;
  statut: string;
};

/** Un courrier, tel que le SI le rend : sa fiche, jamais son texte. */
export type Courrier = { type: string; date: string; etat: string; demande: string };

/** Un GET sur le SI : le corps, ou null si le SI répond 404. Un SI qui ne répond pas en 5 secondes lève une erreur. */
async function lire(chemin: string): Promise<unknown> {
  const reponse = await fetch(`${SI_URL}${chemin}`, { signal: AbortSignal.timeout(5000) });
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error(`Le SI a répondu ${reponse.status}`);
  return reponse.json();
}

/** Le dossier de l’adhérent, ou null s’il n’existe pas. */
export async function dossierDe(numero: number) {
  return (await lire(`/adherents/${numero}`)) as Dossier | null;
}

/** Ses remboursements, du plus récent au plus ancien (le SI en rend cinquante au plus). */
export async function remboursementsDe(numero: number) {
  return (await lire(`/adherents/${numero}/remboursements`)) as Remboursement[];
}

/** Ses courriers, du plus récent au plus ancien (vingt au plus). */
export async function courriersDe(numero: number) {
  return (await lire(`/adherents/${numero}/courriers`)) as Courrier[];
}
