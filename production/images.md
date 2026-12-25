# Les images d’Orvanne

Une ligne par image. L’empreinte fait foi : c’est elle que Docker suit.
`production/versions.sh` contrôle les fichiers Compose, la ligne `FROM` des
Dockerfile et `outils.sh`. Une image tirée par `COPY --from=`, ou lancée par un
autre script, lui échappe : `serveur-gpu/charge/paliers.sh` en lance une, relue à
la main.

| Image | Version | Empreinte (début) | Signature | Fixée le |
| --- | --- | --- | --- | --- |
| LiteLLM | `v1.115.0` | `985c86adab94` | vérifiée | 23/12/2026 |
| PostgreSQL | `19.0` | `f8f9045d6c44` | aucune trouvée | 22/12/2026 |
| PostgreSQL et pgvector | `1.0.0-pg19` | `982950097fbc` | aucune trouvée | 22/12/2026 |
| Ollama | `0.40.25` | `d77166071334` | aucune trouvée | 22/12/2026 |
| llama-server, processeur | `server-v1.2.0` | `e3f7294ef852` | aucune trouvée | 22/12/2026 |
| llama-server, carte graphique | `server-cuda-v1.1.1` | `e401af28fa80` | aucune trouvée | 22/12/2026 |
| Node.js | `26.15.1-bookworm-slim` | `91800df00693` | aucune trouvée | 22/12/2026 |
| Open WebUI | `v0.14.3` | `49abb55aed2a` | aucune trouvée | 25/12/2026 |
| PostgreSQL de l’annuaire | `18` | `5bf055c7e002` | aucune trouvée | 25/12/2026 |
| Keycloak | `26.8.4` | `2fb894a2f22d` | aucune trouvée | 25/12/2026 |
| Presidio, analyse | `2.2.366` | `036d2f9b3c27` | aucune trouvée | 25/12/2026 |
| Presidio, masquage | `2.2.366` | `b4d9ec900135` | aucune trouvée | 25/12/2026 |
| Langfuse | `4.104.0` | `4f72a88205d1` | aucune trouvée | 25/12/2026 |
| Langfuse, traitement | `4.104.0` | `58e98e4bc370` | aucune trouvée | 25/12/2026 |
| ClickHouse | `26.3.62.3` | `de3e47c64078` | aucune trouvée | 25/12/2026 |
| Redis | `7.2.17` | `6a8e28edea75` | aucune trouvée | 25/12/2026 |
| MinIO | sans version | `bfa661bc3334` | vérifiée | 25/12/2026 |
| Caddy | `2.11.9-alpine` | `003a97808e78` | aucune trouvée | 25/12/2026 |
| Prometheus | `v3.13.7` | `51c6c8c4b786` | aucune trouvée | 25/12/2026 |
| Grafana | `13.4.1` | `5733544633c2` | aucune trouvée | 25/12/2026 |
| dcgm-exporter | `4.10.0` | `6cb85cec8875` | par clé, non vérifiée | 25/12/2026 |
| vLLM | `v0.35.0` | `626d4b152473` | aucune trouvée | 25/12/2026 |
| vLLM, processeur (essais de charge) | `v0.35.0` | `b7ab9181b53e` | aucune trouvée | 25/12/2026 |
| LiteLLM (essais de charge) | `v1.114.2` | `bbd6a4219737` | vérifiée | 25/12/2026 |
| k6 | `2.4.0` | `d41bb79cd8de` | aucune trouvée | 25/12/2026 |
| cosign | `v3.1.7` | `14c59b6bf8c8` | vérifiée | 25/12/2026 |
| syft | `v1.58.0` | `1be4f32a53fd` | aucune trouvée | 25/12/2026 |
| grype | `v0.124.0` | `4a04a5aa499c` | aucune trouvée | 25/12/2026 |

## Nos règles

- On prend la dernière version stable publiée depuis au moins sept jours : une
  version piégée est souvent retirée avant.
- La règle vaut pour chaque nouveau choix : les images déjà en service ont été
  fixées telles qu’elles tournaient.
- Une correction de sécurité qui nous touche se prend tout de suite, comme celle
  de LiteLLM en décembre 2026.
- Une image dont l’éditeur ne publie aucune version garde son empreinte, et sa
  ligne dit pourquoi : `# sans version : …`.
- Une signature se vérifie avec une identité exacte :
  `production/verifier-signature.sh`.
- Avant de changer une empreinte, on lit les avis de sécurité du projet. On les
  relit aussi chaque semaine, à date fixe.

## Où lire les avis de sécurité

- LiteLLM : https://github.com/BerriAI/litellm/security/advisories
- vLLM : https://github.com/vllm-project/vllm/security/advisories
- llama.cpp : https://github.com/ggml-org/llama.cpp/security/advisories
- Ollama n’en publie pas : chercher « ollama » dans https://nvd.nist.gov
