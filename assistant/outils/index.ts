// Les outils offerts au modèle : ceux du serveur MCP d’Orvanne, puis la recherche de l’assistant, qui reste locale.
import type { Outil } from "./commun.ts";
import { chercherGaranties } from "./garanties.ts";
import { outilsOrvanne } from "./orvanne.ts";

export type { Contexte, Outil } from "./commun.ts";

/** Les catégories de soins du SI, celles que remboursements_adherent accepte. */
export const CATEGORIES = ["soins courants", "dentaire", "optique", "médecines douces", "hospitalisation"];

export const lireOutils = async (): Promise<Outil[]> => [...(await outilsOrvanne()), chercherGaranties];
