// Le client du serveur de modèles. Tout vient des variables d’environnement :
// changer de serveur ne touche pas au code.
import OpenAI from "openai";

function variable(nom: string): string {
  const valeur = process.env[nom];
  // Sans adresse, le SDK appellerait l’API d’OpenAI, en ligne : on refuse de démarrer.
  if (!valeur) throw new Error(`Variable ${nom} absente : copiez .env.example en .env`);
  return valeur;
}

export const client = new OpenAI({
  baseURL: variable("OPENAI_BASE_URL"),
  apiKey: variable("OPENAI_API_KEY"),
  timeout: 180_000, // en flux : le début de la réponse ; assez pour deux essais, puis le secours
  maxRetries: 0, // la passerelle réessaie déjà, puis passe au secours
});

export const modele = variable("COURRIERS_MODELE");

// Granite réfléchirait avant de répondre : ce champ l’en empêche.
// Ministral ne réfléchit pas, et vLLM le refuse : COURRIERS_REFLEXION vide le retire.
const sansReflexion = { reasoning_effort: "none" } as const;
export const REFLEXION = process.env.COURRIERS_REFLEXION === "" ? {} : sansReflexion;

/** Le serveur ne propose pas le modèle demandé ; le message donne ceux qu’il propose. */
export class ModeleAbsent extends Error {}

/** Prépare le modèle avant le premier courrier. Renvoie la durée du chargement. */
export async function chauffer(signal: AbortSignal): Promise<number> {
  // LM Studio ne refuse pas un nom inconnu : il répond avec le modèle chargé. On lit donc la liste.
  const liste = await client.models.list({ signal });
  const proposes = liste.data.map((m) => m.id);
  if (!proposes.includes(modele)) throw new ModeleAbsent(proposes.join(", ") || "aucun");
  // Une requête d’un seul jeton charge le modèle.
  const debut = performance.now();
  await client.chat.completions.create(
    { model: modele, ...REFLEXION, max_completion_tokens: 1, messages: [{ role: "user", content: "Bonjour" }] },
    { timeout: 240_000, signal }, // un chargement à froid peut prendre plusieurs minutes
  );
  return performance.now() - debut;
}
