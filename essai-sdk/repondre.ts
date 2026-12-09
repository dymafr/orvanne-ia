import { LMStudioClient } from "@lmstudio/sdk";

const client = new LMStudioClient();
const modele = await client.llm.model("granite-4.2-8b", {
  config: { contextLength: 4096 },
});

const resultat = await modele.respond(
  "En une phrase : que demande ce courrier ? " +
    "Bonjour, je vous envoie la facture de mes lunettes, 420 euros, " +
    "pour remboursement. Anne Laurent",
  { enableThinking: false },
);

console.log(resultat.content);
console.log(resultat.stats.predictedTokensCount, "jetons,", resultat.stats.stopReason);
