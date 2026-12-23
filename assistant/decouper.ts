// Découper un document d’Orvanne en passages, en suivant sa structure : un article des conditions
// générales, une ligne de tableau, un document pratique. Au-delà de TAILLE_MAX, on recoupe par phrases.
import type { Document, Ligne } from "./lire.ts";

/** La taille maximale d’un passage, en caractères : cinq passages tiennent largement dans l’invite. */
export const TAILLE_MAX = 800;
/** Le nombre de phrases répétées au début du passage suivant, pour ne pas couper une règle en deux. */
export const CHEVAUCHEMENT = 1;

export type Passage = { ordre: number; page: number | null; contexte: string; texte: string };

// Une phrase finit par . ; ! ou ?, suivi d’une espace puis d’une majuscule, d’un chiffre ou d’un guillemet.
const phrases = (texte: string) => texte.split(/(?<=[.;!?])\s+(?=[A-ZÀ-ÖØ-Þ«(\d-])/u);

/** Les phrases regroupées en morceaux de TAILLE_MAX caractères au plus ; une phrase trop longue reste seule. */
function recouper(texte: string): string[] {
  const morceaux: string[] = [];
  let courant: string[] = [];
  for (const phrase of phrases(texte)) {
    if (courant.length && [...courant, phrase].join(" ").length > TAILLE_MAX) {
      morceaux.push(courant.join(" "));
      courant = courant.slice(courant.length - CHEVAUCHEMENT);
      if ([...courant, phrase].join(" ").length > TAILLE_MAX) courant = []; // sans déborder
    }
    courant.push(phrase);
  }
  return courant.length ? [...morceaux, courant.join(" ")] : morceaux;
}

export function decouper(document: Document): Passage[] {
  const passages: Passage[] = [];
  const garder = (contexte: string, texte: string, page: number | null) =>
    passages.push({ ordre: passages.length + 1, page, contexte, texte });
  // Des lignes recoupées par phrases ; la page d’un passage est celle de la ligne où il commence.
  const recouperLignes = (contexte: string, lignes: Ligne[]) => {
    const texte = lignes.map((ligne) => ligne.texte).join(" ");
    let debut = 0;
    for (const morceau of recouper(texte)) {
      debut = texte.indexOf(morceau, debut);
      let fin = 0;
      const ligne = lignes.find((l) => (fin += l.texte.length + 1) > debut);
      garder(contexte, morceau, ligne?.page ?? null);
    }
  };
  if (document.type === "conditions-generales") {
    const articles: { titre: string; lignes: Ligne[] }[] = [];
    for (const ligne of document.lignes) {
      const titre = ligne.texte.match(/^Article \d+ – .+$/)?.[0].replace("Article", "article");
      if (titre) articles.push({ titre, lignes: [] });
      else articles.at(-1)?.lignes.push(ligne); // avant l’article 1 : la couverture, écartée
    }
    for (const article of articles) recouperLignes(`${document.titre}, ${article.titre}`, article.lignes);
  } else if (document.type === "tableau-des-garanties") {
    let categorie = "";
    const horsTableau: Ligne[] = [];
    for (const ligne of document.lignes) {
      const [acte, remboursement, conditions] = ligne.texte.split("|").slice(1, -1).map((c) => c.trim());
      if (!ligne.texte.startsWith("|")) horsTableau.push(ligne);
      else if (acte.startsWith("**")) categorie = acte.replaceAll("**", "");
      else if (acte !== "Acte" && acte !== "---") {
        // Une ligne d’acte reste entière, et garde les noms de ses colonnes.
        const texte = `Acte : ${acte}. Remboursement Orvanne : ${remboursement}. Conditions : ${conditions}`;
        garder(`${document.titre}, ${categorie}`, texte, null);
      }
    }
    recouperLignes(document.titre, horsTableau);
  } else recouperLignes(document.titre, document.lignes);
  return passages;
}
