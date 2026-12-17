// La connexion à la base de l’assistant : un Pool de pg, qui sait lire et écrire le type vector.
import pg from "pg";
import pgvector from "pgvector/pg";

const adresse = process.env.DATABASE_URL;
// Sans adresse, pg essaierait une base par défaut sur le poste : on refuse de démarrer.
if (!adresse) throw new Error("Variable DATABASE_URL absente : copiez .env.example en .env");

export const base = new pg.Pool({
  connectionString: adresse,
  // À chaque nouvelle connexion, pgvector lit le type vector de la base et l’enregistre auprès de pg.
  onConnect: async (client) => await pgvector.registerTypes(client),
});
