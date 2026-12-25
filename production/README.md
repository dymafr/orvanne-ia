# production

Ce qui surveille et protège la plateforme IA d’Orvanne.

| Fichier | Rôle |
| --- | --- |
| `supervision.yaml` | Prometheus, inclus par `compose.yaml` |
| `prometheus.yml` | les serveurs à relever, et tous les combien |
| `cles-collecte.sh` | prépare les deux clés de Prometheus |
| `secrets/` | ces deux clés, jamais dans Git |

## Relever les métriques

```bash
docker compose up -d --wait passerelle
bash production/cles-collecte.sh
docker compose up -d metriques
```

Prometheus répond sur <http://localhost:3900>. La page **Status**, puis **Target health** dit quels serveurs répondent.

- `llama-server` ne paraît que s’il est lancé : `docker compose --profile serveur-equipe up -d llama-server`.
- vLLM : ouvrez le tunnel, puis activez les trois lignes à la fin de `prometheus.yml`.
- Ollama ne publie pas de métriques : on l’observe par la passerelle.
