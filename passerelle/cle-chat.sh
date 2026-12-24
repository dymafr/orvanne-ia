#!/usr/bin/env bash
# Crée la clé du chat et l’écrit dans le .env, sans l’afficher.
# La passerelle doit tourner. À la racine du dépôt : bash passerelle/cle-chat.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"

if grep -q '^CLE_CHAT=sk-' .env; then
  echo "clé chat : déjà dans le .env"
  exit
fi

# La passerelle attend l’identifiant de l’équipe, pas son nom
EQUIPE=$(curl -sSf "$PASSERELLE/team/list" -H "$ADMIN" |
  jq -er '.[] | select(.team_alias == "service-informatique") | .team_id')

# Un compte de service, limité à deux modèles : celui des textes, et son secours
CLE=$(jq -n --arg equipe "$EQUIPE" \
  '{team_id: $equipe, key_alias: "chat", models: ["orvanne-texte", "orvanne-texte-secours"]}' |
  curl -sSf "$PASSERELLE/key/service-account/generate" -H "$ADMIN" -H "Content-Type: application/json" -d @- |
  jq -er .key)

echo "CLE_CHAT=$CLE" >> .env
echo "clé chat : créée, et écrite dans le .env"
