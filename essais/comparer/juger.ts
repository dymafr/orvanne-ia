// Fait noter des résumés par un modèle juge, critère par critère, puis mesure son accord avec les notes d’Inès.
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../courriers/.env juger.ts        (les résumés notés par Inès)
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../courriers/.env juger.ts 5      (les cinq premiers)
//   JUGE_MODELE=gemma4:12b-it-qat node --env-file=../../courriers/.env juger.ts tout   (tous les résumés de resultats/)
import fs from "node:fs/promises";
import * as z from "zod";

import { client } from "../../courriers/client.ts";
import { expliquer } from "../../courriers/erreurs.ts";
import { afficherAccord, type Jugement, notesHumaines, type Resume } from "./accord.ts";
import { CONSIGNE_JUGE, CRITERES, NOMS, Note, type Reponses, verdict } from "./grille.ts";
import { chargerJeu } from "./jeu.ts";

const juge = process.env.JUGE_MODELE;
if (!juge) throw new Error("Variable JUGE_MODELE absente : le nom du modèle juge");

const ici = (chemin: string) => new URL(chemin, import.meta.url);
const humains = await notesHumaines();

// Les résumés à juger : ceux notés par Inès, ou tous ceux des fichiers resultats/resumes-*.json.
let aJuger: Resume[] = humains;
if (process.argv[2] === "tout") {
  const fichiers = (await fs.readdir(ici("resultats/"))).filter((f) => f.startsWith("resumes-"));
  aJuger = (await Promise.all(fichiers.map(async (f) => JSON.parse(await fs.readFile(ici(`resultats/${f}`), "utf8"))))).flat();
} else if (process.argv[2]) aJuger = humains.slice(0, Number(process.argv[2]));

const textes = new Map((await chargerJeu()).map((e) => [e.nom, e.texte]));
const FORMAT_NOTE = { type: "json_schema", json_schema: { name: "note", strict: true, schema: z.toJSONSchema(Note) } } as const;

try {
  const jugements: Jugement[] = [];
  for (const r of aJuger) {
    const debut = performance.now();
    const reponse = await client.chat.completions.create(
      {
        model: juge,
        reasoning_effort: "none",
        temperature: 0,
        max_completion_tokens: 800, // six raisons courtes : 300 à 400 jetons
        response_format: FORMAT_NOTE,
        messages: [
          { role: "system", content: CONSIGNE_JUGE },
          { role: "user", content: `Courrier :\n"""\n${textes.get(r.courrier)}"""\n\nRésumé à évaluer :\n"""\n${r.resume}\n"""` },
        ],
      },
      { timeout: 300_000 }, // le juge déborde sur le processeur : il est plus lent
    );
    const duree = performance.now() - debut;
    const lu = Note.safeParse(JSON.parse(reponse.choices[0]?.message.content ?? "null"));
    const reponses = lu.success ? (Object.fromEntries(NOMS.map((c) => [c, lu.data[c].reponse])) as Reponses) : null;
    jugements.push({ ...r, note: lu.success ? lu.data : null, reponses, duree });
    const non = reponses ? NOMS.filter((c) => reponses[c] === "non") : [];
    const avis = reponses ? `${verdict(reponses)}${non.length ? ` (${non.join(", ")})` : ""}` : "note invalide";
    console.log(`${`${r.courrier.slice(0, 2)} ${r.modele}`.padEnd(24)} ${avis.padEnd(40)} ${(duree / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`);
  }

  // Chaque passage se garde : un juge se mesure deux fois avant qu’on s’y fie.
  await fs.mkdir(ici("resultats/"), { recursive: true });
  const maintenant = new Date(); // heure locale du poste : 20261211-1442
  const deux = (n: number) => String(n).padStart(2, "0");
  const horodatage = `${maintenant.getFullYear()}${deux(maintenant.getMonth() + 1)}${deux(maintenant.getDate())}-${deux(maintenant.getHours())}${deux(maintenant.getMinutes())}`;
  const fichier = `resultats/jugements-${juge.replace(/[:/]/g, "_")}-${horodatage}.json`;
  await fs.writeFile(ici(fichier), JSON.stringify({ juge, date: maintenant.toISOString(), grille: CRITERES, jugements }, null, 2));

  if (!process.argv[2]) afficherAccord(jugements, humains); // l’accord n’a de sens que sur tous les résumés notés
  console.log(`\nJugements : ${fichier}`);
} catch (erreur) {
  console.error(expliquer(erreur));
  process.exitCode = 1;
}
