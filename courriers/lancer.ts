// Lance tout de suite une tâche planifiée, sans attendre son heure : node lancer.ts nuit, ou rapport-du-matin.
import { boss } from "./file.ts";

const nom = process.argv[2];
if (nom !== "nuit" && nom !== "rapport-du-matin") {
  console.error("Usage : node lancer.ts nuit | rapport-du-matin");
  process.exit(1);
}
await boss.start();
await boss.send(nom, { maintenant: true });
console.log(`Tâche ${nom} envoyée.`);
await boss.stop();
