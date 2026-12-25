# Les outils de contrôle, lancés depuis leur image : rien à installer sur le poste.
#   source production/outils.sh
# Eux aussi sont fixés par leur empreinte : un outil de contrôle piégé contrôlerait bien mal.
IMAGE_COSIGN=ghcr.io/sigstore/cosign/cosign:v3.1.7@sha256:14c59b6bf8c81a92558aef3628978860e0ca4997797cff8d1bb363d61266134d
IMAGE_SYFT=anchore/syft:v1.58.0@sha256:1be4f32a53fdf0e20751603b88a26853044648089a017cc5cad7f5778a9fda03
IMAGE_GRYPE=anchore/grype:v0.124.0@sha256:4a04a5aa499cf7b31034a7a64adc098d642ab35b76535db878503dfacf8e9a77

# Vérifier une signature.
cosign() { docker run --rm "$IMAGE_COSIGN" "$@"; }

# Écrire l’inventaire d’une image, lue directement dans son registre.
syft() { docker run --rm "$IMAGE_SYFT" --quiet "$@"; }

# Comparer un inventaire aux failles connues. La base des failles reste dans le volume grype-base.
grype() { docker run --rm -i -e GRYPE_DB_CACHE_DIR=/base -v grype-base:/base "$IMAGE_GRYPE" --quiet "$@"; }
