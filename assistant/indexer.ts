// Calcule le vecteur de chaque fiche de garanties et l’enregistre dans la base de l’assistant.
// Rejouable : une fiche déjà enregistrée est mise à jour, jamais copiée deux fois.
//   node --env-file=.env indexer.ts
import pgvector from "pgvector/pg";

import { base } from "./base.ts";
import { modeleEmbedding } from "./client.ts";
import { pourFiche, vectoriser } from "./embeddings.ts";
import { lireFiches } from "./fiches.ts";

const fiches = lireFiches();
const vecteurs = await vectoriser(fiches.map(pourFiche));

// Une requête après l’autre, chacune attendue : une ligne par fiche, ou sa mise à jour.
for (const [i, fiche] of fiches.entries()) {
  await base.query(
    `INSERT INTO passages (id, formule, titre, texte, modele, embedding)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO UPDATE SET formule = EXCLUDED.formule, titre = EXCLUDED.titre,
       texte = EXCLUDED.texte, modele = EXCLUDED.modele, embedding = EXCLUDED.embedding`,
    [fiche.id, fiche.formule, fiche.titre, fiche.texte, modeleEmbedding, pgvector.toSql(vecteurs[i])],
  );
}

console.log(`${fiches.length} fiches enregistrées dans passages (${modeleEmbedding}).`);
await base.end();
