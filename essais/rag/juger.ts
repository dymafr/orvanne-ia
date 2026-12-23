// Fait noter des réponses de l’assistant par un modèle juge, critère par critère, puis mesure son accord avec Malik.
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts                (les 40 réponses notées par Malik)
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts r03 r17        (seulement celles-ci, dans cet ordre)
//   JUGE_MODELE=… juger.ts --suite resultats/jugements-….json r10 r11   (ajoutées à une passe commencée : un lot de plus)
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../assistant/.env juger.ts resultats/passe-….json   (une passe)
// Le juge prend la place de Ministral sur la carte : il travaille en lot, quand personne n’attend de réponse.
import fs from "node:fs/promises";
import * as z from "zod";

import { client } from "../../assistant/client.ts";
import { source } from "../../assistant/repondre.ts";
import { type Jugement, type NoteDeMalik, type Passe, afficherAccord } from "./afficher.ts";
import { CONSIGNE_JUGE, CRITERES, NOMS, Note, type Reponses, verdict } from "./grille.ts";

const juge = process.env.JUGE_MODELE;
if (!juge) throw new Error("Variable JUGE_MODELE absente : le nom du modèle juge");

const ici = (chemin: string) => new URL(chemin, import.meta.url);
const notes: NoteDeMalik[] = JSON.parse(await fs.readFile(ici("notes-de-reference.json"), "utf8"));

// Les réponses à juger : celles notées par Malik (toutes, ou celles qu’on nomme), ou toutes celles d’une passe.
type AJuger = { cle: string; origine: string; question: string; passages: string[]; reponse: string };
const args = process.argv.slice(2);
const iSuite = args.indexOf("--suite");
const suite = iSuite >= 0 ? args.splice(iSuite, 2)[1] : null; // la passe que ce lot complète
let aJuger: AJuger[] = notes;
if (args[0]?.endsWith(".json")) {
  const passe: Passe = JSON.parse(await fs.readFile(args[0], "utf8"));
  const { questions } = JSON.parse(await fs.readFile(ici("questions.json"), "utf8"));
  const libelles = new Map<string, string>(questions.map((q: { id: string; question: string }) => [q.id, q.question]));
  aJuger = passe.lignes.map((l) => ({
    cle: l.id,
    origine: "assistant",
    question: libelles.get(l.id)!,
    passages: l.envoyes.map((p, i) => `[${i + 1}] ${source(p)}\n${p.texte}`), // tels que l’assistant les a reçus
    reponse: l.reponse,
  }));
} else if (args.length) {
  aJuger = args.map((cle) => {
    const n = notes.find((x) => x.cle === cle);
    if (!n) throw new Error(`${cle} : absente de notes-de-reference.json`);
    return n;
  });
}

const FORMAT_NOTE = { type: "json_schema", json_schema: { name: "note", strict: true, schema: z.toJSONSchema(Note) } } as const;

const jugements: Jugement[] = [];
for (const r of aJuger) {
  const debut = performance.now();
  const reponse = await client.chat.completions.create(
    {
      model: juge,
      reasoning_effort: "none",
      temperature: 0,
      max_completion_tokens: 800, // trois raisons courtes : 100 à 300 jetons
      response_format: FORMAT_NOTE,
      messages: [
        { role: "system", content: CONSIGNE_JUGE },
        {
          role: "user",
          content: `Passages envoyés :\n"""\n${r.passages.join("\n\n")}\n"""\n\nQuestion : ${r.question}\n\nRéponse à évaluer :\n"""\n${r.reponse}\n"""`,
        },
      ],
    },
    { timeout: 300_000 }, // le juge déborde sur le processeur : il est plus lent
  );
  const duree = performance.now() - debut;
  const lu = Note.safeParse(JSON.parse(reponse.choices[0]?.message.content ?? "null"));
  const reponses = lu.success ? (Object.fromEntries(NOMS.map((c) => [c, lu.data[c].reponse])) as Reponses) : null;
  jugements.push({ cle: r.cle, note: lu.success ? lu.data : null, reponses, duree });
  const non = reponses ? NOMS.filter((c) => reponses[c] === "non") : [];
  const avis = reponses ? `${verdict(reponses)}${non.length ? ` (${non.join(", ")})` : ""}` : "note invalide";
  console.log(`${r.cle} ${r.origine.padEnd(17)} ${avis.padEnd(37)} ${(duree / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`);
}

// Chaque passe du juge se garde : un juge se mesure deux fois avant qu’on s’y fie.
await fs.mkdir(ici("resultats/"), { recursive: true });
const maintenant = new Date(); // heure locale du poste : 20261218-1403
const deux = (n: number) => String(n).padStart(2, "0");
const horodatage = `${maintenant.getFullYear()}${deux(maintenant.getMonth() + 1)}${deux(maintenant.getDate())}-${deux(maintenant.getHours())}${deux(maintenant.getMinutes())}`;
const fichier = suite ?? `resultats/jugements-${juge.replace(/[:/]/g, "_")}-${horodatage}.json`;
const sourceJugee = args[0]?.endsWith(".json") ? args[0] : "notes-de-reference.json";
// Avec --suite, les jugements de ce lot s’ajoutent à ceux de la passe commencée, avec le même juge.
const garde = suite ? JSON.parse(await fs.readFile(suite, "utf8")) : { juge, date: maintenant.toISOString(), source: sourceJugee, grille: CRITERES, jugements: [] };
if (garde.juge !== juge || garde.source !== sourceJugee) throw new Error(`${suite} : un autre juge, ou d’autres réponses`);
garde.jugements.push(...jugements);
await fs.writeFile(suite ?? ici(fichier), JSON.stringify(garde, null, 2));

// L’accord n’a de sens que sur toutes les réponses notées : sans argument, ou au dernier lot d’une passe.
const jugees = new Set(garde.jugements.map((j: Jugement) => j.cle));
if (sourceJugee === "notes-de-reference.json" && notes.every((n) => jugees.has(n.cle))) afficherAccord(garde.jugements, notes);
console.log(`\nJugements : ${fichier}`);
