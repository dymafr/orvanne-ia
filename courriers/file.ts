// La file de traitement, rangée dans PostgreSQL : pg-boss crée son schéma au premier démarrage.
import { PgBoss } from "pg-boss";

/** La file des courriers à traiter. */
export const FILE = "courriers";

export const boss = new PgBoss(process.env.DATABASE_URL!);
// pg-boss signale ses erreurs internes par cet évènement : sans écouteur, le programme s’arrêterait.
boss.on("error", (erreur) => console.error("pg-boss :", erreur.message));

/** Crée la file si elle n’existe pas encore (réglages par défaut). */
export async function preparerFiles(): Promise<void> {
  await boss.createQueue(FILE);
}
