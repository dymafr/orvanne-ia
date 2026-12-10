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
});

export const modele = variable("COURRIERS_MODELE");
