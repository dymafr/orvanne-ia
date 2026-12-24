// Les courriers d’un adhérent, lus dans la base du traitement de nuit. Le SI n’en rend que la fiche : jamais le texte.
import pg from "pg";

// Une seconde connexion, vers courriers-base, ouverte à la première lecture. PostgreSQL y refuse toute écriture.
const courriers = new pg.Pool({
  connectionString: process.env.COURRIERS_DATABASE_URL,
  options: "-c default_transaction_read_only=on",
  connectionTimeoutMillis: 3000,
  max: 2,
});
// Sans cela, un arrêt de courriers-base arrêterait aussi le SI.
courriers.on("error", (erreur) => console.error(`courriers-base : ${erreur.message}`));

/** Les vingt derniers courriers rattachés à ce numéro. Une fiche corrigée par un gestionnaire remplace celle du modèle. */
export async function courriersDe(numero: number) {
  const { rows } = await courriers.query(
    `SELECT f.fiche->>'categorie' AS type, to_char(c.recu_le, 'YYYY-MM-DD') AS date, c.etat, f.fiche->>'demande' AS demande
     FROM courriers AS c, LATERAL (SELECT coalesce(c.fiche_corrigee, c.fiche) AS fiche) AS f
     WHERE f.fiche->>'numero' = $1 ORDER BY c.recu_le DESC, c.id DESC LIMIT 20`,
    [String(numero)],
  );
  return rows;
}
