// La règle de passage : les motifs pour lesquels un gestionnaire relit une fiche. Aucun motif : la fiche est acceptée.
// Choisie sur le jeu d’essai : les signaux gardés attrapent des fiches fausses sans trop de fiches justes. La
// confiance annoncée par le modèle n’en attrape presque aucune, la catégorie aucune : elles n’y sont pas.
// La règle n’attrape qu’une partie des fiches fausses ; ce qui passe se mesure sur un échantillon.
import type { Doute } from "./controle.ts";
import type { Fiche } from "./fiche.ts";

/** Les motifs de relecture, en codes : ils vont en base et dans les comptes, jamais un texte du courrier. */
export type Motif = "fiche-invalide" | "doute" | "sans-temoin" | "sans-numero" | "echantillon"; // echantillon : tiré par le rapport du matin

/** Les motifs d’une fiche bien formée. Une fiche invalide n’arrive pas ici : son motif est « fiche-invalide ». */
export function motifsDeRelecture(fiche: Fiche, doutes: Doute[]): Motif[] {
  const motifs: Motif[] = [];
  // Une image n’a pas de texte où vérifier les numéros et les montants : relue d’office.
  if (doutes.some((d) => d.sur === "temoin")) motifs.push("sans-temoin");
  // Un numéro ou un montant que le contrôle ne retrouve pas dans le courrier.
  if (doutes.some((d) => d.sur !== "temoin")) motifs.push("doute");
  // Sans numéro d’adhérent, la fiche ne se rattache à aucun dossier.
  if (fiche.numero === null) motifs.push("sans-numero");
  return motifs;
}
