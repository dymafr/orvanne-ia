// Traduit une erreur du SDK en message pour la personne qui lance le programme.
import OpenAI from "openai";

import { ModeleAbsent, client, modele } from "./client.ts";
import { FicheInvalide } from "./fiche.ts";

export function expliquer(erreur: unknown): string {
  // La plus précise d’abord : un délai dépassé est aussi une erreur de connexion.
  if (erreur instanceof OpenAI.APIConnectionTimeoutError)
    return "Le serveur n’a pas répondu à temps. Le modèle est peut-être encore en chargement.";
  if (erreur instanceof OpenAI.APIConnectionError)
    return `Serveur injoignable à ${client.baseURL}. Est-il démarré ?`;
  if (erreur instanceof OpenAI.AuthenticationError)
    return "Jeton refusé : vérifiez OPENAI_API_KEY.";
  if (erreur instanceof ModeleAbsent)
    return `Modèle « ${modele} » absent. Ce serveur propose : ${erreur.message}.`;
  if (erreur instanceof OpenAI.NotFoundError)
    return "Adresse introuvable : vérifiez qu’OPENAI_BASE_URL finit par /v1.";
  if (erreur instanceof FicheInvalide)
    return `${erreur.essais > 1 ? `Fiche toujours invalide après ${erreur.essais} essais` : "Fiche invalide"} :\n${erreur.message}`;
  if (erreur instanceof OpenAI.APIError) return `Erreur ${erreur.status} du serveur : ${erreur.message}`;
  return String(erreur);
}
