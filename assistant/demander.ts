// Pose une question à l’assistant : la réponse s’écrit au fil de la génération, puis ce que le code a vérifié et
// les sources citées, lues en base.
//   node --env-file=.env demander.ts "<question>" [-k 5]                      les garanties, par la recherche seule
//   node --env-file=.env demander.ts --adherent 18204 "<question>" [--tours 5]   le dossier ouvert, avec les outils
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";

import { BadRequestError } from "openai";

import { PHRASES, repondreAvecOutils, TOURS_MAX } from "./agent.ts";
import { base } from "./base.ts";
import { consigneAssistant } from "./consigne.ts";
import { noterAppel, noterFin } from "./journal.ts";
import { fermerMcp } from "./mcp.ts";
import { type Contexte, lireOutils } from "./outils/index.ts";
import { ACCEPTES } from "./outils/orvanne.ts";
import { citations, PASSAGES, refus, repondre, REGLAGES, source } from "./repondre.ts";
import { dossierDe } from "./si.ts";

/** Arrête le programme sur un message clair, sans pile d’erreur. */
function arreter(message: string): never {
  console.error(message);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    adherent: { type: "string" }, // le dossier ouvert par le conseiller
    tours: { type: "string", default: String(TOURS_MAX) }, // le nombre de tours de la boucle, au plus
    k: { type: "string", short: "k", default: String(PASSAGES) }, // le nombre de passages, sans dossier ouvert
  },
});
const question = positionals.join(" ");
if (!question) arreter('Posez une question, entre guillemets : node --env-file=.env demander.ts "…"');
const ecrire = (bout: string) => process.stdout.write(bout);

/** Sous la réponse : ce que le code a vérifié, puis les sources, lues en base. */
function verifier(texte: string, passages: Contexte["passages"], remarques: string[] = []) {
  const { cites, inconnus } = citations(texte, passages.length);
  const phrase = refus(texte);
  if (phrase === "melee") remarques.push("Attention : la phrase fixe, suivie d’autre chose. À vérifier.");
  for (const n of inconnus) remarques.push(`Attention : [${n}] ne renvoie à aucun passage envoyé.`);
  if (phrase === "seule") remarques.push("Pas de réponse dans les passages trouvés : aucune source.");
  else if (passages.length && !cites.length) remarques.push("Attention : aucune source citée. À vérifier.");
  console.log(`\n\n${remarques.join("\n")}`.trimEnd());
  if (cites.length) console.log(`\nSources :\n${cites.map((n) => `[${n}] ${source(passages[n - 1])}`).join("\n")}`);
}

if (values.adherent) {
  const numero = Number(values.adherent);
  if (!Number.isInteger(numero)) arreter(`Ce n’est pas un numéro d’adhérent : ${values.adherent}.`);
  const ouvert = await dossierDe(numero).catch((erreur: Error) => arreter(erreur.message));
  console.log(`Dossier ouvert : ${ouvert.prenom} ${ouvert.nom}, n° ${numero}\n`);

  const outils = await lireOutils().catch((erreur: Error) => arreter(`Outils indisponibles : ${erreur.message}`));
  const contexte: Contexte = { dossierOuvert: numero, passages: [], signes: [] };
  const demande = randomUUID(); // relie les lignes du journal, sans rien dire du dossier
  let debutDeLigne = true;
  const { texte, arret, tours } = await repondreAvecOutils(
    [{ role: "system", content: consigneAssistant(numero, new Date()) }, { role: "user", content: question }],
    contexte,
    {
      outils,
      toursMax: Number(values.tours),
      ecrire: (bout) => { ecrire(bout); debutDeLigne = false; },
      // Une sortie de développement, pas un journal : le numéro d’adhérent s’y voit.
      suivre: (appel, tour) => {
        const provenance = ACCEPTES.includes(appel.nom) ? "MCP" : "local";
        console.log(`${debutDeLigne ? "" : "\n"}[tour ${tour.tour}, ${tour.invite} jetons] ${provenance} : ${appel.nom} ${appel.arguments} : ${appel.statut}, ${appel.ms} ms`);
        debutDeLigne = true;
      },
    },
  ).catch(async (erreur) => {
    await Promise.all([base.end(), fermerMcp()]);
    // Une requête refusée, par exemple une réflexion demandée à un modèle qui n’en a pas.
    if (erreur instanceof BadRequestError) arreter(`Le serveur refuse la requête : ${erreur.message}`);
    throw erreur;
  });
  for (const appel of tours.flatMap((t) => t.appels)) await noterAppel(demande, appel);
  await noterFin(demande, arret, tours);
  await Promise.all([base.end(), fermerMcp()]);
  if (arret !== "reponse") console.log(`\n${PHRASES[arret]}`);
  if (arret === "reponse") verifier(texte, contexte.passages);
  // Le code prévient le conseiller, que le modèle l’ait fait ou non.
  if (contexte.signes.length) console.log(`\nAttention : un courrier de cet adhérent ${contexte.signes.join(", ")}. Vérifiez la réponse dans le dossier, et faites relire le courrier par un gestionnaire.`);
  console.log(`\nFin : ${arret === "reponse" ? "le modèle a répondu" : `arrêt du code (${arret})`}, ${tours.length} tour${tours.length > 1 ? "s" : ""}.`);
  const total = (cle: "reponse" | "reflexion" | "ms") => tours.reduce((somme, t) => somme + t[cle], 0);
  console.log(`Modèle : ${total("reponse")} jetons écrits en ${(total("ms") / 1000).toFixed(1).replace(".", ",")} s ; réflexion : ${total("reflexion")} caractères.`);
} else {
  const reponse = await repondre(question, { k: Number(values.k), ecrire });
  await base.end();
  const coupee = reponse.fin === "length" ? [`Attention : réponse coupée à ${REGLAGES.max_completion_tokens} jetons.`] : [];
  verifier(reponse.texte, reponse.passages, coupee);
}
