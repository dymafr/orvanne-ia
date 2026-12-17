// La similarité cosinus entre le vecteur du premier fichier et celui de chacun des suivants.
// Chaque fichier contient un vecteur en JSON : la sortie d’ollama run pour un modèle d’embedding.
//   node cosinus.ts vecteurs/question.json vecteurs/lunettes.json vecteurs/chambre.json
import { readFileSync } from "node:fs";

/** La norme d’un vecteur : sa longueur, la racine carrée de la somme des carrés. */
function norme(v: number[]): number {
  let somme = 0;
  for (const x of v) somme += x * x;
  return Math.sqrt(somme);
}

/** La similarité cosinus : le cosinus de l’angle entre deux vecteurs, de -1 à 1. */
function cosinus(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error(`Dimensions différentes : ${a.length} et ${b.length}`);
  let produit = 0;
  for (let i = 0; i < a.length; i++) produit += a[i] * b[i];
  return produit / (norme(a) * norme(b));
}

const lire = (fichier: string): number[] => JSON.parse(readFileSync(fichier, "utf8"));
const afficher = (x: number) => x.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const [premier, ...autres] = process.argv.slice(2);
const reference = lire(premier);
console.log(`${premier} : ${reference.length} dimensions, norme ${afficher(norme(reference))}`);
for (const fichier of autres) {
  console.log(`  ${fichier} : similarité ${afficher(cosinus(reference, lire(fichier)))}`);
}
