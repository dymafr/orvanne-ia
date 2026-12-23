// Lire un document d’Orvanne : ses lignes de texte, avec leur page pour un PDF.
import fs from "node:fs/promises";
import path from "node:path";
import { extractText, getDocumentProxy } from "unpdf";

import type { Formule } from "./recherche.ts";

export type Ligne = { texte: string; page: number | null }; // null : un Markdown n’a pas de pages
export type TypeDeDocument = "conditions-generales" | "tableau-des-garanties" | "pratique";
export type Document = {
  chemin: string; // depuis documents/ : « conditions-generales/conditions-generales-2027.pdf »
  type: TypeDeDocument;
  formule: Formule | null; // null : commun aux trois formules
  titre: string;
  lignes: Ligne[];
};

const DOCUMENTS = path.resolve(import.meta.dirname, "../documents");
// Le pied de chaque page : « Orvanne – Conditions générales 2027 – Document fictif – Page 3 sur 13 ».
const PIED = /^Orvanne – (.+) – Document fictif – Page \d+ sur \d+$/;
const propre = (texte: string) => texte.replace(/\s+/g, " ").trim();

export async function lireDocument(fichier: string): Promise<Document> {
  const chemin = path.relative(DOCUMENTS, path.resolve(fichier));
  const [dossier, formule, nom] = chemin.split(path.sep);
  if (dossier === "conditions-generales" && chemin.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(await fs.readFile(fichier)));
    try {
      // mergePages à false : un texte par page, pour garder la page de chaque passage.
      const { text: pages } = await extractText(pdf, { mergePages: false });
      let titre = path.basename(chemin, ".pdf");
      const lignes: Ligne[] = [];
      for (const [i, page] of pages.entries()) {
        if (page.startsWith("Sommaire")) continue; // tous les titres d’articles y sont répétés
        for (const texte of page.split("\n").map(propre)) {
          const pied = texte.match(PIED);
          if (pied) titre = pied[1];
          else if (texte) lignes.push({ texte, page: i + 1 });
        }
      }
      return { chemin, type: "conditions-generales", formule: null, titre, lignes };
    } finally {
      await pdf.loadingTask.destroy(); // sinon, le document reste ouvert en mémoire
    }
  }
  const [premiere, ...reste] = (await fs.readFile(fichier, "utf8")).split("\n").map(propre);
  const titre = premiere.replace(/^# /, ""); // la première ligne : « # Titre »
  const lignes = reste.filter(Boolean).map((texte) => ({ texte, page: null }));
  if (dossier === "garanties" && nom === "tableau-des-garanties.md") {
    return { chemin, type: "tableau-des-garanties", formule: formule as Formule, titre, lignes };
  }
  if (dossier === "pratique" && chemin.endsWith(".md")) {
    return { chemin, type: "pratique", formule: null, titre, lignes };
  }
  throw new Error(`${chemin} : ni conditions générales en PDF, ni tableau des garanties, ni document pratique`);
}
