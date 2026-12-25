#!/bin/bash
# Le modèle du poste est-il celui de la fiche, et celui du registre d’Ollama ?
#   bash production/verifier-modele.sh granite4.2:8b
# Deux empreintes, comparées en entier : celle des poids, et l’identifiant d’Ollama, qui couvre aussi le gabarit.
# Une empreinte absente, incomplète ou différente : le script sort en erreur.
cd "$(dirname "$0")/.." || exit 1
MODELE=${1:?donnez un modèle, par exemple granite4.2:8b}
REGISTRE=https://registry.ollama.ai/v2/library/${MODELE%:*}/manifests/${MODELE#*:}
OLLAMA=http://localhost:11434
BLOBS=/root/.ollama/models/blobs
ecart=0

colonne() { awk -F ' *[|] *' -v m="\`$MODELE\`" -v n="$1" '$2 == m { print $n }' production/modeles.md | tr -d '`'; }

comparer() {   # un titre, puis l’empreinte de la fiche, celle du registre et celle du poste
  printf '%s\n  fiche     %s\n  registre  %s\n  poste     %s\n' "$1" "${2:-absente}" "${3:-introuvable}" "${4:-absente}"
  [[ $2 =~ ^[0-9a-f]{64}$ && $2 == "$3" && $2 == "$4" ]] || ecart=1
}

poids=$(colonne 5); identifiant=$(colonne 7)
[ -n "$poids" ] || { echo "$MODELE n’est pas dans la fiche"; exit 1; }

manifeste=$(mktemp); trap 'rm -f "$manifeste"' EXIT
curl -fsS "$REGISTRE" > "$manifeste" && [ -s "$manifeste" ] || { echo "Le registre d’Ollama ne répond pas"; exit 1; }

comparer "Les poids" "$poids" \
  "$(grep -o 'image.model","digest":"sha256:[0-9a-f]*' "$manifeste" | cut -d: -f3)" \
  "$(docker compose exec -T ollama sha256sum "$BLOBS/sha256-$poids" | cut -c1-64)"
comparer "L’identifiant, qui couvre le gabarit" "$identifiant" \
  "$(sha256sum < "$manifeste" | cut -c1-64)" \
  "$(curl -fsS "$OLLAMA/api/tags" | grep -o "\"name\":\"$MODELE\"[^}]*" | grep -o '"digest":"[0-9a-f]*' | cut -d'"' -f4)"

if [ "$ecart" -ne 0 ]; then echo "ÉCART : à comprendre avant de s’en servir"; exit 1; fi
echo "Le même modèle partout"
