// Lit un courrier d’adhérent, en texte, en PDF (scan compris) ou en photo, en tire une fiche en JSON et le classe dans une catégorie.
// Une fiche mal formée est redemandée une fois au modèle ; une fiche douteuse est signalée.
// Avec --texte, le programme affiche le texte lu dans le fichier, sans appeler le modèle.
// Avec --image, un scan d’une page est lu par le modèle à vision plutôt que par l’OCR.
// Chaque lecture ajoute une ligne au journal (journal.ts) : des mesures, rien du courrier.
import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { chauffer, modele } from "./client.ts";
import { type Doute, controler } from "./controle.ts";
import { lirePdf } from "./documents.ts";
import { expliquer } from "./erreurs.ts";
import { enPartie, partieImage } from "./image.ts";
import { type Entree, journaliser, nomErreur, nouveauTraitement } from "./journal.ts";
import { type Courrier, lireFiche } from "./lecture.ts";
import { fermer, lireTexte } from "./ocr.ts";
import { TropDePages, pageEnJpeg, pagesEnImages } from "./scan.ts";

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { texte: { type: "boolean" }, image: { type: "boolean" } },
});
const fichier = positionals[0] ?? "exemples/anne-laurent-lunettes.txt";

/** Un scan : chaque page rendue à 300 dpi, lue par l’OCR, puis les textes mis bout à bout. */
async function lireScan(octets: Uint8Array): Promise<string> {
  const textes: string[] = [];
  try {
    for (const [i, image] of (await pagesEnImages(octets, 300 / 72)).entries()) {
      const { texte, confiance, angle } = await lireTexte(image);
      console.error(`(page ${i + 1} : ${angle ? `redressée de ${angle}°, ` : ""}confiance ${Math.round(confiance)})`);
      textes.push(texte);
    }
  } finally {
    await fermer();
  }
  return textes.join("\n");
}

/** Ce que lit le modèle, le texte où le contrôle cherche les numéros et montants (aucun pour une image), et la voie. */
async function lireCourrier(fichier: string): Promise<{ courrier: Courrier; temoin: string | null; voie: Entree["voie"] }> {
  const extension = path.extname(fichier).toLowerCase();
  if (extension === ".txt") {
    const texte = await fs.readFile(fichier, "utf8");
    return { courrier: texte, temoin: texte, voie: "texte" };
  }
  if (extension === ".pdf") {
    const octets = await fs.readFile(fichier); // PDF.js garde les octets qu’on lui passe : une copie par lecture
    const { texte, pages, pagesSansTexte } = await lirePdf(new Uint8Array(octets));
    if (!pagesSansTexte.length) return { courrier: texte, temoin: texte, voie: "pdf" };
    if (!values.image) {
      console.error(`(scan de ${pages} page${pages > 1 ? "s" : ""} : reconnaissance de caractères)`);
      const reconnu = await lireScan(new Uint8Array(octets));
      return { courrier: reconnu, temoin: reconnu, voie: "ocr" }; // le texte reconnu sert aussi de témoin au contrôle
    }
    // Une page par requête : plusieurs pages donneraient plusieurs fiches, qu’il faudrait réunir.
    if (pages > 1) throw new TropDePages(String(pages));
    console.error("(scan d’une page : lu en image par le modèle)");
    return { courrier: enPartie(await pageEnJpeg(new Uint8Array(octets)), "image/jpeg"), temoin: null, voie: "image" };
  }
  return { courrier: await partieImage(fichier), temoin: null, voie: "image" }; // PNG, JPEG ou WebP ; le reste est refusé
}

const debut = performance.now();
// Ce que le journal gardera : rempli au fil du traitement, écrit à la fin, même après une erreur.
const entree: Entree = {
  traitement: nouveauTraitement(), programme: "lire", voie: null, duree: 0,
  jetonsEntree: null, jetonsSortie: null, categorie: null, confiance: null, doutes: [], erreur: null,
};

try {
  // Le document d’abord : un fichier illisible s’arrête ici, avant de charger le modèle.
  const { courrier, temoin, voie } = await lireCourrier(fichier);
  entree.voie = voie;
  if (values.texte) {
    console.log(temoin ?? "(une image : aucun texte à afficher)");
  } else {
    const duree = await chauffer(annulation.signal);
    const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    console.error(`(modèle ${modele} prêt en ${secondes} s)`);
    const afficher = (bout: string) => process.stdout.write(bout); // la fiche s’affiche au fil de l’écriture
    const { fiche, mesures } = await lireFiche(courrier, { signal: annulation.signal, afficher });
    entree.jetonsEntree = mesures.reduce((n, m) => n + (m.entree ?? 0), 0);
    entree.jetonsSortie = mesures.reduce((n, m) => n + (m.jetons ?? 0), 0);
    // Bien formée, mais qui cite ce que le courrier ne dit pas : on la garde, un gestionnaire la relira.
    // Sans texte témoin, rien à vérifier : la fiche part en relecture.
    const doutes: Doute[] = temoin === null ? [{ sur: "temoin", message: "Pas de texte où vérifier les numéros et les montants." }] : controler(fiche, temoin);
    if (doutes.length) {
      fiche.confiance = "basse";
      // Le message détaillé va à l’écran du gestionnaire ; le journal ne gardera que sur quoi porte chaque doute.
      console.error(`(à relire :\n${doutes.map((d) => d.message).join("\n")})`);
    }
    Object.assign(entree, { categorie: fiche.categorie, confiance: fiche.confiance, doutes: doutes.map((d) => d.sur) });
    console.error(`(fiche ${fiche.categorie}, confiance ${fiche.confiance}, traitement ${entree.traitement})`);
  }
} catch (erreur) {
  entree.erreur = nomErreur(erreur);
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
} finally {
  // --texte n’appelle pas le modèle : rien à journaliser.
  if (!values.texte) await journaliser({ ...entree, duree: performance.now() - debut });
}
