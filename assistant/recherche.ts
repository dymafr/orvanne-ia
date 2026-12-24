// Chercher les passages des documents qui répondent à une question : par le sens, par les mots (plein texte),
// ou les deux fusionnés (recherche hybride) ; puis, au besoin, les reclasser.
import pgvector from "pgvector/pg";

import { base } from "./base.ts";
import { pourQuestion, vectoriser } from "./embeddings.ts";
import { reclasser } from "./reclasser.ts";

/** Le code d’une formule : celui des dossiers des tableaux et de la colonne formule. */
export type Formule = "essentielle" | "equilibre" | "confort";
/** Par le sens (les vecteurs), par les mots (le plein texte), ou les deux fusionnés. */
export type Mode = "sens" | "texte" | "hybride";
export const MODES: Mode[] = ["sens", "texte", "hybride"];
/** Les candidats de chaque branche de la recherche hybride, et ceux que lit le reclassement. */
export const CANDIDATS = 20;

/** Un passage trouvé : d’où il vient (document, contexte, page), son texte, et ce qui le classe. */
export type Resultat = {
  id: string;
  document: string;
  contexte: string;
  page: number | null;
  formule: Formule | null;
  texte: string;
  // La similarité (sens), le score du plein texte (texte), la somme des rangs fusionnés (hybride),
  // ou la note du reranker (reclassement).
  score: number;
};

// Par le sens : les passages les plus proches du vecteur de la question ($1). Avec une formule ($2), seulement
// ses passages et les passages communs. Le tri porte sur la distance, croissante : l’index peut servir.
const SENS = `
  SELECT p.id, d.chemin AS document, p.contexte, p.page, p.formule, p.texte,
    1 - (p.embedding <=> $1) AS score
  FROM passages p JOIN documents d ON d.id = p.document_id
  WHERE $2::text IS NULL OR p.formule = $2 OR p.formule IS NULL
  ORDER BY p.embedding <=> $1
  LIMIT $3`;

// Les mots de la question ($1), réduits à leur racine, reliés par OU : plainto_tsquery les relie par ET (&).
// CAST relit ce texte tel quel ; to_tsquery('french', …) réduirait chaque racine une seconde fois
// ('rembours' deviendrait 'rembour', et ne rejoindrait plus les passages).
const MOTS = `CAST(replace(plainto_tsquery('french', $1)::text, ' & ', ' | ') AS tsquery)`;

// Par les mots : les passages qui ont au moins une racine de la question, classés par ts_rank_cd.
const TEXTE = `
  SELECT p.id, d.chemin AS document, p.contexte, p.page, p.formule, p.texte,
    ts_rank_cd(p.recherche, q) AS score
  FROM passages p JOIN documents d ON d.id = p.document_id CROSS JOIN ${MOTS} AS q
  WHERE p.recherche @@ q AND ($2::text IS NULL OR p.formule = $2 OR p.formule IS NULL)
  ORDER BY score DESC, p.id
  LIMIT $3`;

// Hybride : les deux classements, fusionnés par leurs rangs (RRF). Chaque branche donne ses 20 premiers ;
// un passage reçoit 1 / (60 + son rang) dans chaque branche où il paraît, et la somme le classe.
const HYBRIDE = `
  WITH sens AS (
    SELECT p.id, rank() OVER (ORDER BY p.embedding <=> $2) AS rang
    FROM passages p
    WHERE $3::text IS NULL OR p.formule = $3 OR p.formule IS NULL
    ORDER BY p.embedding <=> $2
    LIMIT ${CANDIDATS}
  ), mots AS (
    SELECT p.id, rank() OVER (ORDER BY ts_rank_cd(p.recherche, q) DESC) AS rang
    FROM passages p CROSS JOIN ${MOTS} AS q
    WHERE p.recherche @@ q AND ($3::text IS NULL OR p.formule = $3 OR p.formule IS NULL)
    ORDER BY ts_rank_cd(p.recherche, q) DESC
    LIMIT ${CANDIDATS}
  )
  SELECT p.id, d.chemin AS document, p.contexte, p.page, p.formule, p.texte,
    coalesce(1 / (60 + sens.rang::float8), 0) + coalesce(1 / (60 + mots.rang::float8), 0) AS score
  FROM sens FULL JOIN mots ON mots.id = sens.id
  JOIN passages p ON p.id = coalesce(sens.id, mots.id)
  JOIN documents d ON d.id = p.document_id
  ORDER BY score DESC, p.id
  LIMIT $4`;

type Options = { k?: number; formule?: Formule; mode?: Mode; reclasser?: boolean; signal?: AbortSignal };

/**
 * Les k passages les plus utiles pour la question ; avec une formule, seulement les siens et les communs.
 * Avec reclasser, la recherche rend 20 candidats, et le reranker en garde k.
 */
export async function chercher(question: string, options: Options = {}): Promise<Resultat[]> {
  const { k = 5, mode = "sens" } = options;
  const formule = options.formule ?? null;
  const n = options.reclasser ? CANDIDATS : k;
  const vecteur = async () => pgvector.toSql((await vectoriser([pourQuestion(question)]))[0]);

  let resultats: Resultat[];
  if (mode === "sens") resultats = (await base.query<Resultat>(SENS, [await vecteur(), formule, n])).rows;
  else if (mode === "texte") resultats = (await base.query<Resultat>(TEXTE, [question, formule, n])).rows;
  else resultats = (await base.query<Resultat>(HYBRIDE, [question, await vecteur(), formule, n])).rows;

  return options.reclasser ? reclasser(question, resultats, k, options.signal) : resultats;
}
