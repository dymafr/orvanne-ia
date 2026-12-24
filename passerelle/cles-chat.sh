#!/usr/bin/env bash
# Crée les clés du chat, une par équipe, et les écrit dans le .env, sans les afficher.
# La passerelle doit tourner, équipes créées. À la racine du dépôt : bash passerelle/cles-chat.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"
BUDGET=3 # dollars par mois et par clé, toujours moins que l’équipe

for equipe in gestionnaires conseillers service-informatique communication; do
  nom=CLE_CHAT_$(echo "$equipe" | tr 'a-z-' 'A-Z_')
  if grep -q "^$nom=sk-" .env; then echo "chat-$equipe : déjà dans le .env"; continue; fi

  id=$(curl -sSf "$PASSERELLE/team/list" -H "$ADMIN" |
    jq -er --arg nom "$equipe" '.[] | select(.team_alias == $nom) | .team_id')

  cle=$(jq -n --arg id "$id" --arg alias "chat-$equipe" --argjson budget "$BUDGET" \
    '{team_id: $id, key_alias: $alias, models: ["orvanne-texte", "orvanne-texte-secours"],
      max_budget: $budget, budget_duration: "1mo"}' |
    curl -sSf "$PASSERELLE/key/service-account/generate" -H "$ADMIN" -H "Content-Type: application/json" -d @- |
    jq -er .key)

  echo "$nom=$cle" >> .env
  echo "chat-$equipe : créée, $BUDGET \$ par mois"
done
