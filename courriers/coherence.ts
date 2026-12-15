// Ce que Zod ne peut pas voir sur un justificatif : des montants bien formés, mais qui ne s’accordent pas
// entre eux, ou qui ne se lisent pas dans le document.
import type { Doute } from "./controle.ts";
import type { Justificatif } from "./justificatif.ts";

/** « 1250,00 » devient 125000 : on calcule en centimes entiers, jamais en euros à virgule. */
export function centimes(montant: string): number {
  const [euros, cents] = montant.split(",");
  return Number(euros) * 100 + Number(cents);
}

/** 125000 s’écrit « 1250,00 », comme les montants de la fiche. */
const ecrire = (c: number) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`;

// Séparateurs de milliers sur la même ligne, comme dans controle.ts : espace, espace insécable, espace fine, point.
const MILLIERS = /(\d)[ \u00a0\u202f.](?=\d{3}(?!\d))/g;

/** Le montant se lit-il dans le texte, sans chiffre collé avant ni après ? Tel qu’imprimé, puis milliers rapprochés. */
function lu(montant: string, texte: string): boolean {
  const borne = new RegExp(`(?<![0-9])${montant}(?![0-9])`);
  return borne.test(texte) || borne.test(texte.replace(MILLIERS, "$1"));
}

/** Les doutes d’un justificatif. temoin : le texte du document, quand il en a un ; null pour une image. */
export function verifier(justificatif: Justificatif, temoin: string | null): Doute[] {
  const { lignes, total, partAssuranceMaladie: part, resteACharge: reste } = justificatif;
  const doutes: Doute[] = [];
  const somme = lignes.reduce((s, ligne) => s + centimes(ligne.montant), 0);
  if (somme !== centimes(total)) doutes.push({ sur: "somme", message: `La somme des lignes (${ecrire(somme)} €) ne fait pas le total (${total} €).` });
  // Les deux parts ne se comparent au total que si le document imprime les deux.
  if (part !== null && reste !== null && centimes(part) + centimes(reste) !== centimes(total)) {
    doutes.push({ sur: "parts", message: `La part de l’Assurance maladie et le reste à charge font ${ecrire(centimes(part) + centimes(reste))} €, pas ${total} €.` });
  }
  // Deux dates AAAA-MM-JJ se comparent comme deux chaînes. Aujourd’hui, en temps universel : à quelques heures près.
  if (justificatif.date > new Date().toISOString().slice(0, 10)) doutes.push({ sur: "date", message: `La date ${justificatif.date} est dans le futur.` });
  if (temoin !== null) {
    for (const montant of [...lignes.map((l) => l.montant), total, part, reste]) {
      if (montant !== null && !lu(montant, temoin)) doutes.push({ sur: "montant", message: `Le montant ${montant} € n’apparaît pas dans le document.` });
    }
  }
  return doutes;
}
