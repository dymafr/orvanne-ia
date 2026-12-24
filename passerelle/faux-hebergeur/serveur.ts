// Le faux hébergeur : il parle le format d’OpenAI, sans aucun modèle derrière.
// Il répond toujours la même phrase, et écrit dans son journal tout ce qu’il a reçu, une ligne par requête.
import { createServer } from "node:http";

const REPONSE = "Réponse fixe du faux hébergeur, sans modèle.";
let n = 0;

createServer(async (requete, reponse) => {
  let corps = "";
  for await (const morceau of requete) corps += morceau;
  n += 1;

  const { authorization, ...entetes } = requete.headers; // la clé, elle, ne s’écrit jamais
  const cle = authorization ? "reçue" : "absente";
  const demande = JSON.parse(corps || "{}");
  console.log(JSON.stringify({ n, requete: `${requete.method} ${requete.url}`, cle, entetes, corps: demande }));

  reponse.writeHead(200, { "content-type": "application/json" });
  reponse.end(JSON.stringify({
    id: `essai-${n}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: demande.model,
    choices: [{ index: 0, message: { role: "assistant", content: REPONSE }, finish_reason: "stop" }],
    usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
  }));
}).listen(8080);
