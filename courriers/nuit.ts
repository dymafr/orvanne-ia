// Le traitement de nuit, point d’entrée du conteneur. Il tourne sans s’arrêter : le travailleur de la file
// des courriers, plus deux horaires que pg-boss garde dans la base. La nuit les courriers, le jour la carte
// pour l’assistant.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import "./travailleur.ts"; // le travailleur des courriers, et son arrêt propre (SIGTERM, SIGINT)
import { FILE, boss } from "./file.ts";
import { ecrireRapport } from "./rapport.ts";

/** Les horaires se lisent à l’heure de Paris : sans fuseau, pg-boss les lirait en UTC. */
const FUSEAU = "Europe/Paris";
const HORAIRES = {
  nuit: "0 22 * * *", // à 22 h, chaque jour
  "rapport-du-matin": "0 7 * * *", // à 7 h, chaque jour
};

for (const [nom, cron] of Object.entries(HORAIRES)) {
  await boss.createQueue(nom);
  // missed « once » : arrêté à l’heure dite, le programme envoie la tâche manquée en redémarrant, une fois.
  await boss.schedule(nom, cron, null, { tz: FUSEAU, missed: "once" });
  console.log(`Horaire ${nom} : « ${cron} », ${FUSEAU}.`);
}

const commande = promisify(execFile);

/** De 22 h à 7 h, à l’heure de Paris. */
function deNuit(date = new Date()): boolean {
  const heure = Number(new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, hour: "2-digit", hourCycle: "h23" }).format(date));
  return heure >= 22 || heure < 7;
}

// Le soir : inscrire les courriers arrivés, les mettre en file, rouvrir la file.
await boss.work<{ maintenant?: boolean } | null>("nuit", async ([tache]) => {
  try {
    console.log((await commande("node", ["inscrire.ts", "arrivee"])).stdout.trim());
    console.log((await commande("node", ["mettre-en-file.ts"])).stdout.trim());
  } catch {
    throw new Error("NuitInterrompue"); // un code : l’erreur d’origine peut citer un nom de fichier
  }
  // Une nuit rattrapée en plein jour attend le soir, file en pause ; node lancer.ts nuit la lance tout de suite.
  if (deNuit() || tache.data?.maintenant) await boss.resumeQueue(FILE);
  else await boss.pauseQueue(FILE);
  return { fin: "nuit lancée" };
});

// Le matin : la file en pause, puis le rapport. La lecture en cours finit ; les autres attendent le soir.
await boss.work("rapport-du-matin", async () => {
  await boss.pauseQueue(FILE);
  const fichier = await ecrireRapport();
  console.log(`Rapport du matin : ${fichier}`);
  return { fichier };
});
