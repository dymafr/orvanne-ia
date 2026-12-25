#!/bin/bash
# Remet une base dans l’état d’une sauvegarde : bash production/restaurer.sh production/sauvegardes/<fichier>.dump
# Ce qui a été écrit depuis la sauvegarde est perdu. L’application reste arrêtée : remettez d’abord l’image
# qui allait avec cette sauvegarde, puis relancez-la.
set -euo pipefail
cd "$(dirname "$0")/.."
fichier=${1:?un fichier de production/sauvegardes}
test -s "$fichier"

nom=$(basename "$fichier")
base=${nom%%-*}
utilisateur=$base application=$base
case "$base" in
passerelle) utilisateur=litellm ;;
courriers | assistant | chat) ;;
*) echo "Base inconnue : $base" >&2; exit 2 ;;
esac
dans() { docker compose exec -T "$base-base" "$@"; }

# 1. La sauvegarde dans une base neuve, à part. Si le fichier est abîmé, on s’arrête ici, et rien n’a changé.
dans dropdb -U "$utilisateur" --if-exists "${utilisateur}_neuve" </dev/null
dans createdb -U "$utilisateur" "${utilisateur}_neuve" </dev/null
dans pg_restore -U "$utilisateur" -d "${utilisateur}_neuve" --single-transaction < "$fichier"

# 2. L’échange : l’application s’arrête, la base neuve prend la place de l’ancienne.
docker compose stop "$application"
dans dropdb -U "$utilisateur" --force "$utilisateur" </dev/null
dans psql -U "$utilisateur" -d postgres -q -c "alter database ${utilisateur}_neuve rename to $utilisateur" </dev/null
echo "Base $base restaurée depuis $nom"
