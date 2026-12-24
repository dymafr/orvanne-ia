// Les outils du serveur MCP d’Orvanne, mis à la forme des outils de l’assistant : ce que le modèle peut appeler, et les
// contrôles que le serveur ne peut pas faire.
import type { Tool } from "@modelcontextprotocol/client";

import { appelerOutil, listerOutils } from "../mcp.ts";
import { proteger } from "../securite.ts";
import type { Outil } from "./commun.ts";

/** La liste blanche : un outil ajouté au serveur n’arrive pas devant le modèle sans passer par ici. */
export const ACCEPTES = ["dossier_adherent", "remboursements_adherent", "courriers_adherent"];

/** Garde les outils de la liste blanche, dans son ordre. Il en manque un : l’assistant ne démarre pas. */
export function retenir(exposes: Tool[]): Tool[] {
  return ACCEPTES.map((nom) => {
    const outil = exposes.find((o) => o.name === nom);
    if (!outil) throw new Error(`Le serveur MCP d’Orvanne n’expose pas l’outil ${nom}`);
    return outil;
  });
}

/** strict : vLLM tient les arguments dans le schéma, jeton par jeton. Seulement si tous les champs sont requis. */
const estStrict = ({ properties = {}, required = [] }: Tool["inputSchema"]) =>
  Object.keys(properties).every((champ) => required.includes(champ));

/** Traduit un outil MCP pour la boucle : sa définition, au format du modèle, et son exécution, par le serveur. */
export function traduire({ name, description, inputSchema }: Tool, appeler = appelerOutil, garder = proteger): Outil {
  return {
    definition: {
      type: "function",
      function: { name, description, strict: estStrict(inputSchema), parameters: inputSchema },
    },
    async executer(argumentsTexte, { dossierOuvert, signes, signal }) {
      let args;
      try {
        args = JSON.parse(argumentsTexte);
      } catch {
        return { statut: "arguments", texte: "Arguments refusés : ce n'est pas du JSON valide. Rappelez l'outil avec des arguments corrects." };
      }
      // Le serveur ne sait pas quel dossier est à l’écran : l’assistant refuse tout autre numéro, avant l’appel.
      if (args?.numero !== dossierOuvert) {
        return { statut: "refus", texte: `Refusé : seul le dossier ouvert par le conseiller (n° ${dossierOuvert}) peut être consulté.` };
      }
      const { erreur, texte } = await appeler(name, args, signal);
      if (!erreur) {
        const garde = garder(name, texte);
        for (const signe of garde.signes) if (!signes.includes(signe)) signes.push(signe);
        return { statut: "ok", texte: garde.texte };
      }
      // Des arguments refusés par le schéma du serveur : le modèle lit la raison, et a sa seconde chance.
      return { statut: texte.startsWith("Input validation error") ? "arguments" : "panne", texte };
    },
  };
}

export const outilsOrvanne = async () => retenir(await listerOutils()).map((outil) => traduire(outil));
