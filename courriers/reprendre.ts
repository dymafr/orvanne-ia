// Relance les courriers de la file des courriers en erreur, une fois la cause réglée (serveur revenu).
// Chaque tâche revient dans la file des courriers, avec un nouvel identifiant et toutes ses tentatives.
import { FILE_ERREURS, boss } from "./file.ts";

await boss.start();
// previewRedrive compte 1 000 tâches au plus par défaut : on lui en laisse compter davantage.
const apercu = await boss.previewRedrive(FILE_ERREURS, { limit: 100_000 });
console.log(`Dans la file des courriers en erreur : ${apercu.total}.`);
// redrive en relance 1 000 au plus par appel : on recommence jusqu’à vider la file.
let relances = 0;
for (let n = await boss.redrive(FILE_ERREURS); n > 0; n = await boss.redrive(FILE_ERREURS)) relances += n;
console.log(`${relances} courrier(s) relancé(s).`);
await boss.stop();
