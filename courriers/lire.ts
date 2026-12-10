// Lit un courrier d’adhérent et demande au modèle ce qu’il demande.
import fs from "node:fs/promises";

import { client, modele } from "./client.ts";

const fichier = process.argv[2] ?? "exemples/anne-laurent-lunettes.txt";
const courrier = await fs.readFile(fichier, "utf8");
const question = `En une phrase : que demande ce courrier ?\n\n${courrier}`;

const reponse = await client.chat.completions.create({
  model: modele,
  reasoning_effort: "none", // Granite répond sans réfléchir d’abord
  messages: [{ role: "user", content: question }],
});

console.log(reponse.choices[0].message.content);
