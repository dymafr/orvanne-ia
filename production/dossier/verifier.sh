#!/bin/bash
# Le schéma dit-il la vérité ? Compare les services des fichiers Compose à ceux du schéma.
#   bash production/dossier/verifier.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DOSSIER=production/dossier

# Ce qui tourne : les services des deux machines, profils compris
orvanne=$(docker compose -f compose.yaml -f production/serveur.yaml --profile "*" config --services)
carte=$(docker compose -f serveur-gpu/compose.yaml -f serveur-gpu/carte.yaml config --services)
reels=$(printf '%s\n' "$orvanne" "$carte" | sort -u)
# Ce que montre le schéma, et ce qu’il laisse de côté en le disant
dessines=$(grep -o 'data-services="[^"]*"' $DOSSIER/architecture.svg | cut -d'"' -f2 | tr ' ' '\n' | sort -u)
ecartes=$(sed -n 's/^\([a-z][a-z-]*\) : .*/\1/p' $DOSSIER/hors-schema.txt | sort -u)

connus=$(printf '%s\n' "$dessines" "$ecartes" | sort -u)
absents=$(comm -23 <(echo "$reels") <(echo "$connus"))
inventes=$(comm -13 <(echo "$reels") <(echo "$connus"))

echo "$(wc -l <<< "$reels") services : $(wc -l <<< "$dessines") sur le schéma, $(wc -l <<< "$ecartes") écartés"
for s in $absents; do echo "ABSENT du schéma : $s"; done
for s in $inventes; do echo "INVENTÉ, rien ne le lance : $s"; done
[ -z "$absents$inventes" ] || exit 1
echo "Le schéma montre ce qui tourne, et rien d’autre."
