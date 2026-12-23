// Les fiches de garanties : documents/garanties/<dossier>/<acte>.md.
// La formule vient du nom du dossier ; communes/ : les fiches valables pour toutes les formules.
import fs from "node:fs";

export type Fiche = {
  id: string; // « equilibre/lunettes »
  formule: string | null; // null pour une fiche commune
  titre: string; // la première ligne, sans « # »
  texte: string; // le reste de la fiche
};

const GARANTIES = new URL("../documents/garanties/", import.meta.url);
const DOSSIERS = ["essentielle", "equilibre", "confort", "communes"];

export function lireFiches(): Fiche[] {
  const fiches: Fiche[] = [];
  for (const dossier of DOSSIERS) {
    const dossierUrl = new URL(`${dossier}/`, GARANTIES);
    // Le tableau des garanties de la formule est rangé à côté des fiches : ce n’est pas une fiche.
    const noms = fs.readdirSync(dossierUrl).filter((nom) => nom.endsWith(".md") && nom !== "tableau-des-garanties.md").sort();
    for (const nom of noms) {
      const contenu = fs.readFileSync(new URL(nom, dossierUrl), "utf8");
      const [premiere, ...reste] = contenu.trim().split("\n");
      fiches.push({
        id: `${dossier}/${nom.replace(/\.md$/, "")}`,
        formule: dossier === "communes" ? null : dossier,
        titre: premiere.replace(/^#\s*/, ""),
        texte: reste.join("\n").trim(),
      });
    }
  }
  return fiches;
}
