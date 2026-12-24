// Mesure le filet sur des phrases inventées : ce qu’il trouve, ce qu’il rate, ses fausses alertes.
//   docker compose run --rm filet-mesure
import { readFile } from "node:fs/promises";

type Phrase = { id: string; texte: string; attendu: Record<string, string[]> };
type Trouvaille = { entity_type: string; start: number; end: number };

const TYPES = ["PERSON", "EMAIL_ADDRESS", "PHONE_NUMBER", "FR_NIR", "IBAN_CODE", "CREDIT_CARD"];
const phrases: Phrase[] = JSON.parse(await readFile(new URL("phrases.json", import.meta.url), "utf8"));
const bilan = { trouvés: 0, ratés: 0, "fausses alertes": 0 };

for (const { id, texte, attendu } of phrases) {
  const reponse = await fetch("http://filet-analyse:3000/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: texte, language: "fr", entities: TYPES }),
  });
  if (!reponse.ok) throw new Error(`Analyseur : ${reponse.status} ${await reponse.text()}`);
  const vus = ((await reponse.json()) as Trouvaille[]).map((t) => ({ type: t.entity_type, texte: texte.slice(t.start, t.end) }));

  for (const [type, valeurs] of Object.entries(attendu)) {
    for (const valeur of valeurs) {
      const rang = vus.findIndex((vu) => vu.type === type && vu.texte.includes(valeur));
      bilan[rang < 0 ? "ratés" : "trouvés"]++;
      console.log(`${rang < 0 ? "RATÉ  " : "trouvé"}  ${type.padEnd(13)}  ${valeur}`);
      if (rang >= 0) vus.splice(rang, 1);
    }
  }
  for (const vu of vus) {
    bilan["fausses alertes"]++;
    console.log(`FAUSSE  ${vu.type.padEnd(13)}  ${vu.texte}  (${id})`);
  }
}

console.log(`\n${Object.entries(bilan).map(([nom, n]) => `${nom} : ${n}`).join(", ")} ; ${phrases.length} phrases`);
