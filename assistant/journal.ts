// Le journal de l’assistant : une ligne JSON par appel d’outil et par question. De quoi surveiller son travail, et rien
// sur l’adhérent : ni question, ni arguments, ni résultat, ni réponse.
import { appendFile, mkdir } from "node:fs/promises";

import type { AppelFait, Arret, Tour } from "./agent.ts";

const DOSSIER = new URL("journal/", import.meta.url); // ignoré par Git

async function ecrire(ligne: Record<string, string | number>) {
  await mkdir(DOSSIER, { recursive: true });
  await appendFile(new URL("outils.jsonl", DOSSIER), `${JSON.stringify({ date: new Date().toISOString(), ...ligne })}\n`);
}

/** Un appel : quel outil, comment il s’est passé, en combien de temps. */
export const noterAppel = (demande: string, { tour, nom, statut, ms }: AppelFait) => ecrire({ demande, tour, outil: nom, statut, ms });

/** Une question : comment elle s’est finie, en combien de tours, la plus longue invite et les jetons écrits, réflexion comprise. */
export const noterFin = (demande: string, arret: Arret, tours: Tour[]) =>
  ecrire({ demande, fin: arret, tours: tours.length, invite: Math.max(0, ...tours.map((t) => t.invite)), ecrits: tours.reduce((s, t) => s + t.reponse, 0) });
