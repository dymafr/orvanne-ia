import { LMStudioClient } from "@lmstudio/sdk";

const client = new LMStudioClient();

const telecharges = await client.system.listDownloadedModels("llm");
for (const m of telecharges) {
  console.log(m.modelKey, m.paramsString, m.maxContextLength);
}

const charges = await client.llm.listLoaded();
console.log("En mémoire :", charges.map((m) => m.identifier));
