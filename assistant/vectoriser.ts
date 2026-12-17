// Vectorise toutes les fiches de garanties, par lots, et vérifie les vecteurs.
// Rien n’est stocké : le programme affiche ce qu’il a calculé.
//   node --env-file=.env vectoriser.ts
import { modeleEmbedding } from "./client.ts";
import { DIMENSION, TAILLE_DU_LOT, pourFiche, vectoriser } from "./embeddings.ts";
import { lireFiches } from "./fiches.ts";

const fiches = lireFiches();
const communes = fiches.filter((fiche) => fiche.formule === null).length;
const lots = Math.ceil(fiches.length / TAILLE_DU_LOT);
console.log(`${fiches.length} fiches : ${fiches.length - communes} garanties, ${communes} communes`);
console.log(`${modeleEmbedding}, ${lots} lots de ${TAILLE_DU_LOT} au plus`);

const debut = performance.now();
const vecteurs = await vectoriser(fiches.map(pourFiche));
const secondes = (performance.now() - debut) / 1000;

const norme = (v: number[]) => Math.sqrt(v.reduce((somme, x) => somme + x * x, 0));
const normes = vecteurs.map(norme);
const fr = (x: number, decimales: number) => x.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
console.log(`${vecteurs.length} vecteurs de ${DIMENSION} valeurs en ${fr(secondes, 2)} s`);
console.log(`Normes : de ${fr(Math.min(...normes), 6)} à ${fr(Math.max(...normes), 6)}`);
