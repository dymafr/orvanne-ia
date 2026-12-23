// Relit des fichiers gardés dans resultats/, sans appeler aucun modèle :
//   node relire.ts resultats/passe-sens-….json                                  le tableau d’une passe
//   node relire.ts resultats/passe-sens-….json resultats/passe-hybride-….json   deux passes côte à côte
//   node relire.ts resultats/jugements-….json                                   l’accord du juge avec Malik
//   node relire.ts resultats/jugements-….json resultats/jugements-….json        l’accord de chacune, et la stabilité du juge
//   node relire.ts resultats/jugements-….json r03                               les raisons du juge, et Malik
// (avec --env-file=../../assistant/.env, comme les autres : les mesures reprennent le code de l’assistant)
import fs from "node:fs/promises";

import { type Jugement, type NoteDeMalik, type Passe, afficherAccord, afficherPasses, afficherRaisons, afficherStabilite } from "./afficher.ts";
import type { Question } from "./mesures.ts";

const fichiers = process.argv.slice(2).filter((a) => a.endsWith(".json"));
const cles = process.argv.slice(2).filter((a) => !a.endsWith(".json"));
if (!fichiers.length || fichiers.length > 2) throw new Error("Donnez une ou deux passes (resultats/passe-….json), ou un ou deux jugements");
const lus = await Promise.all(fichiers.map(async (f) => JSON.parse(await fs.readFile(f, "utf8"))));
const lire = async (nom: string) => JSON.parse(await fs.readFile(new URL(nom, import.meta.url), "utf8"));

if (lus.every((x) => x.lignes)) {
  const { questions }: { questions: Question[] } = await lire("questions.json");
  afficherPasses(lus as Passe[], questions);
} else if (lus.every((x) => x.jugements)) {
  const notes: NoteDeMalik[] = await lire("notes-de-reference.json");
  // Un accord se mesure deux fois : avec deux passes du juge, celui de chacune, puis leurs verdicts comparés.
  for (const [i, passe] of (cles.length ? lus.slice(0, 1) : lus).entries()) {
    console.log(`${i ? "\n" : ""}Juge ${passe.juge}, passe du ${new Date(passe.date).toLocaleString("fr-FR")}`);
    if (cles.length) afficherRaisons(passe.jugements as Jugement[], notes, cles);
    else afficherAccord(passe.jugements as Jugement[], notes);
  }
  if (!cles.length && lus[1]) afficherStabilite(lus[0].jugements, lus[1].jugements);
} else throw new Error("Deux fichiers de même sorte : des passes, ou des jugements");
