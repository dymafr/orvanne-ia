// La lecture d’un document : demander sa fiche au modèle, la valider, la reprendre une fois.
// Sortie de lire.ts pour que le script de comparaison des modèles s’en serve aussi.
// La même lecture sert aux courriers et aux justificatifs : seuls la consigne et le schéma changent.
import type OpenAI from "openai";
import * as z from "zod";

import { client, modele } from "./client.ts";
import { CONSIGNE } from "./consigne.ts";
import { FORMAT_FICHE, Fiche, FicheInvalide } from "./fiche.ts";
import type { PartieImage } from "./image.ts";
import { REGLAGES } from "./reglages.ts";

type Message = OpenAI.ChatCompletionMessageParam;

const ESSAIS = 2; // la première réponse, puis une reprise

/** Ce que coûte une requête, mesuré côté programme (en millisecondes). */
export type Mesure = {
  premierJeton: number | null; // jusqu’au premier morceau de texte : la lecture du courrier
  duree: number; // de l’envoi à la fin de la réponse
  jetons: number | null; // jetons écrits, d’après le serveur
  entree: number | null; // jetons lus (consigne et document), d’après le serveur
  fin: string | null; // finish_reason : stop, ou length si la limite a coupé
};

/** afficher : où écrire la fiche au fil de l’écriture ; sans lui, rien ne s’affiche. */
export type Options = { signal?: AbortSignal; afficher?: (bout: string) => void };

/** Ce que l’on demande au modèle : la consigne, le schéma qui valide sa réponse, son format, la phrase avant une image. */
export type Demande<T> = { consigne: string; schema: z.ZodType<T>; format: OpenAI.ResponseFormatJSONSchema; image: string };

/** La demande des courriers, celle du programme depuis le chapitre 7. */
const FICHE: Demande<Fiche> = { consigne: CONSIGNE, schema: Fiche, format: FORMAT_FICHE, image: "Voici l’image du courrier." };

async function demander(messages: Message[], format: OpenAI.ResponseFormatJSONSchema, { signal, afficher }: Options): Promise<{ texte: string; mesure: Mesure }> {
  const debut = performance.now();
  const flux = await client.chat.completions.create(
    {
      model: modele,
      reasoning_effort: "none",
      ...REGLAGES,
      messages,
      response_format: format, // le serveur n’écrit que du JSON qui suit le schéma demandé
      stream: true,
      stream_options: { include_usage: true }, // le dernier morceau donne le nombre de jetons
    },
    { signal },
  );
  let texte = "";
  let fin: string | null = null;
  let premierJeton: number | null = null;
  let jetons: number | null = null;
  let entree: number | null = null;
  for await (const morceau of flux) {
    const bout = morceau.choices[0]?.delta?.content ?? "";
    if (bout && premierJeton === null) premierJeton = performance.now() - debut;
    afficher?.(bout);
    texte += bout;
    fin = morceau.choices[0]?.finish_reason ?? fin;
    jetons = morceau.usage?.completion_tokens ?? jetons;
    entree = morceau.usage?.prompt_tokens ?? entree;
  }
  afficher?.("\n");
  // Annulé en cours de route, le SDK arrête la boucle sans erreur : on la lève ici.
  signal?.throwIfAborted();
  // length : la limite de jetons a coupé la réponse en cours de phrase.
  if (fin === "length" && afficher) console.warn(`(réponse coupée à ${REGLAGES.max_completion_tokens} jetons)`);
  return { texte, mesure: { premierJeton, duree: performance.now() - debut, jetons, entree, fin } };
}

/** Lit la réponse et la vérifie : JSON complet, puis chaque champ selon le schéma. */
function valider<T>(texte: string, schema: z.ZodType<T>): { resultat?: T; erreurs: string } {
  let donnees: unknown;
  try {
    donnees = JSON.parse(texte);
  } catch {
    return { erreurs: "La réponse n’est pas un JSON complet." };
  }
  const verifie = schema.safeParse(donnees);
  return verifie.success ? { resultat: verifie.data, erreurs: "" } : { erreurs: z.prettifyError(verifie.error) };
}

/** Ce que le modèle lit : le texte du courrier, ou son image. */
export type Courrier = string | PartieImage;

/** Le message de l’adhérent : son texte, ou une phrase courte puis l’image. */
function messageDuCourrier(courrier: Courrier, image: string): Message {
  if (typeof courrier === "string") return { role: "user", content: courrier };
  return { role: "user", content: [{ type: "text", text: image }, courrier] };
}

/** La fiche d’un courrier, et la mesure de chaque requête (deux s’il a fallu reprendre). */
export async function lireFiche(courrier: Courrier, options: Options = {}): Promise<{ fiche: Fiche; mesures: Mesure[] }> {
  const { resultat, mesures } = await lire(FICHE, courrier, options);
  return { fiche: resultat, mesures };
}

/** La réponse du modèle à une demande, validée, et la mesure de chaque requête. */
export async function lire<T>(demande: Demande<T>, courrier: Courrier, options: Options = {}): Promise<{ resultat: T; mesures: Mesure[] }> {
  const messages: Message[] = [
    { role: "system", content: demande.consigne },
    messageDuCourrier(courrier, demande.image),
  ];
  const mesures: Mesure[] = [];
  for (let essai = 1; ; essai++) {
    const { texte, mesure } = await demander(messages, demande.format, options);
    mesures.push(mesure);
    const { resultat, erreurs } = valider(texte, demande.schema);
    if (resultat) return { resultat, mesures };
    // Coupée par la limite, la fiche le serait encore : on ne la redemande pas.
    if (mesure.fin === "length" || essai === ESSAIS) throw new FicheInvalide(erreurs, essai);
    if (options.afficher) console.error(`(fiche à reprendre :\n${erreurs})`);
    // On rend au modèle sa réponse et les erreurs de Zod : il corrige dans la même conversation.
    messages.push(
      { role: "assistant", content: texte },
      { role: "user", content: `Ta fiche ne respecte pas le format attendu :\n${erreurs}\nRenvoie la fiche corrigée.` },
    );
  }
}
