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
  timeout: 30_000, // en flux : le délai pour recevoir le début de la réponse
  maxRetries: 2, // serveur injoignable, délai dépassé, erreur 429 ou 5xx : deux nouveaux essais
});

export const modele = variable("COURRIERS_MODELE");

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
    { model: modele, reasoning_effort: "none", max_completion_tokens: 1, messages: [{ role: "user", content: "Bonjour" }] },
    { timeout: 240_000, signal }, // un chargement à froid peut prendre plusieurs minutes
  );
  return performance.now() - debut;
}
