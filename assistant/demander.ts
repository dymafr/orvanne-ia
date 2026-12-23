// Pose une question à l’assistant : la réponse s’écrit au fil de la génération, puis ce que le code a vérifié et
// les sources citées, lues en base.
//   node --env-file=.env demander.ts "<question>" [--adherent 18204] [-k 5]
import { parseArgs } from "node:util";

import { base } from "./base.ts";
import { PASSAGES, REGLAGES, type FormuleDuContrat, repondre, source } from "./repondre.ts";
import { formuleDe } from "./si.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    adherent: { type: "string" }, // un numéro d’adhérent : sa formule filtre les passages
    k: { type: "string", short: "k", default: String(PASSAGES) }, // le nombre de passages envoyés au modèle
  },
});
const question = positionals.join(" ");
if (!question) throw new Error('Posez une question, entre guillemets : node --env-file=.env demander.ts "…"');

let formule: FormuleDuContrat | undefined;
if (values.adherent) {
  const contrat = await formuleDe(Number(values.adherent));
  formule = contrat;
  console.log(`${contrat.adherent}, n° ${values.adherent} : formule ${contrat.nom}\n`);
}

const reponse = await repondre(question, { formule, k: Number(values.k), ecrire: (bout) => process.stdout.write(bout) });
await base.end();

// Sous la réponse : ce que le code a vérifié, puis les sources.
const remarques: string[] = [];
if (reponse.fin === "length") remarques.push(`Attention : réponse coupée à ${REGLAGES.max_completion_tokens} jetons.`);
if (reponse.refus === "melee") remarques.push("Attention : la phrase fixe, suivie d’autre chose. À vérifier.");
for (const n of reponse.inconnus) remarques.push(`Attention : [${n}] ne renvoie à aucun passage envoyé.`);
if (reponse.refus === "seule") remarques.push("Pas de réponse dans les passages trouvés : aucune source.");
else if (reponse.cites.length === 0) remarques.push("Attention : aucune source citée. À vérifier.");
console.log(`\n\n${remarques.join("\n")}`.trimEnd());
if (reponse.cites.length) console.log(`\nSources :\n${reponse.cites.map((n) => `[${n}] ${source(reponse.passages[n - 1])}`).join("\n")}`);
