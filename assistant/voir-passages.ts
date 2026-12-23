// Affiche les passages d’un document, sans rien vectoriser ni ranger en base.
//   node voir-passages.ts <document>           la liste des passages
//   node voir-passages.ts <document> 18 19     ces passages, en entier
import { CHEVAUCHEMENT, TAILLE_MAX, decouper } from "./decouper.ts";
import { lireDocument } from "./lire.ts";

const [fichier, ...numeros] = process.argv.slice(2);
if (!fichier) throw new Error("Donnez un document : node voir-passages.ts ../documents/…");
const document = await lireDocument(fichier);
const passages = decouper(document);

const s = passages.length > 1 ? "s" : "";
console.log(`${document.titre} : ${passages.length} passage${s} (${TAILLE_MAX} caractères au plus, ` +
  `chevauchement : ${CHEVAUCHEMENT} phrase)`);
if (numeros.length === 0) {
  for (const { ordre, page, contexte, texte } of passages) {
    const ou = contexte === document.titre ? "" : ` : ${contexte.slice(document.titre.length + 2)}`;
    console.log(`${ordre}. ${page ? `page ${page}, ` : ""}${texte.length} caractères${ou}`);
  }
}
for (const n of numeros) {
  const passage = passages[Number(n) - 1];
  if (!passage) throw new Error(`Pas de passage ${n} : de 1 à ${passages.length}`);
  const page = passage.page ? `, page ${passage.page}` : "";
  console.log(`\n[${passage.ordre}] ${passage.contexte}${page}\n${passage.texte}`);
}
