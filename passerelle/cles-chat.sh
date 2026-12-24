#!/usr/bin/env bash
# Crée les clés du chat, une par équipe et une pour les documents, et les écrit dans le .env, sans les afficher.
# La passerelle doit tourner, équipes créées. À la racine du dépôt : bash passerelle/cles-chat.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"

creer() { # creer <clé> <équipe> <dollars par mois, ou null> <modèle…>
  local cle=$1 equipe=$2 budget=$3 nom id valeur; shift 3
  nom=CLE_$(echo "$cle" | tr 'a-z-' 'A-Z_')
  if grep -q "^$nom=sk-" .env; then echo "$cle : déjà dans le .env"; return; fi

  id=$(curl -sSf "$PASSERELLE/team/list" -H "$ADMIN" |
    jq -er --arg nom "$equipe" '.[] | select(.team_alias == $nom) | .team_id')

  valeur=$(jq -n --arg id "$id" --arg alias "$cle" --argjson budget "$budget" '
    {team_id: $id, key_alias: $alias, models: $ARGS.positional}
    + if $budget == null then {} else {max_budget: $budget, budget_duration: "1mo"} end' --args "$@" |
    curl -sSf "$PASSERELLE/key/service-account/generate" -H "$ADMIN" -H "Content-Type: application/json" -d @- |
    jq -er .key)

  echo "$nom=$valeur" >> .env
  if [ "$budget" = null ]; then echo "$cle : créée, sans budget"; else echo "$cle : créée, $budget \$ par mois"; fi
}

# Un plafond par clé, toujours plus bas que le budget de l’équipe
for equipe in gestionnaires conseillers service-informatique communication; do
  creer "chat-$equipe" "$equipe" 3 orvanne-texte orvanne-texte-secours
done
# Les documents : une seule clé pour tout le chat, et le modèle d’embedding seul
creer chat-documents chat-documents null orvanne-embedding
