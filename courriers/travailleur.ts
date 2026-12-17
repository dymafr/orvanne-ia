// Le travailleur : prend les tâches de la file et traite chaque courrier.
// COURRIERS_TRAVAILLEURS lectures à la fois : une par défaut, une par place du serveur de modèles.
// Ctrl+C, ou l’arrêt du service (SIGTERM) : les lectures en cours finissent d’abord, les tâches restantes attendent.
import { base } from "./base.ts";
import { FILE, boss, preparerFiles } from "./file.ts";
import { fermer } from "./ocr.ts";
import { traiterCourrier } from "./traitement.ts";

const travailleurs = Number(process.env.COURRIERS_TRAVAILLEURS ?? 1);

await boss.start();
await preparerFiles();
// La fonction de traitement reçoit un tableau de tâches : une seule à la fois, par travailleur.
await boss.work<{ courrier: string }>(
  FILE,
  {
    localConcurrency: travailleurs, // autant de tâches à la fois dans ce programme
    burstWhenBatchFull: true, // une tâche finie, le travailleur prend aussitôt la suivante
    includeMetadata: true, // avec la tâche : le numéro de la tentative et leur nombre
  },
  async ([tache]) => {
    const debut = performance.now();
    const tentative = `tentative ${tache.retryCount + 1} sur ${tache.retryLimit + 1}`;
    try {
      const resultat = await traiterCourrier(tache.data.courrier, tache.signal);
      const secondes = ((performance.now() - debut) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
      console.log(`courrier ${resultat.courrier} : ${resultat.etat} (${secondes} s)${tache.retryCount > 0 ? `, ${tentative}` : ""}`);
      return resultat; // gardé par pg-boss avec la tâche : l’identifiant et l’état, rien d’autre
    } catch (erreur) {
      console.log(`courrier ${tache.data.courrier} : ${(erreur as Error).message}, ${tentative}`);
      throw erreur; // la tâche échoue : la file réessaiera, ou la rangera dans les courriers en erreur
    }
  },
);
console.log(`Travailleur prêt : ${travailleurs} à la fois.`);

let arret = false;
async function arreter() {
  if (arret) return;
  arret = true;
  console.log("Arrêt demandé : les lectures en cours finissent d’abord.");
  // Une lecture dure au plus deux demandes de trois requêtes de 30 s, soit 3 minutes, plus l’OCR.
  await boss.stop({ timeout: 200_000 });
  await fermer();
  await base.end();
  console.log("Travailleur arrêté.");
}
process.on("SIGINT", arreter); // Ctrl+C dans le terminal
process.on("SIGTERM", arreter); // docker compose stop, arrêt du serveur
