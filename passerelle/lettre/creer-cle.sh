#!/bin/bash
# Ouvre le modèle en ligne à la lettre, et à elle seule : le groupe pour l’équipe, puis la clé.
# La clé va dans le fichier .env de ce dossier, sans être affichée.
set -euo pipefail
cd "$(dirname "$0")"
source ../../.env   # la clé d’administration

api() {
  curl -sS --fail "http://localhost:4000$1" "${@:2}" \
    -H "Authorization: Bearer $LITELLM_MASTER_KEY" -H "Content-Type: application/json"
}

# L’équipe communication garde ses modèles, et reçoit le groupe peut-sortir
equipe=$(api /team/list | jq -c '.[] | select(.team_alias == "communication")')
id=$(jq -r .team_id <<< "$equipe")
modeles=$(jq -c '.models - ["peut-sortir"] + ["peut-sortir"]' <<< "$equipe")
api /team/update -d "{\"team_id\": \"$id\", \"models\": $modeles}" > /dev/null
echo "équipe communication : $modeles"

# La clé lettre : une clé d’application, deux droits, et un plafond d’un dollar par mois
cle=$(api /key/service-account/generate -d "{
  \"team_id\": \"$id\",
  \"key_alias\": \"lettre\",
  \"models\": [\"peut-sortir\", \"orvanne-texte\"],
  \"max_budget\": 1,
  \"budget_duration\": \"1mo\"
}" | jq -r .key)
umask 077
sed "s/^OPENAI_API_KEY=.*/OPENAI_API_KEY=$cle/" .env.example > .env
echo "clé lettre : rangée dans passerelle/lettre/.env"
