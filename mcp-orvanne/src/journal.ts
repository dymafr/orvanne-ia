// Le journal des appels : une ligne JSON par requête, sur la sortie du conteneur. On y lit quel outil a été appelé, par
// qui, quand, et comment l’appel a fini. Jamais ses arguments ni son résultat : ce sont des données de santé.
import type { McpHttpHandler } from "@modelcontextprotocol/server";

export type Statut = "réussi" | "erreur d’outil" | "requête refusée" | "jeton refusé" | "limite atteinte";

/** Écrit une ligne du journal. La durée est en millisecondes, la taille de la réponse en caractères. */
export function noter(appelant: string, outil: string, statut: Statut, dureeMs = 0, taille = 0) {
  console.log(JSON.stringify({ date: new Date().toISOString(), appelant, outil, statut, dureeMs, taille }));
}

/** Comment l’appel a fini, d’après la réponse du SDK : un résultat, une erreur d’outil, ou un refus. */
function issue(texte: string): Statut {
  const { result, error } = JSON.parse(texte);
  if (error) return "requête refusée"; // outil inconnu, révision refusée, corps mal formé
  return result?.isError ? "erreur d’outil" : "réussi";
}

/** Entoure le gestionnaire HTTP du SDK : la réponse passe telle quelle, puis une ligne s’écrit. */
export function avecJournal(gestionnaire: McpHttpHandler, appelant: string) {
  return {
    async fetch(...args: Parameters<McpHttpHandler["fetch"]>) {
      const debut = performance.now();
      const reponse = await gestionnaire.fetch(...args);
      const { headers } = args[0];
      // Mcp-Name porte le nom de l’outil, Mcp-Method celui de la méthode : le SDK les a comparés au corps.
      const outil = headers.get("mcp-name") ?? headers.get("mcp-method") ?? "?";
      const json = reponse.headers.get("content-type")?.includes("application/json");
      const texte = json ? await reponse.clone().text() : "";
      noter(appelant, outil, texte ? issue(texte) : "réussi", Math.round(performance.now() - debut), texte.length);
      return reponse;
    },
  };
}
