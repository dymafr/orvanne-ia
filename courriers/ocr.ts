// La reconnaissance de caractères (OCR) avec tesseract.js, sur le processeur du poste.
// Les données de langue viennent de node_modules : sans langPath, tesseract.js les télécharge sur Internet.
import path from "node:path";

import { OEM, type Worker, createWorker } from "tesseract.js";

import { tourner } from "./scan.ts";

const DONNEES = path.join(import.meta.dirname, "node_modules", "@tesseract.js-data");

let lecteur: Worker | undefined; // lit le texte, en français
let orienteur: Worker | undefined; // dit dans quel sens est la page (OSD)

async function preparer(): Promise<{ lecteur: Worker; orienteur: Worker }> {
  // cacheMethod "none" : rien n’est écrit dans le dossier courant.
  lecteur ??= await createWorker("fra", OEM.LSTM_ONLY, { langPath: path.join(DONNEES, "fra", "4.0.0_best_int"), cacheMethod: "none" });
  // L’OSD demande l’ancien moteur de Tesseract et ses données : legacyCore et legacyLang.
  orienteur ??= await createWorker("osd", OEM.TESSERACT_ONLY, {
    langPath: path.join(DONNEES, "osd", "4.0.0"), cacheMethod: "none", legacyCore: true, legacyLang: true,
  });
  return { lecteur, orienteur };
}

/** Le texte d’une page, la confiance de l’OCR (de 0 à 100), et l’angle dont la page a été redressée. */
export async function lireTexte(image: Uint8Array): Promise<{ texte: string; confiance: number; angle: number }> {
  const { lecteur, orienteur } = await preparer();
  // orientation_degrees : l’angle dont il faut tourner l’image, dans le sens horaire, pour la redresser.
  const { data: sens } = await orienteur.detect(Buffer.from(image));
  const angle = sens.orientation_degrees ?? 0;
  const droite = angle ? await tourner(image, angle) : image;
  const { data } = await lecteur.recognize(Buffer.from(droite));
  return { texte: data.text, confiance: data.confidence, angle };
}

/** Arrête les workers : sans cela, le programme ne se termine pas. */
export async function fermer(): Promise<void> {
  await lecteur?.terminate();
  await orienteur?.terminate();
}
