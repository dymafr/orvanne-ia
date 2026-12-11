// Lit un courrier d’adhérent, en tire une fiche en JSON et le classe dans une catégorie.
// Une fiche mal formée est redemandée une fois au modèle ; une fiche douteuse est signalée.
import fs from "node:fs/promises";
import type OpenAI from "openai";
import * as z from "zod";

import { chauffer, client, modele } from "./client.ts";
import { CONSIGNE } from "./consigne.ts";
import { controler } from "./controle.ts";
import { expliquer } from "./erreurs.ts";
import { FORMAT_FICHE, Fiche, FicheInvalide } from "./fiche.ts";
import { REGLAGES } from "./reglages.ts";

type Message = OpenAI.ChatCompletionMessageParam;

const ESSAIS = 2; // la première réponse, puis une reprise

const annulation = new AbortController();
process.once("SIGINT", () => annulation.abort());

async function demander(messages: Message[]): Promise<{ texte: string; fin: string | null }> {
  const flux = await client.chat.completions.create(
    {
      model: modele,
      reasoning_effort: "none",
      ...REGLAGES,
      messages,
      response_format: FORMAT_FICHE, // le serveur n’écrit que du JSON qui suit le schéma de la fiche
      stream: true,
    },
    { signal: annulation.signal },
  );
  let texte = "";
  let fin: string | null = null;
  for await (const morceau of flux) {
    const bout = morceau.choices[0]?.delta?.content ?? "";
    process.stdout.write(bout);
    texte += bout;
    fin = morceau.choices[0]?.finish_reason ?? fin;
  }
  process.stdout.write("\n");
  // Annulé en cours de route, le SDK arrête la boucle sans erreur : on la lève ici.
  annulation.signal.throwIfAborted();
  // length : la limite de jetons a coupé la réponse en cours de phrase.
  if (fin === "length") console.warn(`(réponse coupée à ${REGLAGES.max_tokens} jetons)`);
  return { texte, fin };
}

/** Lit la réponse et la vérifie : JSON complet, puis chaque champ selon le schéma de la fiche. */
function valider(texte: string): { fiche?: Fiche; erreurs: string } {
  let donnees: unknown;
  try {
    donnees = JSON.parse(texte);
  } catch {
    return { erreurs: "La réponse n’est pas un JSON complet." };
  }
  const resultat = Fiche.safeParse(donnees);
  return resultat.success ? { fiche: resultat.data, erreurs: "" } : { erreurs: z.prettifyError(resultat.error) };
}

async function lireFiche(courrier: string): Promise<Fiche> {
  const messages: Message[] = [
    { role: "system", content: CONSIGNE },
    { role: "user", content: courrier },
  ];
  for (let essai = 1; ; essai++) {
    const { texte, fin } = await demander(messages);
    const { fiche, erreurs } = valider(texte);
    if (fiche) return fiche;
    // Coupée par la limite, la fiche le serait encore : on ne la redemande pas.
    if (fin === "length" || essai === ESSAIS) throw new FicheInvalide(erreurs, essai);
    console.error(`(fiche à reprendre :\n${erreurs})`);
    // On rend au modèle sa réponse et les erreurs de Zod : il corrige dans la même conversation.
    messages.push(
      { role: "assistant", content: texte },
      { role: "user", content: `Ta fiche ne respecte pas le format attendu :\n${erreurs}\nRenvoie la fiche corrigée.` },
    );
  }
}

const fichier = process.argv[2] ?? "exemples/anne-laurent-lunettes.txt";
const courrier = await fs.readFile(fichier, "utf8");

try {
  const duree = await chauffer(annulation.signal);
  const secondes = (duree / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  console.error(`(modèle ${modele} prêt en ${secondes} s)`);
  const fiche = await lireFiche(courrier);
  // Bien formée, mais qui cite ce que le courrier ne dit pas : on la garde, un gestionnaire la relira.
  const doutes = controler(fiche, courrier);
  if (doutes.length) {
    fiche.confiance = "basse";
    console.error(`(à relire :\n${doutes.join("\n")})`);
  }
  console.error(`(fiche ${fiche.categorie}, confiance ${fiche.confiance})`);
} catch (erreur) {
  if (annulation.signal.aborted) console.log("Génération annulée.");
  else {
    console.error(expliquer(erreur));
    process.exitCode = 1;
  }
}
