#!/usr/bin/env bash
# Crée ou met à jour les équipes d’Orvanne : modèles autorisés, budget du mois, aucun message gardé.
# Ce fichier fait foi. À la racine du dépôt : bash passerelle/equipes.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
# La clé maîtresse vient du .env : jamais écrite ici, jamais affichée
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"
JSON="Content-Type: application/json"

equipe() { # equipe <nom> <dollars par mois, ou null> <modèle…>
  local nom=$1 budget=$2 id chemin=new; shift 2
  id=$(curl -sSf "$PASSERELLE/team/list" -H "$ADMIN" |
    jq -r --arg nom "$nom" '.[] | select(.team_alias == $nom).team_id')
  if [ -n "$id" ]; then chemin=update; fi
  jq -n --arg id "$id" --arg nom "$nom" --argjson budget "$budget" '
    {team_alias: $nom, models: $ARGS.positional,
     metadata: {store_prompts_in_spend_logs: false}} # le journal des appels ne garde jamais leurs messages
    + if $budget == null then {} else {max_budget: $budget, budget_duration: "1mo"} end
    + if $id == "" then {} else {team_id: $id} end' --args "$@" |
    curl -sSf "$PASSERELLE/team/$chemin" -H "$ADMIN" -H "$JSON" -d @- > /dev/null
  if [ "$budget" = null ]; then echo "$nom : sans budget"; else echo "$nom : $budget \$ par mois"; fi
}

debit() { # debit <clé> <requêtes par minute>
  local id
  id=$(curl -sSf "$PASSERELLE/key/list?key_alias=$1" -H "$ADMIN" | jq -r '.keys[0] // empty')
  if [ -z "$id" ]; then echo "$1 : clé absente, à créer d’abord"; return; fi
  jq -n --arg id "$id" --argjson n "$2" '{key: $id, rpm_limit: $n}' |
    curl -sSf "$PASSERELLE/key/update" -H "$ADMIN" -H "$JSON" -d @- > /dev/null
  echo "$1 : $2 requêtes par minute"
}

# Le modèle de secours est nommé lui aussi : sans lui, l’équipe n’a pas de repli
equipe gestionnaires        20 orvanne-texte orvanne-texte-secours
equipe conseillers          20 orvanne-texte orvanne-texte-secours orvanne-embedding
equipe service-informatique  5 orvanne-texte orvanne-texte-secours orvanne-embedding
equipe communication         5 orvanne-texte orvanne-texte-secours peut-sortir
# Une équipe technique, pour les documents du chat : le modèle d’embedding est gratuit
equipe chat-documents     null orvanne-embedding
debit  assistant            60
