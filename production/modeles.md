# Les modèles d’Orvanne

Une ligne par fichier de poids : un même modèle peut en avoir deux.
L’empreinte est celle de ce fichier.
L’identifiant est celui d’Ollama : il couvre aussi le gabarit et les réglages.
Tous deux en entier, 64 caractères : c’est ainsi que le contrôle les compare.

| Modèle | Rôle | Éditeur | Empreinte | Licence | Identifiant |
| --- | --- | --- | --- | --- | --- |
| `ministral-3:8b-instruct-2512-q4_K_M` | texte, sans serveur GPU | Mistral AI, préparé par Ollama | `3ea32f882c990baebcfe6ab5cda2e3167d54ab16d7937c0b9aa3db11aba01574` | Apache 2.0 | `1922accd5827ebe6829e536369195db25eaf664528dc66206d646ea3bb386b71` |
| `granite4.2:8b` | essais sur le poste | IBM | `16a9369d0805f80b7377d25d87f937a90c05dc04ad79173a52001e42c9aab311` | Apache 2.0 | `f586c02fdecdf151b656207c339aa003997345774a41768bac1fd6d2fb85913b` |
| `embeddinggemma-2:270m` | recherche | Google | `111e84992a0406bacb70d11dddd8874001c783cc56b82c462ec82a2f5b8d08b1` | Apache 2.0 et règles d’usage de Gemma | `c21dd30c1e38444d3b4faa091407b6fa97221447b4965d74931d43d7f09bbbfd` |

Venus de Hugging Face, pour vLLM, `llama-server` et `assistant-reranker` :

| Fichier | Rôle | Éditeur | Dépôt et commit | Empreinte | Licence |
| --- | --- | --- | --- | --- | --- |
| `consolidated.safetensors` | texte | Mistral AI | `mistralai/Ministral-3-8B-Instruct-2512`, `d2ff65a33fc5f72d77a65a2bc366feefd44ca320` | `ab5e41c341ac8331e653f572218e6bf29082b2360c0207c1f84d9a3c963b27fe` | Apache 2.0 |
| `granite-4.2-8b-Q4_K_M.gguf` | secours | IBM | `ibm-granite/granite-4.2-8b-GGUF`, `40810e10af3567962da08f06a982d795f4238bd5` | `16a9369d0805f80b7377d25d87f937a90c05dc04ad79173a52001e42c9aab311` | Apache 2.0 |
| `qwen3-reranker-0.6b-q8_0.gguf` | reclassement | Qwen, converti par ggml-org | `ggml-org/Qwen3-Reranker-0.6B-Q8_0-GGUF`, `a02f48bb4f057028298c21fa033da2b30d7742d5` | `22c9979ce4fbcdc5acdc310c6641c32797eff1aa980b8f7a2db8a8ea23429a48` | Apache 2.0 |

## Nos règles

- Formats acceptés : GGUF et safetensors. Jamais de pickle.
- Jamais `trust_remote_code` : un modèle qui l’exige n’entre pas ici.
- Un modèle modifié par un tiers (fusionné, affiné, aux refus retirés)
  n’entre pas ici sans une raison écrite et sans son éditeur nommé.
- Tout nouveau fichier passe le jeu d’essai avant de servir, même signé.

Contrôle : `bash production/verifier-modele.sh granite4.2:8b`
