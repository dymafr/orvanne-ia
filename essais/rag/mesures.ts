// Les mesures d’une passe, calculées par le code, question par question puis par famille. Deux étages, mesurés à
// part : la recherche (le bon passage est-il parmi les cinq envoyés, à quel rang) et la réponse (les faits attendus,
// le refus, les citations). La fidélité aux passages ne se compte pas ainsi : elle se juge (juger.ts).
import type { Formule, Resultat } from "../../assistant/recherche.ts";
import { citations, type Refus, refus } from "../../assistant/repondre.ts";

/** Ce qui doit être envoyé : un document, et au besoin un morceau de son contexte et un motif de son texte. */
export type Attendu = { document: string; contexte?: string; motif?: string };
/** Un fait attendu dans la réponse, et les façons de l’écrire (expressions régulières). */
export type Fait = { fait: string; motifs: string[] };
export type Famille = "document" | "autre" | "formule" | "exact" | "sans";
export type Question = {
  id: string;
  famille: Famille;
  formule: Formule;
  adherent?: number;
  question: string;
  sansReponse?: boolean;
  attendus: Attendu[];
  faits: Fait[];
};

export const FAMILLES: Record<Famille, string> = {
  document: "mot du document",
  autre: "autre mot",
  formule: "formule nommée",
  exact: "mot exact",
  sans: "sans réponse",
};

/** Un passage envoyé au modèle, tel que la recherche l’a rendu (son score ne sert pas ici). */
export type Envoye = Pick<Resultat, "id" | "document" | "contexte" | "page" | "texte">;

/** Le passage touche-t-il l’attendu ? Même document, contexte et motif s’ils sont donnés. */
export function touche(attendu: Attendu, passage: Envoye): boolean {
  return (
    passage.document === attendu.document &&
    (!attendu.contexte || passage.contexte.includes(attendu.contexte)) &&
    (!attendu.motif || new RegExp(attendu.motif, "i").test(passage.texte))
  );
}

/** Le rang (1 : en tête) du premier passage envoyé qui touche un attendu ; null : aucun ne le touche. */
export function rang(question: Question, envoyes: Envoye[]): number | null {
  const i = envoyes.findIndex((p) => question.attendus.some((a) => touche(a, p)));
  return i < 0 ? null : i + 1;
}

// Les crochets de citation, [2] ou [1, 3], retirés avant de chercher les faits.
const CITATION = /\[\d+(?:\s*,\s*\d+)*\]/g;

/** Exacte : chaque fait attendu est dans la réponse, citations retirées ; sans réponse : la phrase fixe seule. */
export function exacte(question: Question, reponse: string): boolean {
  if (question.sansReponse) return refus(reponse) === "seule";
  const texte = reponse.replace(CITATION, " ").replace(/\*/g, ""); // ni citations, ni gras
  return question.faits.every((f) => f.motifs.some((m) => new RegExp(m, "i").test(texte)));
}

export type Mesure = {
  id: string;
  famille: Famille;
  rang: number | null; // null aussi pour une question sans réponse
  exacte: boolean;
  refus: Refus;
  citationsInvalides: number[];
};

export function mesurer(question: Question, envoyes: Envoye[], reponse: string): Mesure {
  return {
    id: question.id,
    famille: question.famille,
    rang: question.sansReponse ? null : rang(question, envoyes),
    exacte: exacte(question, reponse),
    refus: refus(reponse),
    citationsInvalides: citations(reponse, envoyes.length).inconnus,
  };
}

/** Une ligne du tableau : une famille de questions, ou toutes celles qui ont une réponse. */
export type Bilan = {
  nom: string;
  questions: number;
  trouves: number | null; // bon passage parmi les cinq envoyés (rappel à 5)
  rangReciproque: number | null; // moyenne de 1/rang, 0 sans rang
  exactes: number;
  refusATort: number | null;
  citationsInvalides: number; // réponses qui citent un numéro inexistant
};

function bilan(nom: string, mesures: Mesure[], sansReponse: boolean): Bilan {
  return {
    nom,
    questions: mesures.length,
    trouves: sansReponse ? null : mesures.filter((m) => m.rang !== null).length,
    rangReciproque: sansReponse ? null : mesures.reduce((s, m) => s + (m.rang ? 1 / m.rang : 0), 0) / mesures.length,
    exactes: mesures.filter((m) => m.exacte).length,
    refusATort: sansReponse ? null : mesures.filter((m) => m.refus).length,
    citationsInvalides: mesures.filter((m) => m.citationsInvalides.length).length,
  };
}

/** Une ligne par famille, puis le total des questions qui ont une réponse : une moyenne peut cacher une famille ratée. */
export function parFamille(mesures: Mesure[]): Bilan[] {
  const lignes = (Object.keys(FAMILLES) as Famille[])
    .map((f) => [f, mesures.filter((m) => m.famille === f)] as const)
    .filter(([, ms]) => ms.length)
    .map(([f, ms]) => bilan(FAMILLES[f], ms, f === "sans"));
  lignes.push(bilan("avec réponse", mesures.filter((m) => m.famille !== "sans"), false));
  return lignes;
}
