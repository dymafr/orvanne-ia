#!/bin/bash
# Prouve trois mesures du dossier : bash production/conformite/preuves.sh moteurs | journal | sauvegarde
# Un contrôle qui ne peut pas se faire échoue : il ne dit jamais « tout est bon ».
set -euo pipefail
cd "$(dirname "$0")/../.."
echec() { echo "ÉCHEC : $*"; exit 1; }
base() { docker compose exec -T passerelle-base "$@"; }
compter() { base psql -U litellm -d "${2:-litellm}" -At -c "select count(*) from \"$1\"" </dev/null; }

case "${1:-}" in
moteurs)   # depuis la place de la porte : la passerelle répond, les moteurs non
  joint() { docker compose run --rm --no-deps -T --entrypoint nc porte -z -w 3 "$1" "$2" </dev/null >/dev/null 2>&1; }
  LANCES=$(docker compose ps --services --status running)
  grep -qx ollama <<<"$LANCES" || echec "Ollama n’est pas lancé, rien à contrôler"
  joint passerelle 4000 || echec "la passerelle ne répond pas, contrôle impossible"
  echo "passerelle : joignable"
  for m in ollama:11434 llama-server:8080 assistant-reranker:8080; do
    grep -qx "${m%:*}" <<<"$LANCES" || continue
    joint "${m%:*}" "${m#*:}" && echec "${m%:*} est joignable"
    echo "${m%:*} : injoignable"
  done ;;
journal)   # une demande avec un mot unique, puis ce mot cherché dans toute la base
  MOT=temoin-$(openssl rand -hex 8)
  CLE=$(grep -m1 '^CLE_CHAT' .env | cut -d= -f2 | tr -d '\r')
  AVANT=$(compter LiteLLM_SpendLogs)
  CORPS="{\"model\": \"orvanne-texte\", \"max_completion_tokens\": 32, \"messages\": [{\"role\": \"user\", \"content\": \"Répétez : $MOT\"}]}"
  export CLE CORPS   # transmis par leur nom : la clé ne paraît pas dans la liste des programmes
  docker compose exec -T -e CLE -e CORPS passerelle python3 -c 'import os, urllib.request as r
r.urlopen(r.Request("http://localhost:4000/v1/chat/completions", os.environ["CORPS"].encode(), {"Authorization": "Bearer " + os.environ["CLE"], "Content-Type": "application/json"}), timeout=180).read()' </dev/null ||
    echec "la passerelle a refusé la demande, contrôle impossible"
  for _ in $(seq 60); do APRES=$(compter LiteLLM_SpendLogs); [ "$APRES" -gt "$AVANT" ] && break; sleep 1; done
  [ "$APRES" -gt "$AVANT" ] || echec "l’appel n’est pas au journal, contrôle impossible"
  echo "appel inscrit au journal : oui"
  COPIE=$(base pg_dump -U litellm -d litellm --data-only --inserts </dev/null)
  grep -qF "$MOT" <<<"$COPIE" && echec "le texte est dans la base"
  echo "texte de l’appel dans la base : absent" ;;
sauvegarde)   # la sauvegarde se restaure, dans une base à part
  FICHIER=$(bash production/sauvegarder.sh)
  base dropdb -U litellm --if-exists essai_restauration </dev/null 2>/dev/null
  base createdb -U litellm essai_restauration </dev/null
  base pg_restore -U litellm -d essai_restauration --exit-on-error < "$FICHIER"
  for t in LiteLLM_VerificationToken LiteLLM_TeamTable; do
    N=$(compter "$t") R=$(compter "$t" essai_restauration)
    [ "$N" -gt 0 ] && [ "$N" = "$R" ] || echec "$t : $N lignes, $R après restauration"
  done
  base dropdb -U litellm essai_restauration </dev/null
  echo "sauvegarde restaurée à part : clés et équipes au complet" ;;
*) echec "précisez moteurs, journal ou sauvegarde" ;;
esac
echo "Preuve du $(date '+%d/%m/%Y à %H:%M')"
