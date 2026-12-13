// Compare une fiche obtenue à la fiche attendue, champ par champ.
// On compare des valeurs, jamais la formulation : à température 0, le mot à mot peut changer.
import type { Fiche } from "../../courriers/fiche.ts";
import type { Exemple } from "./jeu.ts";

export const CHAMPS = ["nom", "numero", "categorie", "montants", "dates", "pieces"] as const;
export type Champ = (typeof CHAMPS)[number];

/** Un champ faux : ce qu’on attendait, ce que le modèle a écrit. */
export type Ecart = { champ: Champ; attendu: string; obtenu: string };

/** « Mme Élise  Garcia » et « elise garcia » désignent la même personne. */
function nomSimple(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // les accents
    .toLowerCase()
    .replace(/^(m\.|mme|madame|monsieur)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Les montants, en centimes, sans doublon et triés : 60 et 60,00 sont la même valeur. */
function centimes(fiche: Fiche): number[] {
  return [...new Set(fiche.montants.map((m) => Math.round(m.euros * 100)))].sort((a, b) => a - b);
}

const euros = (liste: number[]) => (liste.length ? liste.map((c) => (c / 100).toString()).join(", ") : "aucun");
const dates = (fiche: Fiche) => [...new Set(fiche.dates.map((d) => d.date))].sort();
const memes = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Les champs faux d’une fiche ; une liste vide : la fiche est juste. */
export function noter(fiche: Fiche, exemple: Exemple): Ecart[] {
  const attendue = exemple.fiche;
  const ecarts: Ecart[] = [];
  const ecart = (champ: Champ, attendu: string, obtenu: string) => ecarts.push({ champ, attendu, obtenu });

  if (nomSimple(fiche.nom) !== nomSimple(attendue.nom)) ecart("nom", attendue.nom, fiche.nom);
  if (fiche.numero !== attendue.numero) ecart("numero", String(attendue.numero), String(fiche.numero));
  if (fiche.categorie !== attendue.categorie) ecart("categorie", attendue.categorie, fiche.categorie);

  const [montantsAttendus, montantsObtenus] = [centimes(attendue), centimes(fiche)];
  if (!memes(montantsAttendus, montantsObtenus)) ecart("montants", euros(montantsAttendus), euros(montantsObtenus));

  // Chaque date attendue doit y être ; une date en plus n’est tolérée que si elle est facultative.
  const [requises, obtenues] = [dates(attendue), dates(fiche)];
  const tolerees = new Set([...requises, ...exemple.facultatives.dates]);
  if (!requises.every((d) => obtenues.includes(d)) || !obtenues.every((d) => tolerees.has(d))) {
    ecart("dates", requises.join(", ") || "aucune", obtenues.join(", ") || "aucune");
  }

  if (fiche.pieces.length !== attendue.pieces.length) {
    ecart("pieces", `${attendue.pieces.length} pièce(s)`, `${fiche.pieces.length} pièce(s)`);
  }
  return ecarts;
}

/** Les dates facultatives que la fiche a écrites (date d’en-tête, date relative calculée). */
export function facultativesEcrites(fiche: Fiche, exemple: Exemple): string[] {
  const requises = new Set(dates(exemple.fiche));
  return dates(fiche).filter((d) => !requises.has(d) && exemple.facultatives.dates.includes(d));
}
