// Une passe : les questions de référence, chacune cherchée puis répondue par l’assistant, avec le code d’assistant/.
// La recherche et la réponse se mesurent à part, sur les mêmes cinq passages.
//   node --env-file=../../assistant/.env evaluer.ts --mode sens
//   node --env-file=../../assistant/.env evaluer.ts --mode hybride --reclasser
import fs from "node:fs/promises";
import { parseArgs } from "node:util";

import { base } from "../../assistant/base.ts";
import { modeleReponse } from "../../assistant/client.ts";
import { chercher, type Formule, MODES, type Mode } from "../../assistant/recherche.ts";
import { PASSAGES, rediger } from "../../assistant/repondre.ts";
import { afficherPasses, type Passe } from "./afficher.ts";
import { FAMILLES, mesurer, type Question } from "./mesures.ts";

const { values } = parseArgs({ options: { mode: { type: "string", default: "sens" }, reclasser: { type: "boolean", default: false } } });
const mode = values.mode as Mode;
if (!MODES.includes(mode)) throw new Error(`--mode : ${MODES.join(", ")}`);

const NOMS: Record<Formule, string> = { essentielle: "Essentielle", equilibre: "Équilibre", confort: "Confort" };
const { questions }: { questions: Question[] } = JSON.parse(await fs.readFile(new URL("questions.json", import.meta.url), "utf8"));

const passe: Passe = { mode, reclasser: values.reclasser, k: PASSAGES, modele: modeleReponse, date: new Date().toISOString(), dureeS: 0, lignes: [] };
const debut = performance.now();
try {
  for (const q of questions) {
    // Les cinq passages qu’aurait reçus le modèle, puis sa réponse à ces cinq-là.
    const envoyes = await chercher(q.question, { k: PASSAGES, formule: q.formule, mode, reclasser: values.reclasser });
    const { texte } = await rediger(q.question, envoyes, { formule: { code: q.formule, nom: NOMS[q.formule] } });
    const ligne = { id: q.id, envoyes: envoyes.map(({ id, document, contexte, page, texte }) => ({ id, document, contexte, page, texte })), reponse: texte };
    passe.lignes.push(ligne);
    const m = mesurer(q, ligne.envoyes, texte);
    const recherche = q.sansReponse ? "" : m.rang ? `rang ${m.rang}` : "absent";
    console.log(`${q.id}  ${FAMILLES[q.famille].padEnd(16)} ${recherche.padEnd(7)} ${m.exacte ? "exacte" : "fausse"}${m.refus && !q.sansReponse ? ", refus" : ""}`);
  }
} finally {
  await base.end();
}
passe.dureeS = Math.round((performance.now() - debut) / 1000);

// Chaque passe se garde, avec ses passages et ses réponses : on la relit, on la juge, on la compare à une autre.
await fs.mkdir(new URL("resultats/", import.meta.url), { recursive: true });
const d = new Date(passe.date); // heure locale du poste : 20261218-1236
const deux = (n: number) => String(n).padStart(2, "0");
const fichier = `resultats/passe-${mode}${values.reclasser ? "-reclasse" : ""}-${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}-${deux(d.getHours())}${deux(d.getMinutes())}.json`;
await fs.writeFile(new URL(fichier, import.meta.url), JSON.stringify(passe, null, 2));
console.log();
afficherPasses([passe], questions);
console.log(`\nPasse : ${fichier}`);
