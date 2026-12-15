// Traduit une erreur du document ou du SDK en message pour la personne qui lance le programme.
import OpenAI from "openai";

import { ModeleAbsent, client, modele } from "./client.ts";
import { FormatInconnu, PAGES_MAX, PdfTropLong } from "./documents.ts";
import { FicheInvalide } from "./fiche.ts";
import { ScanTropLong } from "./justificatif.ts";
import { TropDePages } from "./scan.ts";

export function expliquer(erreur: unknown): string {
  // Le document, lu avant tout appel au modèle.
  if (erreur instanceof TropDePages)
    return `La voie image ne lit qu’une page, ce scan en a ${erreur.message} : lancez la lecture sans --image.`;
  if (erreur instanceof ScanTropLong)
    return `Justificatif scanné de ${erreur.message} pages : la voie image en lit une à la fois. Faites-le relire par un gestionnaire.`;
  if (erreur instanceof PdfTropLong) return `PDF de ${erreur.pages} pages : un courrier en compte ${PAGES_MAX} au plus.`;
  if (erreur instanceof FormatInconnu) return `Format non pris en charge (${erreur.message}) : le programme lit les fichiers .txt et .pdf, et les images .png, .jpg et .webp.`;
  // unpdf lève cette erreur quand le PDF demande un mot de passe.
  if (erreur instanceof Error && erreur.name === "PasswordException")
    return "Ce PDF est protégé par un mot de passe : demandez une copie sans mot de passe.";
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
