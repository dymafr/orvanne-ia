// Fait résumer chaque courrier du jeu d’essai pour le gestionnaire, par le modèle de COURRIERS_MODELE.
//   node --env-file=../../courriers/.env resumer.ts [nombre]
import fs from "node:fs/promises";

import { chauffer, client, modele } from "../../courriers/client.ts";
import { expliquer } from "../../courriers/erreurs.ts";
import { chargerJeu } from "./jeu.ts";

export const CONSIGNE_RESUME = `Tu lis les courriers des adhérents d’Orvanne, une mutuelle santé.
Résume le courrier en une ou deux phrases, pour le gestionnaire qui le traitera :
ce que demande l’adhérent, les montants et les dates utiles, les pièces jointes ou leur absence.
N’invente rien. Ne donne ni avis ni conseil.`;

const jeu = await chargerJeu();
const choisis = jeu.slice(0, Number(process.argv[2] ?? jeu.length));

try {
  await chauffer(new AbortController().signal);
  const resumes = [];
  for (const exemple of choisis) {
    const reponse = await client.chat.completions.create({
      model: modele,
      reasoning_effort: "none",
      temperature: 0,
      max_completion_tokens: 200, // une ou deux phrases
      messages: [
        { role: "system", content: CONSIGNE_RESUME },
        { role: "user", content: exemple.texte },
      ],
    });
    const resume = reponse.choices[0]?.message.content?.trim() ?? "";
    resumes.push({ courrier: exemple.nom, modele, resume });
    console.log(`${exemple.nom}\n  ${resume}\n`);
  }
  await fs.mkdir(new URL("resultats/", import.meta.url), { recursive: true });
  const fichier = `resultats/resumes-${modele.replace(/[:/]/g, "_")}.json`;
  await fs.writeFile(new URL(fichier, import.meta.url), JSON.stringify(resumes, null, 2));
  console.log(`Résumés : ${fichier}`);
} catch (erreur) {
  console.error(expliquer(erreur));
  process.exitCode = 1;
}
