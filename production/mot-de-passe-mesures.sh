#!/bin/bash
# Écrit production/secrets/mesures : un nom, et un mot de passe haché. Le mot de passe en clair n’est écrit nulle part.
set -euo pipefail
cd "$(dirname "$0")/.."
IMAGE=$(grep -o 'caddy:[^ ]*' production/entree.yaml)
read -rsp "Mot de passe des mesures : " MOT; echo
HACHE=$(printf '%s\n' "$MOT" | docker run --rm -i --network none "$IMAGE" caddy hash-password)
mkdir -p production/secrets && chmod 700 production/secrets
printf 'claire %s\n' "$HACHE" > production/secrets/mesures
chmod 644 production/secrets/mesures   # la porte, sans droits, doit le lire ; le dossier, lui, est fermé
echo "mot de passe haché, rangé dans production/secrets/mesures"
