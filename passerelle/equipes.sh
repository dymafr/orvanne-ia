#!/usr/bin/env bash
# Crée les équipes d’Orvanne dans la passerelle, avec leurs modèles autorisés.
# Une équipe déjà là ne change pas. À la racine du dépôt : bash passerelle/equipes.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PASSERELLE=http://localhost:4000
# La clé maîtresse vient du .env : jamais écrite ici, jamais affichée
ADMIN="Authorization: Bearer $(grep '^LITELLM_MASTER_KEY=' .env | cut -d= -f2)"

equipe() { # equipe <nom> <modèle…>
  local nom=$1; shift
  if curl -sSf "$PASSERELLE/team/list" -H "$ADMIN" |
    jq -e --arg nom "$nom" 'any(.[]; .team_alias == $nom)' > /dev/null; then
    echo "$nom : déjà là"
    return
  fi
  jq -n --arg nom "$nom" '{team_alias: $nom, models: $ARGS.positional}' --args "$@" |
    curl -sSf "$PASSERELLE/team/new" -H "$ADMIN" -H "Content-Type: application/json" -d @- > /dev/null
  echo "$nom : créée"
}

# Le modèle de secours est nommé lui aussi : sans lui, l’équipe n’a pas de repli
equipe gestionnaires        orvanne-texte orvanne-texte-secours
equipe conseillers          orvanne-texte orvanne-texte-secours orvanne-embedding
equipe service-informatique orvanne-texte orvanne-texte-secours orvanne-embedding
