// Ce que Zod ne peut pas voir : une valeur bien formée, mais absente du courrier.
import type { Fiche } from "./fiche.ts";

/** Un doute : sur quoi il porte, pour le journal ; son message détaillé, pour le gestionnaire. */
export type Doute = { sur: string; message: string };

// Séparateurs de milliers sur la même ligne : espace, espace insécable, espace fine, point.
const MILLIERS = /(\d)[ \u00a0\u202f.](?=\d{3}(?!\d))/g;

/** Les nombres entiers du courrier : « n° 11 720 » se lit 11720, et 17925 n’est pas dans 179 252. */
function nombres(courrier: string): Set<string> {
  return new Set(courrier.replace(MILLIERS, "$1").match(/\d+/g) ?? []);
}

/** Les doutes d’une fiche : chaque numéro et chaque montant doit se lire dans le courrier. */
export function controler(fiche: Fiche, courrier: string): Doute[] {
  const texte = courrier.replace(/\s/g, "");
  const doutes: Doute[] = [];
  if (fiche.numero !== null && !nombres(courrier).has(fiche.numero)) {
    doutes.push({ sur: "numero", message: `Le numéro ${fiche.numero} n’apparaît pas dans le courrier.` });
  }
  for (const { objet, euros } of fiche.montants) {
    const ecrit = euros.toFixed(2).replace(".", ","); // 600 se lit 600,00
    if (!texte.includes(ecrit)) doutes.push({ sur: "montant", message: `Le montant ${ecrit} € (${objet}) n’apparaît pas dans le courrier.` });
  }
  return doutes;
}
