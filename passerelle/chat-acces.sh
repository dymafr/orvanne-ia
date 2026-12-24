#!/usr/bin/env bash
# Crée les groupes du chat et ouvre à chacun son modèle, avec le compte de secours. Rejouable.
# Le chat doit tourner. À la racine du dépôt : bash passerelle/chat-acces.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHAT=$(grep '^CHAT_ADRESSE=' .env | cut -d= -f2)
JSON="Content-Type: application/json"

# Un jeton pour l’API du chat : le mot de passe passe par l’entrée de curl, jamais par la ligne de commande
JETON=$(SECOURS=$(grep '^WEBUI_ADMIN_PASSWORD=' .env | cut -d= -f2) \
  jq -n '{email: "secours@orvanne.invalid", password: env.SECOURS}' |
  curl -sSf "$CHAT/api/v1/auths/signin" -H "$JSON" -d @- | jq -er .token)

api() { # api <chemin> [corps]
  curl -sSf "$CHAT/api/v1$1" -H "Authorization: Bearer $JETON" -H "$JSON" ${2:+-d "$2"}
}

for equipe in salaries gestionnaires conseillers service-informatique communication; do
  # Le groupe, au nom exact envoyé par l’annuaire
  id=$(api /groups/ | jq -r --arg nom "$equipe" '.[] | select(.name == $nom) | .id')
  if [ -z "$id" ]; then
    # Une autorisation écrite, même coupée. Sans elle, le chat copierait ici celles de tout le monde
    id=$(api /groups/create "$(jq -n --arg nom "$equipe" '{name: $nom, description: "Groupe de l’annuaire",
      permissions: {workspace: {knowledge: false}}}')" | jq -er .id)
  fi
  if [ "$equipe" = salaries ]; then echo "$equipe : groupe commun, aucun modèle"; continue; fi

  # Le modèle de l’équipe, en lecture, pour ce groupe seulement
  modele="$equipe.orvanne-texte"
  api /models/model/access/update "$(jq -n --arg modele "$modele" --arg groupe "$id" \
    '{id: $modele, name: $modele,
      access_grants: [{principal_type: "group", principal_id: $groupe, permission: "read"}]}')" > /dev/null
  echo "$equipe : lit $modele"
done
