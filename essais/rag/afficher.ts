// Les tableaux des passes et des jugements, pour evaluer.ts, juger.ts et relire.ts.
import { accord } from "../comparer/accord.ts";
import { NOMS, type Note, type Reponses, verdict } from "./grille.ts";
import { type Bilan, type Envoye, type Question, mesurer, parFamille } from "./mesures.ts";

/** Une passe gardée dans resultats/ : la configuration, puis chaque question avec ses passages et sa réponse. */
export type Passe = {
  mode: string;
  reclasser: boolean;
  k: number;
  modele: string;
  date: string;
  dureeS: number;
  lignes: { id: string; envoyes: Envoye[]; reponse: string }[];
};
/** Une réponse notée à la main par Malik : la question, les passages envoyés, la réponse, ses trois notes. */
export type NoteDeMalik = {
  cle: string;
  origine: string;
  question: string;
  passages: string[];
  reponse: string;
  notes: Reponses;
  remarque: string;
};
export type Jugement = { cle: string; note: Note | null; reponses: Reponses | null; duree: number };

const fr = (n: number, d = 2) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const date = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
export const nomPasse = (p: Passe) => `${p.mode}${p.reclasser ? ", reclassée" : ""}, du ${date(p.date)} (${p.dureeS} s)`;

/** Les mesures d’une passe, famille par famille. */
export function bilanDe(passe: Passe, questions: Question[]): Bilan[] {
  const parId = new Map(questions.map((q) => [q.id, q]));
  return parFamille(passe.lignes.map((l) => mesurer(parId.get(l.id)!, l.envoyes, l.reponse)));
}

const sur = (n: number | null, total: number) => (n === null ? "-" : `${n}/${total}`);
const rr = (x: number | null) => (x === null ? "-" : fr(x));

/** Une ou deux passes côte à côte : rappel à 5, rang réciproque, exactes, refus à tort. */
export function afficherPasses(passes: Passe[], questions: Question[]) {
  const bilans = passes.map((p) => bilanDe(p, questions));
  passes.forEach((p, i) => console.log(`${passes.length > 1 ? `${"AB"[i]} : ` : ""}passe ${nomPasse(p)}`));
  const col = (texte: string, largeur: number) => texte.padStart(largeur);
  const groupe = (f: (b: Bilan) => string, largeur: number, l: number) => bilans.map((b) => col(f(b[l]), largeur)).join("");
  const largeur = passes.length > 1 ? 7 : 11;
  console.log(`\n${"famille".padEnd(16)}${col("questions", 10)}${col("rappel à 5", largeur * passes.length + 2)}${col("rang réc.", largeur * passes.length + 2)}${col("exactes", largeur * passes.length + 2)}${col("refus à tort", Math.max(14, largeur * passes.length + 2))}`);
  if (passes.length > 1) console.log(`${"".padEnd(26)}${["", "", "", ""].map(() => `  ${passes.map((_, i) => col("AB"[i], largeur)).join("")}`).join("")}`);
  bilans[0].forEach((b, l) => {
    console.log(
      `${b.nom.padEnd(16)}${col(String(b.questions), 10)}  ${groupe((x) => sur(x.trouves, x.questions), largeur, l)}  ${groupe((x) => rr(x.rangReciproque), largeur, l)}  ${groupe((x) => sur(x.exactes, x.questions), largeur, l)}  ${groupe((x) => (x.refusATort === null ? "-" : String(x.refusATort)), passes.length > 1 ? largeur : 12, l)}`,
    );
  });
  const invalides = bilans.map((b) => b.at(-1)!.citationsInvalides + (b.find((x) => x.nom === "sans réponse")?.citationsInvalides ?? 0));
  console.log(`\nRéponses qui citent un passage inexistant : ${invalides.join(" et ")}.`);
}

/** L’accord du juge avec Malik : verdict, puis critère par critère, sur les réponses notées des deux côtés. */
export function afficherAccord(jugements: Jugement[], notes: NoteDeMalik[]) {
  const parCle = new Map(jugements.map((j) => [j.cle, j]));
  const paires = notes.flatMap((n) => {
    const j = parCle.get(n.cle);
    return j?.reponses ? [{ n, h: n.notes, j: j.reponses }] : [];
  });
  if (!paires.length) return;
  console.log(`\nAccord avec les notes de Malik (${paires.length} réponses)`);
  console.log(`  ${"".padEnd(10)} accord  kappa   désaccords (Malik → juge)`);
  const ligne = (nom: string, h: string[], j: string[]) => {
    const a = accord(h, j);
    const ecarts = [...a.ecarts].map(([sens, nb]) => `${sens} ${nb}`).join(", ");
    console.log(`  ${nom.padEnd(10)} ${`${Math.round(100 * a.taux)} %`.padStart(6)}  ${(a.kappa === null ? "-" : fr(a.kappa)).padStart(5)}   ${ecarts}`);
  };
  ligne("verdict", paires.map((p) => verdict(p.h)), paires.map((p) => verdict(p.j)));
  for (const c of NOMS) ligne(c, paires.map((p) => p.h[c]), paires.map((p) => p.j[c]));
  const piegees = paires.filter((p) => p.n.origine !== "assistant");
  if (piegees.length) console.log(`\nRéponses piégées à la main : ${piegees.filter((p) => verdict(p.j) === "à revoir").length} sur ${piegees.length} à revoir pour le juge.`);
}

/** Deux passes du juge sur les mêmes réponses : verdicts identiques, et leur kappa. */
export function afficherStabilite(a: Jugement[], b: Jugement[]) {
  const parCle = new Map(b.map((j) => [j.cle, j]));
  const paires = a.flatMap((j) => (j.reponses && parCle.get(j.cle)?.reponses ? [[verdict(j.reponses), verdict(parCle.get(j.cle)!.reponses!)]] : []));
  const k = accord(paires.map((p) => p[0]), paires.map((p) => p[1]));
  console.log(`\nDeux passes du juge : ${paires.filter(([x, y]) => x === y).length} verdicts identiques sur ${paires.length}, kappa ${k.kappa === null ? "non défini" : fr(k.kappa)}.`);
}

/** Pour quelques réponses : la note du juge, critère par critère avec sa raison, puis celle de Malik. */
export function afficherRaisons(jugements: Jugement[], notes: NoteDeMalik[], cles: string[]) {
  for (const cle of cles) {
    const j = jugements.find((x) => x.cle === cle);
    const n = notes.find((x) => x.cle === cle);
    if (!j?.note) throw new Error(`${cle} : pas jugée dans cette passe`);
    console.log(`\n${cle} : ${verdict(j.reponses!)} pour le juge${n ? `, ${verdict(n.notes)} pour Malik` : ""}`);
    for (const c of NOMS) console.log(`  ${c} ${j.note[c].reponse} : ${j.note[c].raison}`);
    if (n?.remarque) console.log(`  Malik : ${n.remarque}`);
  }
}
