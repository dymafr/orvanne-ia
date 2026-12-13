// Le jeu d’essai : chaque courrier avec la fiche qu’un gestionnaire en tirerait.
import fs from "node:fs/promises";

import { Fiche } from "../../courriers/fiche.ts";

export type Exemple = {
  nom: string; // 01-anne-laurent-lunettes
  texte: string; // le courrier
  fiche: Fiche; // la fiche attendue, écrite à la main
  facultatives: { dates: string[] }; // dates tolérées, présentes ou absentes
  difficultes: string[];
};

const JEU = new URL("../jeu/", import.meta.url);

/** Lit le jeu d’essai. Une fiche attendue qui ne suit pas le contrat de la fiche arrête tout. */
export async function chargerJeu(): Promise<Exemple[]> {
  const fichiers = (await fs.readdir(new URL("attendu/", JEU))).filter((f) => f.endsWith(".json")).sort();
  const jeu: Exemple[] = [];
  for (const fichier of fichiers) {
    const annotation = JSON.parse(await fs.readFile(new URL(`attendu/${fichier}`, JEU), "utf8"));
    jeu.push({
      nom: fichier.replace(/\.json$/, ""),
      texte: await fs.readFile(new URL(annotation.courrier, JEU), "utf8"),
      fiche: Fiche.parse(annotation.fiche), // l’annotation passe le même contrat que les modèles
      facultatives: annotation.facultatives ?? { dates: [] },
      difficultes: annotation.difficultes ?? [],
    });
  }
  return jeu;
}
