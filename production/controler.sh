#!/bin/bash
# Contrôle la passerelle, avant et après une mise à jour : bash production/controler.sh
# Les deux sorties se comparent ligne à ligne. Un contrôle qui ne peut pas se faire échoue.
set -euo pipefail
cd "$(dirname "$0")/.."
echec() { echo "ÉCHEC : $*"; exit 1; }
compter() { docker compose exec -T passerelle-base psql -U litellm -d litellm -At -c "select count(*) from \"$1\"" </dev/null; }

# La version : seule la route détaillée la donne, à qui a une clé. La clé maîtresse reste dans le conteneur.
version=$(docker compose exec -T passerelle python3 -c 'import json, os, urllib.request as r
q = r.Request("http://localhost:4000/health/readiness/details", headers={"Authorization": "Bearer " + os.environ["LITELLM_MASTER_KEY"].strip()})
print(json.load(r.urlopen(q, timeout=30))["litellm_version"])' </dev/null) || echec "la passerelle ne répond pas"
echo "version     $version"
echo "migrations  $(compter _prisma_migrations)"
echo "clés        $(compter LiteLLM_VerificationToken)"
echo "équipes     $(compter LiteLLM_TeamTable)"

# Une vraie demande, avec une clé qui existait déjà : « prête » ne veut pas dire que les modèles répondent.
CLE=$(grep -m1 '^CLE_CHAT' .env | cut -d= -f2 | tr -d '\r')
export CLE   # transmise par son nom : elle ne paraît pas dans la liste des programmes
docker compose exec -T -e CLE passerelle python3 -c 'import json, os, urllib.request as r
corps = {"model": "orvanne-texte", "max_completion_tokens": 8, "messages": [{"role": "user", "content": "Bonjour"}]}
r.urlopen(r.Request("http://localhost:4000/v1/chat/completions", json.dumps(corps).encode(), {"Authorization": "Bearer " + os.environ["CLE"], "Content-Type": "application/json"}), timeout=300).read()' </dev/null ||
  echec "orvanne-texte ne répond pas"
echo "demande     orvanne-texte répond"
