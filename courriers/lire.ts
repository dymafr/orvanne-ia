// Lit un courrier d’adhérent, en texte, en PDF ou en photo, en tire une fiche en JSON et le classe dans une catégorie.
// Une fiche mal formée est redemandée une fois au modèle ; une fiche douteuse est signalée.
// Avec --texte, le programme affiche le texte lu dans le fichier, sans appeler le modèle.
import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { chauffer, modele } from "./client.ts";
import { controler } from "./controle.ts";
import { PdfSansTexte, lirePdf } from "./documents.ts";
import { expliquer } from "./erreurs.ts";
import { partieImage } from "./image.ts";
import { type Courrier, lireFiche } from "./lecture.ts";

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

const { values, positionals } = parseArgs({ allowPositionals: true, options: { texte: { type: "boolean" } } });
const fichier = positionals[0] ?? "exemples/anne-laurent-lunettes.txt";

/** Ce que lit le modèle, et le texte où le contrôle cherche les numéros et montants (aucun pour une image). */
async function lireCourrier(fichier: string): Promise<{ courrier: Courrier; temoin: string | null }> {
  const extension = path.extname(fichier).toLowerCase();
  if (extension === ".txt") {
    const texte = await fs.readFile(fichier, "utf8");
    return { courrier: texte, temoin: texte };
  }
  if (extension === ".pdf") {
    const { texte, pagesSansTexte } = await lirePdf(new Uint8Array(await fs.readFile(fichier)));
    // Un scan n’a que des images : rien à envoyer au modèle, rien pour contrôler la fiche.
    if (pagesSansTexte.length) throw new PdfSansTexte(pagesSansTexte);
    return { courrier: texte, temoin: texte };
  }
  return { courrier: await partieImage(fichier), temoin: null }; // PNG, JPEG ou WebP ; le reste est refusé
}

try {
  // Le document d’abord : un fichier illisible s’arrête ici, avant de charger le modèle.
  const { courrier, temoin } = await lireCourrier(fichier);
  if (values.texte) {
    console.log(temoin ?? "(une image : aucun texte à afficher)");
  } else {
    const duree = await chauffer(annulation.signal);
    const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    console.error(`(modèle ${modele} prêt en ${secondes} s)`);
    const afficher = (bout: string) => process.stdout.write(bout); // la fiche s’affiche au fil de l’écriture
    const { fiche } = await lireFiche(courrier, { signal: annulation.signal, afficher });
    // Bien formée, mais qui cite ce que le courrier ne dit pas : on la garde, un gestionnaire la relira.
    // Sans texte témoin, rien à vérifier : la fiche part en relecture.
    const doutes = temoin === null ? ["Pas de texte où vérifier les numéros et les montants."] : controler(fiche, temoin);
    if (doutes.length) {
      fiche.confiance = "basse";
      console.error(`(à relire :\n${doutes.join("\n")})`);
    }
    console.error(`(fiche ${fiche.categorie}, confiance ${fiche.confiance})`);
  }
} catch (erreur) {
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
}
