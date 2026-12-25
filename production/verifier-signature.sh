#!/bin/bash
# L’image de la passerelle sort-elle bien de la chaîne de publication de LiteLLM ?
#   bash production/verifier-signature.sh [branche]
# L’identité attendue est exacte : ce dépôt, ce fichier de publication, cette branche. Jamais une expression large.
cd "$(dirname "$0")/.." || exit 1
source production/outils.sh
IMAGE=$(grep -o -m1 'ghcr.io/berriai/litellm[^ ]*' compose.yaml)
[ -n "$IMAGE" ] || { echo "LiteLLM introuvable dans compose.yaml"; exit 1; }
PUBLICATION=https://github.com/BerriAI/project-releaser/.github/workflows/release.yml
BRANCHE=${1:-main}

cosign verify --output text \
  --certificate-identity "$PUBLICATION@refs/heads/$BRANCHE" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  "$IMAGE" > /dev/null   # le détail en JSON, pour un programme
