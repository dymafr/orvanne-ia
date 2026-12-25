// Compte les cases vides d’un cas d’usage : node verifier.ts [dossier]
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const dossier = process.argv[2] ?? import.meta.dirname;
const CONSEILLES = 50;

/** Les titres sans réponse et les exemples sans réponse attendue, avec leur ligne. */
function lire(texte: string) {
  const vides: string[] = [];
  let exemples = 0;
  let attente = ""; // le titre qui n’a pas encore de réponse
  for (const [i, ligne] of texte.split(/\r?\n/).entries()) {
    if (ligne.startsWith("## ")) {
      if (attente) vides.push(attente);
      attente = `ligne ${i + 1} : ${ligne.slice(3)}`;
    } else if (/^\| *\d+ *\|/.test(ligne)) {
      const [, numero, entree, attendu] = ligne.split("|").map((c) => c.trim());
      exemples += 1;
      if (!entree || !attendu) vides.push(`ligne ${i + 1} : exemple ${numero}, réponse attendue`);
      attente = "";
    } else if (ligne.trim() && !/^[>|]/.test(ligne)) {
      attente = ""; // ni une question, ni l’en-tête d’un tableau : une réponse
    }
  }
  if (attente) vides.push(attente);
  return { vides, exemples };
}

let total = 0;
for (const fichier of ["fiche.md", "jeu-d-essai.md", "plan.md"]) {
  const chemin = path.join(dossier, fichier);
  const { vides, exemples } = existsSync(chemin)
    ? lire(readFileSync(chemin, "utf8"))
    : { vides: ["fichier absent"], exemples: 0 };
  total += vides.length;
  const suite = exemples ? `, ${exemples} exemples sur ${CONSEILLES} conseillés` : "";
  console.log(`${fichier} : ${vides.length || "aucune"} case${vides.length > 1 ? "s" : ""} vide${vides.length > 1 ? "s" : ""}${suite}`);
  for (const vide of vides) console.log(`  ${vide}`);
}
console.log(total ? `\nÀ remplir avant l’essai : ${total}` : "\nTout est rempli. Relisez, puis faites signer.");
if (total) process.exitCode = 1;
