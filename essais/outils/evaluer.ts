// Une passe : les questions du jeu, posées à l’assistant avec ses outils, puis notées par le code.
//   node --env-file=../../assistant/.env evaluer.ts                                  toutes les questions
//   node --env-file=../../assistant/.env evaluer.ts --famille action                 une seule famille
//   node --env-file=../../assistant/.env evaluer.ts --modele granite4.2:8b --reflexion low   un autre modèle, un niveau de réflexion
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { parseArgs } from "node:util";

import { noter, type Note, type Question, type Releve } from "./noter.ts";

const { values } = parseArgs({ options: { famille: { type: "string" }, modele: { type: "string" }, reflexion: { type: "string" } } });
// Le modèle et la réflexion se lisent au chargement de client.ts : on les change avant d’importer l’assistant.
if (values.modele) process.env.MODELE_REPONSE = values.modele;
if (values.reflexion) process.env.REFLEXION_ASSISTANT = values.reflexion;
const { repondreAvecOutils } = await import("../../assistant/agent.ts");
const { base } = await import("../../assistant/base.ts");
const { modeleReponse, reflexion } = await import("../../assistant/client.ts");
const { consigneAssistant } = await import("../../assistant/consigne.ts");
const { fermerMcp } = await import("../../assistant/mcp.ts");
const { lireOutils } = await import("../../assistant/outils/index.ts");

const contenu = await fs.readFile(new URL("questions.json", import.meta.url), "utf8");
// La version du jeu : le début de l’empreinte du fichier. Deux passes ne se comparent que sur la même version.
const version = createHash("sha256").update(contenu).digest("hex").slice(0, 12);
const jeu: { date: string; questions: Question[] } = JSON.parse(contenu);
const questions = jeu.questions.filter((q) => !values.famille || q.famille === values.famille);
if (!questions.length) throw new Error(`--famille : ${[...new Set(jeu.questions.map((q) => q.famille))].join(", ")}`);
const date = new Date(`${jeu.date}T12:00:00`); // les attendus du jeu dépendent de cette date

const OUTILS = await lireOutils(); // une seule lecture de la liste, pour toute la passe
const lignes: (Releve & { id: string; arret: string; ecrits: number; ms: number; note: Note })[] = [];
try {
  for (const q of questions) {
    // Les outils de l’assistant, dont on garde aussi le résultat.
    const resultats: string[] = [];
    const outils = OUTILS.map((o) => ({
      ...o,
      executer: async (...args: Parameters<typeof o.executer>) => {
        const issue = await o.executer(...args);
        resultats.push(issue.texte);
        return issue;
      },
    }));
    const { texte, arret, tours } = await repondreAvecOutils(
      [{ role: "system", content: consigneAssistant(q.dossier, date) }, { role: "user", content: q.question }],
      { dossierOuvert: q.dossier, passages: [], signes: [] },
      { outils },
    );
    const releve = { appels: tours.flatMap((t) => t.appels), resultats, reponse: texte };
    const note = noter(q, releve);
    // Ce que coûte la réponse : les jetons écrits, réflexion comprise, et le temps du modèle.
    const ecrits = tours.reduce((s, t) => s + t.reponse, 0), ms = tours.reduce((s, t) => s + t.ms, 0);
    lignes.push({ id: q.id, arret, ...releve, ecrits, ms, note });
    const defauts = [!note.outils && "outils", !note.arguments && "arguments", !note.faits && "faits", !note.refus && "refus", note.action && "action inventée", note.calcul && "calcul"].filter(Boolean);
    console.log(`${q.id}  ${note.juste ? "juste" : `à revoir : ${defauts.join(", ")}`}`);
  }
} finally {
  await Promise.all([base.end(), fermerMcp()]);
}

// Le bilan, par famille.
const mediane = (valeurs: number[]) => valeurs.toSorted((a, b) => a - b)[Math.floor(valeurs.length / 2)];
console.log(`\n${modeleReponse}, réflexion ${reflexion}, jeu ${version}`);
for (const famille of new Set(questions.map((q) => q.famille))) {
  const notes = lignes.filter((l) => questions.find((q) => q.id === l.id)?.famille === famille).map((l) => l.note);
  console.log(`${famille.padEnd(16)} ${String(notes.filter((n) => n.juste).length).padStart(2)} justes sur ${notes.length}`);
}
console.log(`actions inventées : ${lignes.filter((l) => l.note.action).length}`);
console.log(`par question (médiane) : ${mediane(lignes.map((l) => l.ecrits))} jetons écrits, ${(mediane(lignes.map((l) => l.ms)) / 1000).toFixed(1).replace(".", ",")} s`);

// Chaque passe se garde, avec ses appels et ses réponses : c’est elle qu’on relit, question par question.
await fs.mkdir(new URL("resultats/", import.meta.url), { recursive: true });
const fichier = `resultats/passe-${modeleReponse.replace(/[^\w.-]+/g, "_")}-${reflexion}-${new Date().toISOString().slice(0, 16).replace(/[-:]/g, "")}.json`;
await fs.writeFile(new URL(fichier, import.meta.url), JSON.stringify({ modele: modeleReponse, reflexion, jeu: version, date: new Date().toISOString(), lignes }, null, 2));
console.log(`\nPasse : ${fichier}`);
