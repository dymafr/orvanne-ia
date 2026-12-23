// L’ingestion des documents d’Orvanne : chaque document est lu, découpé, vectorisé, puis rangé dans la base avec
// ses métadonnées. Rejouable : un document dont l’empreinte n’a pas changé n’est pas refait ; un document changé
// remplace ses passages ; un document retiré du dossier perd les siens.
//   node --env-file=.env ingerer.ts [--tout]
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import pgvector from "pgvector/pg";

import { base } from "./base.ts";
import { modeleEmbedding } from "./client.ts";
import { decouper } from "./decouper.ts";
import { pourPassage, vectoriser } from "./embeddings.ts";
import { lireDocument } from "./lire.ts";

const { values } = parseArgs({
  options: { tout: { type: "boolean", default: false } }, // tout refaire : autre modèle, autre découpage
});

// Ce que l’assistant lit : les conditions générales, le tableau des garanties de chaque formule, les documents
// pratiques. Les fiches de garanties, à côté, n’en font pas partie.
const DOCUMENTS = new URL("../documents/", import.meta.url);
const MOTIFS = ["conditions-generales/*.pdf", "garanties/*/tableau-des-garanties.md", "pratique/*.md"];
// Sous Windows, glob rend des \ : on garde des / dans la base, comme dans le dépôt.
const chemins = fs.globSync(MOTIFS, { cwd: fileURLToPath(DOCUMENTS) }).map((c) => c.replaceAll("\\", "/")).sort();
// Aucun document : un dossier mal monté, pas une base à vider. Sans cette garde, tout serait retiré.
if (!chemins.length) throw new Error(`Aucun document dans ${fileURLToPath(DOCUMENTS)} : rien n’est ingéré ni retiré`);

const empreinteDe = (chemin: string) => createHash("sha256").update(fs.readFileSync(new URL(chemin, DOCUMENTS))).digest("hex");
const nombre = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

// Des vecteurs d’un autre modèle ne se comparent pas aux nouveaux : changer de modèle oblige à tout refaire.
const { rows: autres } = await base.query<{ modele: string }>("SELECT DISTINCT modele FROM passages WHERE modele <> $1", [modeleEmbedding]);
if (autres.length && !values.tout) throw new Error(`Passages calculés par ${autres.map((r) => r.modele).join(", ")} : relancez avec --tout`);

let ingeres = 0;
for (const chemin of chemins) {
  const empreinte = empreinteDe(chemin);
  const { rows } = await base.query<{ empreinte: string }>("SELECT empreinte FROM documents WHERE chemin = $1", [chemin]);
  if (rows[0]?.empreinte === empreinte && !values.tout) continue; // même empreinte : rien à refaire

  // Lire et découper. Le type et la formule du document viennent de son dossier (lire.ts) ; son édition, de son
  // texte : « Édition 2027 » en couverture des conditions générales, « édition 2027 » en tête d’un tableau.
  const document = await lireDocument(fileURLToPath(new URL(chemin, DOCUMENTS)));
  const passages = decouper(document);
  const { type, formule } = document;
  const edition = document.lignes.map((ligne) => ligne.texte).join(" ").match(/[ÉéEe]dition (\d{4})/)?.[1] ?? null;
  // Les vecteurs d’abord, hors de la transaction : si le modèle tombe, la base n’a pas bougé.
  const vecteurs = await vectoriser(passages.map(pourPassage));

  // Une transaction par document : ses anciens passages partent et les nouveaux arrivent, tout ou rien.
  const client = await base.connect();
  try {
    await client.query("BEGIN");
    const { rows: [{ id }] } = await client.query<{ id: string }>(
      `INSERT INTO documents (chemin, type, formule, edition, empreinte) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (chemin) DO UPDATE SET type = EXCLUDED.type, formule = EXCLUDED.formule,
         edition = EXCLUDED.edition, empreinte = EXCLUDED.empreinte, ingere_le = now()
       RETURNING id`,
      [chemin, type, formule, edition, empreinte],
    );
    await client.query("DELETE FROM passages WHERE document_id = $1", [id]);
    for (const [i, passage] of passages.entries()) {
      await client.query(
        `INSERT INTO passages (id, document_id, ordre, formule, contexte, texte, page, modele, embedding)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [`${chemin}#${passage.ordre}`, id, passage.ordre, formule, passage.contexte, passage.texte, passage.page, modeleEmbedding, pgvector.toSql(vecteurs[i])],
      );
    }
    await client.query("COMMIT");
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
  console.log(`ingéré  ${chemin} : ${nombre(passages.length, "passage")}`);
  ingeres++;
}

// Un document qui n’est plus dans le dossier : sa ligne part, et la cascade emporte ses passages.
const { rows: retires } = await base.query<{ chemin: string }>("DELETE FROM documents WHERE chemin <> ALL($1) RETURNING chemin", [chemins]);
for (const { chemin } of retires) console.log(`retiré  ${chemin}`);

const { rows: [{ total }] } = await base.query<{ total: number }>("SELECT count(*)::int AS total FROM passages");
console.log(`${nombre(chemins.length, "document")} : ${nombre(ingeres, "ingéré")}, ${nombre(chemins.length - ingeres, "inchangé")}, ${nombre(retires.length, "retiré")}.`);
console.log(`${nombre(total, "passage")} en base (${modeleEmbedding}).`);
await base.end();
