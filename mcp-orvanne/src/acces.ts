// L’accès au serveur : un jeton partagé avec l’assistant, puis une limite de requêtes par minute.
import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { noter } from "./journal.ts";

const JETON = process.env.MCP_ORVANNE_JETON ?? "";
// 32 octets tirés au hasard s’écrivent en 64 caractères. Sans jeton, ou avec un jeton court, le serveur ne démarre pas.
if (JETON.length < 64) throw new Error("Variable MCP_ORVANNE_JETON absente ou trop courte : voir README.md");

/** Le seul appelant du serveur, celui à qui le jeton a été donné : son nom va dans le journal. */
export const APPELANT = "assistant";
/** Les requêtes acceptées par minute : large pour les conseillers, court pour un programme qui s’emballe. */
export const REQUETES_MAX = 120;

// timingSafeEqual veut deux valeurs de même longueur : deux empreintes SHA-256 le sont toujours.
const empreinte = (texte: string) => createHash("sha256").update(texte).digest();
const ATTENDUE = empreinte(JETON);

/** Le jeton de l’en-tête Authorization est-il le bon ? La comparaison dure autant, juste ou faux. */
function jetonValide(entete = "") {
  const recu = /^Bearer +(\S+)$/i.exec(entete)?.[1] ?? "";
  return timingSafeEqual(empreinte(recu), ATTENDUE);
}

let debut = 0; // de la minute en cours
let requetes = 0;
function limiteAtteinte() {
  if (Date.now() - debut >= 60_000) {
    debut = Date.now();
    requetes = 0;
  }
  requetes += 1;
  return requetes > REQUETES_MAX;
}

/** Répond par une erreur JSON-RPC : la requête s’arrête là, avant le SDK et avant le SI. */
function refuser(reponse: ServerResponse, statut: number, code: number, message: string, entetes: Record<string, string>) {
  reponse.writeHead(statut, { "content-type": "application/json", ...entetes });
  reponse.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code, message } }));
}

/** Laisse passer la requête, ou répond 401 (jeton) ou 429 (débit) et l’écrit au journal. */
export function accesPermis(requete: IncomingMessage, reponse: ServerResponse): boolean {
  if (!jetonValide(requete.headers.authorization)) {
    // Rien de ce qu’envoie un inconnu ne va dans le journal.
    noter("inconnu", "?", "jeton refusé");
    refuser(reponse, 401, -32001, "Jeton d’accès absent ou invalide.", { "www-authenticate": "Bearer" });
    return false;
  }
  if (limiteAtteinte()) {
    noter(APPELANT, "?", "limite atteinte");
    refuser(reponse, 429, -32000, "Trop de requêtes : réessayez dans une minute.", { "retry-after": "60" });
    return false;
  }
  return true;
}
