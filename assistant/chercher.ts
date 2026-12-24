// Cherche les passages des documents qui répondent à une question : par le sens, par les mots, ou les deux.
//   node --env-file=.env chercher.ts "<question>" [--adherent 18204] [-k 5]
//     [--mode sens|texte|hybride] [--reclasser]
import { parseArgs } from "node:util";

import { base } from "./base.ts";
import { fermerMcp } from "./mcp.ts";
import { CANDIDATS, MODES, chercher, type Formule, type Mode } from "./recherche.ts";
import { formuleDe } from "./si.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    adherent: { type: "string" }, // un numéro d’adhérent : sa formule filtre les passages
    k: { type: "string", short: "k", default: "5" }, // le nombre de passages rendus
    mode: { type: "string", default: "sens" }, // sens, texte ou hybride
    reclasser: { type: "boolean", default: false }, // 20 candidats, reclassés par le reranker
  },
});
const question = positionals.join(" ");
if (!question) throw new Error('Posez une question, entre guillemets : node --env-file=.env chercher.ts "…"');
const k = Number(values.k);
if (!Number.isInteger(k) || k < 1) throw new Error("-k : un nombre entier, 1 ou plus");
const mode = values.mode as Mode;
if (!MODES.includes(mode)) throw new Error(`--mode : ${MODES.join(", ")}`);

let formule: Formule | undefined;
if (values.adherent) {
  // Serveur arrêté, adhérent absent, contrat résilié : une phrase, pas une pile d’erreur.
  const contrat = await formuleDe(Number(values.adherent)).catch((erreur: Error) => {
    console.error(erreur.message);
    process.exit(1);
  });
  formule = contrat.code;
  console.log(`${contrat.adherent}, n° ${values.adherent} : formule ${contrat.nom}`);
}

const NOMS = { sens: "par le sens", texte: "par les mots (plein texte)", hybride: "hybride (sens et mots)" };
const reclassee = values.reclasser ? `, reclassée : ${k} gardés sur ${CANDIDATS}` : "";
console.log(`Recherche ${NOMS[mode]}${reclassee}`);
const resultats = await chercher(question, { k, formule, mode, reclasser: values.reclasser });

// Le score n’a pas la même échelle d’un mode à l’autre : il classe les passages d’une même recherche.
const decimales = mode === "hybride" && !values.reclasser ? 4 : 3;
const fr = (x: number) =>
  x.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
if (resultats.length === 0) console.log("Aucun passage.");
for (const [i, r] of resultats.entries()) {
  console.log(`${i + 1}. ${fr(r.score)}  ${r.contexte}${r.page === null ? "" : `, page ${r.page}`}`);
}
await Promise.all([base.end(), fermerMcp()]);
