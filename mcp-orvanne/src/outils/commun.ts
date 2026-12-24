// Ce que les deux outils partagent : le schéma du numéro, et la forme de leurs résultats.
import * as z from "zod";

/** Le numéro d’un dossier : un entier de 1 à 999 999. */
export const Numero = z.int().min(1).max(999999).describe("Numéro du dossier de l'adhérent ouvert par le conseiller");

/** Un résultat : un bloc de texte, que l’assistant passera au modèle. */
export const texte = (t: string) => ({ content: [{ type: "text" as const, text: t }] });

/** Une erreur d’outil : une phrase écrite pour le modèle, marquée isError. Jamais une exception. */
export const erreur = (t: string) => ({ ...texte(t), isError: true });

export const aucunAdherent = (numero: number) => `Aucun adhérent n° ${numero} dans le SI d'Orvanne.`;
export const SI_EN_PANNE = "Le SI d'Orvanne ne répond pas : le dossier ne peut pas être lu pour le moment.";
