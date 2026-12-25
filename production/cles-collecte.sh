#!/usr/bin/env bash
# Prépare les deux clés que lit Prometheus, sans les afficher.
# La passerelle doit tourner. À la racine du dépôt : bash production/cles-collecte.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"
SECRETS=production/secrets

# Le dossier n’est ouvert qu’à vous ; les fichiers se lisent, car Prometheus tourne sous un autre compte
mkdir -p "$SECRETS"
chmod 700 "$SECRETS"

if [ -s "$SECRETS/collecte" ]; then
  echo "clé collecte : déjà là"
else
  # Aucun modèle, une seule route : cette clé ne sert qu’à lire les métriques
  CLE=$(jq -n '{key_alias: "collecte", models: ["no-default-models"], allowed_routes: ["/metrics"]}' |
    curl -sSf "$PASSERELLE/key/generate" -H "$ADMIN" -H "Content-Type: application/json" -d @- |
    jq -er .key)
  printf '%s' "$CLE" > "$SECRETS/collecte"
  echo "clé collecte : créée"
fi

# llama-server n’a qu’une clé : celle du .env
grep '^LLAMA_API_KEY=' .env | cut -d= -f2 | tr -d '\n' > "$SECRETS/llama"
echo "clé de llama-server : recopiée"
chmod 644 "$SECRETS/collecte" "$SECRETS/llama"
