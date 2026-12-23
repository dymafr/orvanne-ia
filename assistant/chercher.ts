// Cherche les passages des documents les plus proches d’une question.
//   node --env-file=.env chercher.ts "<question>" [--adherent 18204] [-k 5]
import { parseArgs } from "node:util";

import { base } from "./base.ts";
import { chercher, type Formule } from "./recherche.ts";
import { formuleDe } from "./si.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    adherent: { type: "string" }, // un numéro d’adhérent : sa formule filtre les passages
    k: { type: "string", short: "k", default: "5" }, // le nombre de passages rendus
  },
});
const question = positionals.join(" ");
if (!question) throw new Error('Posez une question, entre guillemets : node --env-file=.env chercher.ts "…"');
const k = Number(values.k);
if (!Number.isInteger(k) || k < 1) throw new Error("-k : un nombre entier, 1 ou plus");

let formule: Formule | undefined;
if (values.adherent) {
  const contrat = await formuleDe(Number(values.adherent));
  formule = contrat.code;
  console.log(`${contrat.adherent}, n° ${values.adherent} : formule ${contrat.nom}`);
}

const resultats = await chercher(question, { k, formule });
const fr = (x: number) => x.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
for (const [i, r] of resultats.entries()) {
  console.log(`${i + 1}. ${fr(r.similarite)}  ${r.contexte}${r.page === null ? "" : `, page ${r.page}`}`);
}
await base.end();
