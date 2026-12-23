// Chercher les passages des documents les plus proches d’une question, par le sens.
import pgvector from "pgvector/pg";

import { base } from "./base.ts";
import { pourQuestion, vectoriser } from "./embeddings.ts";

/** Le code d’une formule : celui des dossiers des tableaux et de la colonne formule. */
export type Formule = "essentielle" | "equilibre" | "confort";
/** Un passage trouvé : d’où il vient (document, contexte, page), son texte, sa similarité avec la question. */
export type Resultat = {
  id: string;
  document: string;
  contexte: string;
  page: number | null;
  formule: Formule | null;
  texte: string;
  similarite: number;
};

// Les k passages les plus proches, avec le chemin de leur document. Le tri porte sur la distance, croissante :
// c’est ce qui permet à l’index de servir.
const PROCHES = `
  SELECT p.id, d.chemin AS document, p.contexte, p.page, p.formule, p.texte, 1 - (p.embedding <=> $1) AS similarite
  FROM passages p JOIN documents d ON d.id = p.document_id
  ORDER BY p.embedding <=> $1
  LIMIT $2`;

// Les mêmes, parmi les passages d’une formule et les passages communs.
const PROCHES_DANS_LA_FORMULE = `
  SELECT p.id, d.chemin AS document, p.contexte, p.page, p.formule, p.texte, 1 - (p.embedding <=> $1) AS similarite
  FROM passages p JOIN documents d ON d.id = p.document_id
  WHERE p.formule = $3 OR p.formule IS NULL
  ORDER BY p.embedding <=> $1
  LIMIT $2`;

/** Les k passages les plus proches de la question ; avec une formule, seulement les siens et les communs. */
export async function chercher(question: string, { k = 5, formule }: { k?: number; formule?: Formule } = {}): Promise<Resultat[]> {
  const [vecteur] = await vectoriser([pourQuestion(question)]);
  const parametres = [pgvector.toSql(vecteur), k];
  const { rows } = formule
    ? await base.query<Resultat>(PROCHES_DANS_LA_FORMULE, [...parametres, formule])
    : await base.query<Resultat>(PROCHES, parametres);
  return rows;
}
