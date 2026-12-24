// Les échanges terminés et les retours des conseillers, dans la base de l’assistant.
import { base } from "./base.ts";

export const MOTIFS = ["fausse", "source", "incomplete", "hors-sujet", "dossier"] as const;

type Echange = {
  conseiller: string;
  adherent: number;
  question: string;
  reponse: string;
  sources: { numero: number; source: string }[];
  outils: string[];
  modele: string;
  issue: string;
};
type Retour = { conseiller: string; adherent: number; avis: string; motifs: string[]; commentaire: string };

/** Garde un échange terminé. Rend son identifiant. */
export async function garderEchange(e: Echange) {
  const { rows } = await base.query<{ id: string }>(
    `INSERT INTO echanges (conseiller, adherent, question, reponse, sources, outils, modele, issue)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [e.conseiller, e.adherent, e.question, e.reponse, JSON.stringify(e.sources), e.outils, e.modele, e.issue],
  );
  return rows[0].id;
}

/** Garde l’avis d’un conseiller, ou remplace le précédent. Rend false si l’échange n’est pas le sien, sur ce dossier. */
export async function garderRetour(echange: string, r: Retour) {
  const { rowCount } = await base.query(
    `INSERT INTO retours (echange, conseiller, avis, motifs, commentaire)
     SELECT id, conseiller, $4, $5, $6 FROM echanges WHERE id = $1 AND conseiller = $2 AND adherent = $3
     ON CONFLICT (echange, conseiller) DO UPDATE
       SET avis = EXCLUDED.avis, motifs = EXCLUDED.motifs, commentaire = EXCLUDED.commentaire, modifie_le = now()`,
    [echange, r.conseiller, r.adherent, r.avis, r.motifs, r.commentaire],
  );
  return rowCount === 1;
}
