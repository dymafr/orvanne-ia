// La connexion à la base PostgreSQL du SI, et sa préparation au premier lancement.
import fs from "node:fs/promises";

import pg from "pg";

// Les dates (type date) restent des chaînes « AAAA-MM-JJ » : pas de fuseau horaire.
pg.types.setTypeParser(pg.types.builtins.DATE, (valeur) => valeur);

export const base = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

const pause = (ms: number) => new Promise((resoudre) => setTimeout(resoudre, ms));

/** Attend que PostgreSQL accepte les connexions : au tout premier lancement, il s’initialise d’abord. */
export async function attendreLaBase(essais = 60): Promise<void> {
  for (let essai = 1; ; essai += 1) {
    try {
      await base.query("SELECT 1");
      return;
    } catch (erreur) {
      if (essai >= essais) throw erreur;
      if (essai === 1) console.log("En attente de la base de données…");
      await pause(1000);
    }
  }
}

/** Crée les tables et les données fictives si la base est vide ; rend le nombre d’adhérents. */
export async function preparerLaBase(): Promise<number> {
  const { rows } = await base.query<{ table: string | null }>("SELECT to_regclass('adherents')::text AS table");
  if (rows[0]?.table === null) {
    console.log("Base vide : création des données fictives…");
    const debut = Date.now();
    const client = await base.connect();
    try {
      await client.query("BEGIN");
      for (const fichier of ["schema.sql", "donnees-fictives.sql"]) {
        await client.query(await fs.readFile(new URL(`../base/${fichier}`, import.meta.url), "utf8"));
      }
      await client.query("COMMIT");
    } catch (erreur) {
      await client.query("ROLLBACK");
      throw erreur;
    } finally {
      client.release();
    }
    console.log(`Données fictives créées en ${Math.round((Date.now() - debut) / 1000)} s.`);
  }
  const { rows: compte } = await base.query<{ n: number }>("SELECT count(*)::int AS n FROM adherents");
  return compte[0]?.n ?? 0;
}
