// Le travailleur : prend les tâches de la file une à une, et traite chaque courrier.
// Ctrl+C l’arrête proprement : la lecture en cours finit d’abord, les tâches restantes attendent dans la file.
import { base } from "./base.ts";
import { FILE, boss, preparerFiles } from "./file.ts";
import { fermer } from "./ocr.ts";
import { traiterCourrier } from "./traitement.ts";

await boss.start();
await preparerFiles();
// La fonction de traitement reçoit un tableau de tâches : une seule à la fois, par défaut.
await boss.work<{ courrier: string }>(FILE, async ([tache]) => {
  const debut = performance.now();
  const resultat = await traiterCourrier(tache.data.courrier, tache.signal);
  const secondes = ((performance.now() - debut) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  console.log(`courrier ${resultat.courrier} : ${resultat.etat} (${secondes} s)`);
  return resultat; // gardé par pg-boss avec la tâche : l’identifiant et l’état, rien d’autre
});
console.log("Travailleur prêt.");

process.once("SIGINT", async () => {
  console.log("Arrêt demandé : la lecture en cours finit d’abord.");
  await boss.stop();
  await fermer();
  await base.end();
  console.log("Travailleur arrêté.");
});
