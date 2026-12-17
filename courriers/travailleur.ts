// Le travailleur : prend les tâches de la file et traite chaque courrier.
// COURRIERS_TRAVAILLEURS lectures à la fois : une par défaut, une par place du serveur de modèles.
// Ctrl+C l’arrête proprement : les lectures en cours finissent d’abord, les tâches restantes attendent dans la file.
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
  },
  async ([tache]) => {
    const debut = performance.now();
    const resultat = await traiterCourrier(tache.data.courrier, tache.signal);
    const secondes = ((performance.now() - debut) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    console.log(`courrier ${resultat.courrier} : ${resultat.etat} (${secondes} s)`);
    return resultat; // gardé par pg-boss avec la tâche : l’identifiant et l’état, rien d’autre
  },
);
console.log(`Travailleur prêt : ${travailleurs} à la fois.`);

process.once("SIGINT", async () => {
  console.log("Arrêt demandé : les lectures en cours finissent d’abord.");
  await boss.stop();
  await fermer();
  await base.end();
  console.log("Travailleur arrêté.");
});
