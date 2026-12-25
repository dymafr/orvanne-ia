#!/bin/bash
# Corrige les adresses du chat dans un annuaire qui existe déjà : le fichier du domaine n’est lu qu’à la création.
set -euo pipefail
cd "$(dirname "$0")/.."
ADRESSE=$(grep '^CHAT_ADRESSE=' .env | cut -d= -f2)
docker compose exec -T -e ADRESSE="$ADRESSE" annuaire bash -c '
  k=/opt/keycloak/bin/kcadm.sh
  trap "rm -f ~/.keycloak/kcadm.config" EXIT
  $k config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" 2>/dev/null
  id=$($k get clients -r orvanne -q clientId=chat --fields id --format csv --noquotes)
  $k update "clients/$id" -r orvanne \
    -s "redirectUris=[\"$ADRESSE/oauth/oidc/callback\"]" \
    -s "webOrigins=[\"$ADRESSE\"]" \
    -s "attributes.\"post.logout.redirect.uris\"=$ADRESSE/auth"
  $k get "clients/$id" -r orvanne --fields redirectUris,webOrigins'
