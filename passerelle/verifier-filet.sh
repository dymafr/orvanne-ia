#!/bin/bash
# Le filet refuse-t-il vraiment ? À lancer après chaque démarrage de la passerelle, avant toute lettre.
# Aucun modèle n’est appelé : le numéro inventé ne quitte pas la machine, même si le filet est cassé.
set -euo pipefail
cd "$(dirname "$0")/.."
source .env

demander() {
  curl -sS --max-time 60 "http://localhost:4000$1" -d "$2" \
    -H "Authorization: Bearer $LITELLM_MASTER_KEY" -H "Content-Type: application/json"
}
echec() { echo "ÉCHEC : $1"; exit 1; }

# 1. La politique place le filet devant le modèle en ligne
demander /policies/resolve '{"model": "orvanne-lettre"}' | grep -q '"filet"' \
  || echec "aucun filet devant orvanne-lettre"

# 2. Le filet refuse un numéro de sécurité sociale inventé
demander /guardrails/apply_guardrail '{"guardrail_name": "filet", "text": "Dossier 1 85 05 78 999 999 12"}' \
  | grep -q "Blocked entity detected: FR_NIR" || echec "le filet n’a pas refusé le numéro inventé"

echo "Filet en place : le numéro inventé est refusé."
