// L’accord entre deux notateurs sur les mêmes résumés : taux d’accord et kappa de Cohen.
import fs from "node:fs/promises";

import { NOMS, type Note, type Reponses, verdict } from "./grille.ts";

export type Resume = { courrier: string; modele: string; resume: string };
export type NoteHumaine = Resume & { notes: Reponses; remarque: string };
export type Jugement = Resume & { note: Note | null; reponses: Reponses | null; duree: number };

export const cle = (r: Resume) => `${r.courrier} | ${r.modele}`;

/** Les résumés notés à la main par Inès, avec ses remarques. */
export async function notesHumaines(): Promise<NoteHumaine[]> {
  return JSON.parse(await fs.readFile(new URL("../jeu/resumes-notes.json", import.meta.url), "utf8"));
}

export type Accord = {
  taux: number; // part des résumés où les deux notateurs disent la même chose
  kappa: number | null; // null : non défini (les deux donnent toujours la même réponse)
  ecarts: Map<string, number>; // « oui → non » : combien de fois Inès dit oui et le juge non
};

/** κ = (accord observé − accord dû au hasard) / (1 − accord dû au hasard). */
export function accord(humain: string[], juge: string[]): Accord {
  const n = humain.length;
  const part = (liste: string[], e: string) => liste.filter((x) => x === e).length / n;
  const taux = humain.filter((h, i) => h === juge[i]).length / n;
  // Le hasard : deux notateurs qui répondraient au hasard, chacun avec ses propres proportions.
  const hasard = [...new Set([...humain, ...juge])].reduce((s, e) => s + part(humain, e) * part(juge, e), 0);
  const ecarts = new Map<string, number>();
  humain.forEach((h, i) => h !== juge[i] && ecarts.set(`${h} → ${juge[i]}`, (ecarts.get(`${h} → ${juge[i]}`) ?? 0) + 1));
  return { taux, kappa: hasard === 1 ? null : (taux - hasard) / (1 - hasard), ecarts };
}

const fr = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Le tableau d’accord, verdict puis critère par critère, sur les résumés que l’humain a notés. */
export function afficherAccord(jugements: Jugement[], humains: NoteHumaine[]) {
  const parCle = new Map(jugements.map((j) => [cle(j), j]));
  const paires = humains.flatMap((h) => {
    const j = parCle.get(cle(h));
    return j?.reponses ? [{ h: h.notes, j: j.reponses }] : [];
  });
  if (!paires.length) return;
  console.log(`\nAccord avec les notes d’Inès (${paires.length} résumés)`);
  console.log(`  ${"".padEnd(10)} accord  kappa       désaccords (Inès → juge)`);
  const ligne = (nom: string, h: string[], j: string[]) => {
    const a = accord(h, j);
    const ecarts = [...a.ecarts].map(([sens, nb]) => `${sens} ${nb}`).join(", ");
    console.log(`  ${nom.padEnd(10)} ${`${Math.round(100 * a.taux)} %`.padStart(6)}  ${(a.kappa === null ? "non défini" : fr(a.kappa)).padEnd(10)}  ${ecarts}`);
  };
  ligne("verdict", paires.map((p) => verdict(p.h)), paires.map((p) => verdict(p.j)));
  for (const c of NOMS) ligne(c, paires.map((p) => p.h[c]), paires.map((p) => p.j[c]));
}
