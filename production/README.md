# production

Ce qui surveille et protège la plateforme IA d’Orvanne.

| Fichier | Rôle |
| --- | --- |
| `supervision.yaml` | Prometheus, Grafana et le récepteur des alertes, inclus par `compose.yaml` |
| `prometheus.yml` | les serveurs à relever, et tous les combien |
| `cles-collecte.sh` | prépare les deux clés de Prometheus |
| `secrets/` | ces deux clés, jamais dans Git |
| `grafana/` | la source, le tableau de bord et les quatre alertes : Grafana les lit au démarrage |
| `alertes/recepteur.mjs` | reçoit les alertes, et les écrit dans son journal |
| `gestes.md` | que faire quand une alerte arrive |
| `Caddyfile` | la porte : ses adresses en HTTPS, et ses listes de routes |
| `entree.yaml` | le service `porte`, inclus par `compose.yaml` |
| `chat.yaml` | le chat et l’annuaire derrière la porte |
| `serveur.yaml` | sur le serveur seulement : une seule entrée publiée, les moteurs sans Internet |
| `mot-de-passe-mesures.sh` | prépare le mot de passe de la page des mesures |
| `adresses-annuaire.sh` | donne à l’annuaire l’adresse HTTPS du chat |
| `images.md` | la fiche des images : version, empreinte, signature, et nos règles |
| `versions.sh` | contrôle que chaque image a une version et une empreinte |
| `verifier-signature.sh` | vérifie la signature de l’image de la passerelle |
| `outils.sh` | cosign, syft et grype, lancés depuis leur image fixée |
| `inventaires/` | les inventaires des images : ils se refont, jamais dans Git |
| `modeles.md` | la fiche des modèles : provenance, empreinte, licence, et nos règles |
| `verifier-modele.sh` | compare un modèle à la fiche et au registre d’Ollama |
| `mettre-a-jour.md` | le rituel d’une mise à jour, en cases à cocher |
| `sauvegarder.sh` | sauvegarde les bases dans `sauvegardes/`, jamais dans Git |
| `restaurer.sh` | restaure une base depuis une sauvegarde |
| `controler.sh` | contrôle la passerelle avant et après une mise à jour |
| `journal-des-versions.md` | une ligne par mise à jour, avec sa raison et sa décision |
| `conformite/` | le dossier de conformité, et le script qui en refait les preuves |
| `bilan/` | ce que coûte la plateforme sur un an, chaque chiffre avec sa source |
| `dossier/` | ce que lit la direction : la demande, les risques, les étapes, le schéma et son contrôle |

## Relever les métriques

```bash
docker compose up -d --wait passerelle
bash production/cles-collecte.sh
docker compose up -d metriques
```

Prometheus répond sur <http://localhost:3900>. La page **Status**, puis **Target health** dit quels serveurs répondent.

- `llama-server` ne paraît que s’il est lancé : `docker compose --profile serveur-equipe up -d llama-server`. Sans lui, retirez sa
  tâche de `prometheus.yml` : sinon l’alerte « Serveur injoignable » reste déclenchée, et elle a raison.
- vLLM : ouvrez le tunnel, puis activez les lignes à la fin de `prometheus.yml`.
- Ollama ne publie pas de métriques : on l’observe par la passerelle.

## Le tableau et les alertes

```bash
echo "GRAFANA_MOT_DE_PASSE=$(openssl rand -hex 32)" >> .env   # une seule fois
docker compose up -d tableaux alertes
```

Grafana répond sur <http://localhost:3950>, compte `claire`. Le tableau se modifie dans `grafana/tableaux/plateforme-ia.json`, pas à
l’écran. Les alertes s’écrivent dans le journal du récepteur : `docker compose logs -f alertes`.

La mémoire de la carte vient du serveur GPU : `docker compose -f compose.yaml -f carte.yaml up -d carte`, dans `serveur-gpu/`, puis un
second tunnel vers le port 9400.
