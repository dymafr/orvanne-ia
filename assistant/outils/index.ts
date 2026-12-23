// Les outils offerts au modèle. En ajouter un, c’est l’ajouter ici : la boucle, elle, ne change pas.
import type { Outil } from "./commun.ts";
import { dossierAdherent } from "./dossier.ts";
import { chercherGaranties } from "./garanties.ts";
import { remboursementsAdherent } from "./remboursements.ts";

export type { Contexte, Outil } from "./commun.ts";

export const OUTILS: Outil[] = [dossierAdherent, remboursementsAdherent, chercherGaranties];
