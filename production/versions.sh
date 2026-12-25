#!/bin/bash
# Chaque image du projet a-t-elle une version et une empreinte ? Lit les fichiers Compose, les Dockerfile et outils.sh.
#   bash production/versions.sh
# Une image dont l’éditeur ne publie aucune version garde son empreinte, et sa ligne finit par « # sans version : raison ».
# Code de sortie 1 si une image n’est pas fixée, ou si aucune image n’est trouvée. Ne demande ni Docker ni réseau.
cd "$(dirname "$0")/.." || exit 1
vues=0; manque=0
while IFS=: read -r fichier ligne image; do
  vues=$((vues + 1))
  image=${image#*image: }; image=${image#[Ff][Rr][Oo][Mm] }; image=${image#IMAGE_*=}; reste=${image#* }; image=${image%% *}
  nom=${image%@*}; empreinte=${image##*@sha256:}
  if [[ ! $image =~ @sha256:[0-9a-f]{64}$ ]]; then etat="SANS EMPREINTE"; manque=$((manque + 1))
  elif [[ ! ${nom##*/} =~ :.*[0-9] && $reste != *"# sans version :"* ]]; then etat="SANS VERSION"; manque=$((manque + 1))
  else etat=${empreinte:0:12}; fi
  printf '%-36s %-46s %s\n' "$fichier:$ligne" "$nom" "$etat"
done < <(grep -rnE --include='*.yaml' --include='*.yml' --include=Dockerfile --include='Dockerfile.*' --include=outils.sh \
  --exclude-dir=node_modules '^ *image: |^[Ff][Rr][Oo][Mm] |^IMAGE_[A-Z]+=' . | sed 's|^\./||' | sort -t: -k1,1 -k2,2n)
if [ "$vues" -eq 0 ]; then echo "Aucune image trouvée : rien n’est contrôlé"; exit 1; fi
if [ "$manque" -gt 0 ]; then echo "$manque à fixer"; exit 1; fi
echo "Toutes les images sont fixées"
