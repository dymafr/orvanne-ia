// Le client du serveur de modèles, pour les embeddings et les réponses, comme celui des courriers. Tout vient du .env :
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

export const modeleEmbedding = variable("MODELE_EMBEDDING");
/** Le modèle qui rédige les réponses, celui des courriers. */
export const modeleReponse = variable("MODELE_REPONSE");
/** Le niveau de réflexion des tours avec outils. "none" la coupe ; les autres dépendent du modèle. */
export const reflexion = (process.env.REFLEXION_ASSISTANT ?? "none") as NonNullable<OpenAI.ReasoningEffort>;
