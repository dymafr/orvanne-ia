#!/bin/bash
# Sauvegarde les bases d’Orvanne : bash production/sauvegarder.sh [passerelle | courriers | assistant | chat | tout]
# Sans argument : la passerelle. La sortie donne le nom de chaque fichier écrit, et rien d’autre.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077   # ces fichiers contiennent des données : le propriétaire seul les lit
mkdir -p production/sauvegardes

sauvegarder() {
  local base=$1 utilisateur=$1 fichier
  if [ "$base" = passerelle ]; then utilisateur=litellm; fi
  fichier=production/sauvegardes/$base-$(date +%Y-%m-%d-%Hh%M%S).dump
  docker compose exec -T "$base-base" pg_dump -U "$utilisateur" -d "$utilisateur" --format=custom </dev/null > "$fichier.partiel"
  docker compose exec -T "$base-base" pg_restore --list < "$fichier.partiel" > /dev/null   # le fichier se relit
  mv "$fichier.partiel" "$fichier"
  echo "$fichier"
}

case "${1:-passerelle}" in
passerelle | courriers | assistant | chat) sauvegarder "${1:-passerelle}" ;;
tout)
  lancees=$(docker compose ps --services --status running)
  manque=0
  for base in passerelle courriers assistant chat; do
    if grep -qx "$base-base" <<<"$lancees"; then
      sauvegarder "$base"
    else
      echo "ATTENTION : $base-base est arrêtée, elle n’est pas sauvegardée" >&2
      manque=1
    fi
  done
  exit $manque ;;
*) echo "Précisez passerelle, courriers, assistant, chat ou tout" >&2; exit 2 ;;
esac
