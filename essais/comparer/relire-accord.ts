// Relit un passage du juge déjà enregistré : l’accord avec Inès, ou les désaccords sur un critère.
//   node relire-accord.ts resultats/jugements-gemma4_12b-it-qat-20261211-1442.json
//   node relire-accord.ts resultats/jugements-gemma4_12b-it-qat-20261211-1442.json fidele
import fs from "node:fs/promises";

import { afficherAccord, cle, type Jugement, notesHumaines } from "./accord.ts";
import { type Critere, NOMS } from "./grille.ts";

const [fichier, critere] = process.argv.slice(2);
if (!fichier) throw new Error("Donnez le fichier d’un passage : resultats/jugements-….json");
const passage: { juge: string; date: string; jugements: Jugement[] } = JSON.parse(await fs.readFile(fichier, "utf8"));
const humains = await notesHumaines();
console.log(`Juge ${passage.juge}, passage du ${new Date(passage.date).toLocaleString("fr-FR")}`);

if (!critere) afficherAccord(passage.jugements, humains);
else {
  if (!NOMS.includes(critere as Critere)) throw new Error(`Critère inconnu : ${critere} (${NOMS.join(", ")})`);
  const c = critere as Critere;
  const parCle = new Map(passage.jugements.map((j) => [cle(j), j]));
  const desaccords = humains.flatMap((h) => {
    const j = parCle.get(cle(h));
    return j?.note && j.note[c].reponse !== h.notes[c] ? [{ h, j }] : [];
  });
  console.log(`\nDésaccords sur ${c} : ${desaccords.length}`);
  for (const { h, j } of desaccords) {
    console.log(`\n${h.courrier.slice(0, 2)} ${h.modele} : Inès ${h.notes[c]}, juge ${j.note?.[c].reponse}`);
    console.log(`  juge : ${j.note?.[c].raison}`);
    console.log(`  Inès : ${h.remarque}`);
  }
}
