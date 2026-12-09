import { LMStudioClient } from "@lmstudio/sdk";

const client = new LMStudioClient();
for (const modele of await client.llm.listLoaded()) {
  await modele.unload();
  console.log("Déchargé :", modele.identifier);
}
