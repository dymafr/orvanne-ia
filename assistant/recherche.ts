// Chercher les fiches de garanties les plus proches d’une question, par le sens.
import pgvector from "pgvector/pg";

import { base } from "./base.ts";
import { pourQuestion, vectoriser } from "./embeddings.ts";

/** Le code d’une formule : celui des dossiers des fiches et de la colonne formule. */
export type Formule = "essentielle" | "equilibre" | "confort";
export type Resultat = { id: string; titre: string; formule: Formule | null; similarite: number };

// Les k fiches les plus proches. Le tri porte sur la distance, croissante : c’est ce qui permet à l’index de servir.
const PROCHES = `
  SELECT id, titre, formule, 1 - (embedding <=> $1) AS similarite
  FROM passages
  ORDER BY embedding <=> $1
  LIMIT $2`;

// Les mêmes, parmi les fiches d’une formule et les fiches communes.
const PROCHES_DANS_LA_FORMULE = `
  SELECT id, titre, formule, 1 - (embedding <=> $1) AS similarite
  FROM passages
  WHERE formule = $3 OR formule IS NULL
  ORDER BY embedding <=> $1
  LIMIT $2`;

/** Les k fiches les plus proches de la question ; avec une formule, seulement les siennes et les communes. */
export async function chercher(question: string, { k = 5, formule }: { k?: number; formule?: Formule } = {}): Promise<Resultat[]> {
  const [vecteur] = await vectoriser([pourQuestion(question)]);
  const parametres = [pgvector.toSql(vecteur), k];
  const { rows } = formule
    ? await base.query<Resultat>(PROCHES_DANS_LA_FORMULE, [...parametres, formule])
    : await base.query<Resultat>(PROCHES, parametres);
  return rows;
}
