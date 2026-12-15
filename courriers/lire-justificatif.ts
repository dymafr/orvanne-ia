// Lit un justificatif de soins (un devis ou une facture), en tire une fiche en JSON et en contrôle les montants.
// Un PDF natif est lu par son texte, qui sert aussi de témoin ; un scan d’une page, en image, par le modèle à vision.
// Avec --texte, le programme affiche le texte lu dans le fichier, sans appeler le modèle.
// Chaque lecture ajoute une ligne au journal (journal.ts) : des mesures, rien du justificatif.
import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { chauffer, modele } from "./client.ts";
import { verifier } from "./coherence.ts";
import { CONSIGNE_JUSTIFICATIF } from "./consigne.ts";
import { lirePdf } from "./documents.ts";
import { expliquer } from "./erreurs.ts";
import { enPartie, partieImage } from "./image.ts";
import { type Entree, journaliser, nomErreur, nouveauTraitement } from "./journal.ts";
import { FORMAT_JUSTIFICATIF, Justificatif, ScanTropLong } from "./justificatif.ts";
import { type Courrier, type Demande, lire } from "./lecture.ts";
import { pageEnJpeg } from "./scan.ts";

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

const { values, positionals } = parseArgs({ allowPositionals: true, options: { texte: { type: "boolean" } } });
const fichier = positionals[0] ?? "exemples/paul-garnier-devis-couronne.pdf";

const DEMANDE: Demande<Justificatif> = {
  consigne: CONSIGNE_JUSTIFICATIF,
  schema: Justificatif,
  format: FORMAT_JUSTIFICATIF,
  image: "Voici l’image du justificatif.",
};

/** Ce que lit le modèle, et le texte où chercher les montants : celui d’un PDF natif, aucun pour une image. */
async function lireDocument(fichier: string): Promise<{ document: Courrier; temoin: string | null; voie: Entree["voie"] }> {
  const extension = path.extname(fichier).toLowerCase();
  if (extension === ".txt") {
    const texte = await fs.readFile(fichier, "utf8");
    return { document: texte, temoin: texte, voie: "texte" };
  }
  if (extension === ".pdf") {
    const octets = await fs.readFile(fichier); // PDF.js garde les octets qu’on lui passe : une copie par lecture
    const { texte, pages, pagesSansTexte } = await lirePdf(new Uint8Array(octets));
    if (!pagesSansTexte.length) return { document: texte, temoin: texte, voie: "pdf" };
    // Un scan, en image : l’OCR perd les lignes d’un tableau sans que sa confiance baisse. Une page par requête.
    if (pages > 1) throw new ScanTropLong(String(pages));
    console.error("(scan d’une page : lu en image par le modèle)");
    return { document: enPartie(await pageEnJpeg(new Uint8Array(octets)), "image/jpeg"), temoin: null, voie: "image" };
  }
  return { document: await partieImage(fichier), temoin: null, voie: "image" }; // PNG, JPEG ou WebP ; le reste est refusé
}

const debut = performance.now();
const entree: Entree = {
  traitement: nouveauTraitement(), programme: "lire-justificatif", voie: null, duree: 0,
  jetonsEntree: null, jetonsSortie: null, categorie: null, confiance: null, doutes: [], erreur: null,
};

try {
  const { document, temoin, voie } = await lireDocument(fichier);
  entree.voie = voie;
  if (values.texte) {
    console.log(temoin ?? "(une image : aucun texte à afficher)");
  } else {
    const duree = await chauffer(annulation.signal);
    const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    console.error(`(modèle ${modele} prêt en ${secondes} s)`);
    const afficher = (bout: string) => process.stdout.write(bout); // la fiche s’affiche au fil de l’écriture
    const { resultat: justificatif, mesures } = await lire(DEMANDE, document, { signal: annulation.signal, afficher });
    entree.jetonsEntree = mesures.reduce((n, m) => n + (m.entree ?? 0), 0);
    entree.jetonsSortie = mesures.reduce((n, m) => n + (m.jetons ?? 0), 0);
    const doutes = verifier(justificatif, temoin);
    // En image, les montants se contrôlent entre eux ; le type et le reste à charge, aucun contrôle ne les voit.
    if (temoin === null) doutes.push({ sur: "image", message: "Lu en image : vérifiez le type du document et le reste à charge." });
    // Le message détaillé va à l’écran du gestionnaire ; le journal ne gardera que sur quoi porte chaque doute.
    if (doutes.length) console.error(`(à relire :\n${doutes.map((d) => d.message).join("\n")})`);
    Object.assign(entree, { categorie: justificatif.type, confiance: doutes.length ? "à relire" : "cohérent", doutes: doutes.map((d) => d.sur) });
    console.error(`(${justificatif.type}, ${doutes.length ? "à relire" : "cohérent"}, traitement ${entree.traitement})`);
  }
} catch (erreur) {
  entree.erreur = nomErreur(erreur);
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
} finally {
  if (!values.texte) await journaliser({ ...entree, duree: performance.now() - debut });
}
