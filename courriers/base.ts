// La connexion à la base des courriers : un Pool de pg, qui prête une connexion libre à chaque requête.
import pg from "pg";

const adresse = process.env.DATABASE_URL;
// Sans adresse, pg essaierait une base par défaut sur le poste : on refuse de démarrer.
if (!adresse) throw new Error("Variable DATABASE_URL absente : copiez .env.example en .env");

export const base = new pg.Pool({ connectionString: adresse });
