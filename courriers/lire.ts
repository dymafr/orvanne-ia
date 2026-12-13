// Lit un courrier d’adhérent, en tire une fiche en JSON et le classe dans une catégorie.
// Une fiche mal formée est redemandée une fois au modèle ; une fiche douteuse est signalée.
import fs from "node:fs/promises";

import { chauffer, modele } from "./client.ts";
import { controler } from "./controle.ts";
import { expliquer } from "./erreurs.ts";
import { lireFiche } from "./lecture.ts";

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

const fichier = process.argv[2] ?? "exemples/anne-laurent-lunettes.txt";
const courrier = await fs.readFile(fichier, "utf8");

try {
  const duree = await chauffer(annulation.signal);
  const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  console.error(`(modèle ${modele} prêt en ${secondes} s)`);
  const afficher = (bout: string) => process.stdout.write(bout); // la fiche s’affiche au fil de l’écriture
  const { fiche } = await lireFiche(courrier, { signal: annulation.signal, afficher });
  // Bien formée, mais qui cite ce que le courrier ne dit pas : on la garde, un gestionnaire la relira.
  const doutes = controler(fiche, courrier);
  if (doutes.length) {
    fiche.confiance = "basse";
    console.error(`(à relire :\n${doutes.join("\n")})`);
  }
  console.error(`(fiche ${fiche.categorie}, confiance ${fiche.confiance})`);
} catch (erreur) {
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
}
