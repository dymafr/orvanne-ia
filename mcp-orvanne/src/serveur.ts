// Le serveur MCP d’Orvanne : les outils du SI, servis en Streamable HTTP à une seule adresse, /mcp.
import http from "node:http";

import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { hostHeaderValidation, originValidation, toNodeHandler } from "@modelcontextprotocol/node";

import { enregistrerDossier } from "./outils/dossier.ts";
import { enregistrerRemboursements } from "./outils/remboursements.ts";

const PORT = Number(process.env.PORT ?? 3000);

// La fabrique : un serveur MCP neuf pour chaque requête. Rien n’est gardé d’un appel à l’autre.
function creerServeur() {
  const serveur = new McpServer({ name: "mcp-orvanne", version: "1.0.0" });
  enregistrerDossier(serveur);
  enregistrerRemboursements(serveur);
  return serveur;
}

// La révision 2026-07-28, et elle seule : un client d’une révision plus ancienne est refusé.
const gestionnaire = toNodeHandler(createMcpHandler(creerServeur, { legacy: "reject" }));

// Le gestionnaire du SDK ne vérifie ni Host ni Origin : les gardes passent avant lui.
// Host : les noms qui mènent au serveur, depuis le poste (localhost) ou depuis un autre service (mcp-orvanne).
const hoteConnu = hostHeaderValidation(["localhost", "127.0.0.1", "mcp-orvanne"]);
// Origin : une page web d’un autre site, ouverte dans un navigateur du poste, est refusée.
const origineConnue = originValidation(["localhost", "127.0.0.1"]);

const serveurHttp = http.createServer((requete, reponse) => {
  // Une garde qui refuse a déjà répondu 403.
  if (!hoteConnu(requete, reponse) || !origineConnue(requete, reponse)) return;
  if (requete.url !== "/mcp") {
    reponse.writeHead(404).end();
    return;
  }
  void gestionnaire(requete, reponse);
});

serveurHttp.listen(PORT, () => {
  console.log(`Serveur MCP d’Orvanne prêt : port ${PORT}, adresse /mcp.`);
});

// docker compose stop envoie SIGTERM : on ferme proprement au lieu d’attendre l’arrêt forcé.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    serveurHttp.close();
    process.exit(0);
  });
}
