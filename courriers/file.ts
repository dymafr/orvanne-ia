// La file de traitement, rangée dans PostgreSQL : pg-boss crée son schéma au premier démarrage.
import { PgBoss } from "pg-boss";

/** La file des courriers à traiter, et celle des courriers en erreur. */
export const FILE = "courriers";
export const FILE_ERREURS = "courriers-en-erreur";

export const boss = new PgBoss(process.env.DATABASE_URL!);
// pg-boss signale ses erreurs internes par cet évènement : sans écouteur, le programme s’arrêterait.
boss.on("error", (erreur) => console.error("pg-boss :", erreur.message));

/** Les réglages de la file des courriers : reprendre après une panne. */
export const REGLAGES = {
  heartbeatSeconds: 30, // 30 s sans signe de vie (envoyé toutes les 15 s) : la tâche est relancée sans attendre l’expiration
  expireInSeconds: 300, // une tâche active plus de 5 minutes est abandonnée, puis relancée
  retryLimit: 3, // trois nouvelles tentatives après le premier échec…
  retryDelay: 30, // … la première après 30 à 60 secondes…
  retryBackoff: true, // … puis un délai qui double à chaque fois, avec un peu de hasard…
  retryDelayMax: 600, // … sans dépasser 10 minutes
  deadLetter: FILE_ERREURS, // après la dernière tentative : une copie de la tâche dans la file des courriers en erreur
};

/** Crée les deux files si elles n’existent pas, et applique les réglages. */
export async function preparerFiles(): Promise<void> {
  await boss.createQueue(FILE_ERREURS); // elle doit exister avant qu’une autre file la nomme
  await boss.createQueue(FILE, REGLAGES);
  await boss.updateQueue(FILE, REGLAGES); // createQueue ne change rien à une file qui existe déjà
}
