#!/usr/bin/env bash
# Envoie une demande à orvanne-texte, et montre quel chemin elle a pris.
# À la racine du dépôt : bash passerelle/qui-repond.sh
set -euo pipefail
cd "$(dirname "$0")/.."
# La clé des courriers vient du .env : jamais écrite ici, jamais affichée
CLE=$(grep '^CLE_COURRIERS=' .env | cut -d= -f2)

curl -sS -o /dev/null -D - http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $CLE" -H "Content-Type: application/json" \
  -d '{"model": "orvanne-texte", "reasoning_effort": "none", "max_completion_tokens": 60,
       "messages": [{"role": "user", "content": "En une phrase : à quoi sert un forfait optique ?"}]}' |
  tr -d '\r' | grep -E '^(HTTP|x-litellm-(attempted-fallbacks|model-api-base):)'
