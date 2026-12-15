// Le journal d’exploitation : une ligne JSON par document traité. Il sert à suivre le programme
// (durées, jetons, erreurs), jamais à relire les courriers : rien du document n’y entre.
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { modele } from "./client.ts";

/** Le dossier du journal, à côté du programme, un fichier par jour. Il n’est jamais commité (.gitignore). */
const DOSSIER = path.join(import.meta.dirname, "journal");

/** Un identifiant de traitement, tiré au hasard : il relie une ligne du journal à une fiche, sans dire de qui il s’agit. */
export const nouveauTraitement = () => randomUUID().slice(0, 8);

/** Ce qu’un traitement écrit au journal, et rien d’autre : la liste blanche. */
export type Entree = {
  traitement: string;
  programme: "lire" | "lire-justificatif";
  voie: "texte" | "pdf" | "ocr" | "image" | null; // null : arrêté avant de lire le document
  duree: number; // en millisecondes, du lancement à la fin
  jetonsEntree: number | null;
  jetonsSortie: number | null;
  categorie: string | null; // la catégorie du courrier, ou le type du justificatif
  confiance: string | null;
  doutes: string[]; // sur quoi porte chaque doute, jamais son message
  erreur: string | null; // le nom de l’erreur, jamais son message
};

/** Ajoute une ligne au journal du jour. Chaque champ est recopié un par un : un champ de trop n’y entre pas. */
export async function journaliser(e: Entree): Promise<void> {
  const ligne = {
    date: new Date().toISOString(),
    traitement: e.traitement,
    programme: e.programme,
    modele,
    voie: e.voie,
    duree: Math.round(e.duree),
    jetons: { entree: e.jetonsEntree, sortie: e.jetonsSortie },
    categorie: e.categorie,
    confiance: e.confiance,
    doutes: e.doutes.length,
    sur: e.doutes,
    erreur: e.erreur,
  };
  await fs.mkdir(DOSSIER, { recursive: true });
  await fs.appendFile(path.join(DOSSIER, `${ligne.date.slice(0, 10)}.jsonl`), `${JSON.stringify(ligne)}\n`);
}

/** Le nom d’une erreur pour le journal : sa classe, jamais son message, qui peut citer le document. */
export const nomErreur = (erreur: unknown) => (erreur instanceof Error ? erreur.constructor.name : "Inconnue");
