// Ce que lit le modèle pour un fichier de la base : la règle de lire.ts, sans rien afficher.
// Un texte et un PDF natif se lisent tels quels, un scan par l’OCR, une photo en image (sans texte témoin).
import fs from "node:fs/promises";
import path from "node:path";

import { lirePdf } from "./documents.ts";
import type { Entree } from "./journal.ts";
import { partieImage } from "./image.ts";
import type { Courrier } from "./lecture.ts";
import { lireTexte } from "./ocr.ts";
import { pagesEnImages } from "./scan.ts";

export type Document = { courrier: Courrier; temoin: string | null; voie: NonNullable<Entree["voie"]> };

export async function lireDocument(fichier: string): Promise<Document> {
  const extension = path.extname(fichier).toLowerCase();
  if (extension === ".txt") {
    const texte = await fs.readFile(fichier, "utf8");
    return { courrier: texte, temoin: texte, voie: "texte" };
  }
  if (extension === ".pdf") {
    const octets = await fs.readFile(fichier);
    const { texte, pagesSansTexte } = await lirePdf(new Uint8Array(octets));
    if (!pagesSansTexte.length) return { courrier: texte, temoin: texte, voie: "pdf" };
    // Un scan : chaque page lue par l’OCR ; ses workers restent ouverts jusqu’à fermer(), en fin de programme.
    const textes: string[] = [];
    for (const image of await pagesEnImages(new Uint8Array(octets), 300 / 72)) textes.push((await lireTexte(image)).texte);
    const reconnu = textes.join("\n");
    return { courrier: reconnu, temoin: reconnu, voie: "ocr" };
  }
  return { courrier: await partieImage(fichier), temoin: null, voie: "image" };
}
