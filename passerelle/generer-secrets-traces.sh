#!/usr/bin/env bash
# Ajoute au .env les secrets de Langfuse, au hasard. À lancer une seule fois, avant le premier démarrage.
# À la racine du dépôt : bash passerelle/generer-secrets-traces.sh
set -euo pipefail
cd "$(dirname "$0")/.."
# Déjà fait ? On s’arrête : PostgreSQL garde son premier mot de passe.
if grep -q '^TRACES_' .env; then echo "Secrets déjà présents : rien n’a changé."; exit 0; fi

ajouter() { echo "$1=$2$(openssl rand -hex 32)" >> .env; echo "$1 : ajouté"; }
ajouter LANGFUSE_PUBLIC_KEY pk-lf-
ajouter LANGFUSE_SECRET_KEY sk-lf-
for nom in SALT ENCRYPTION_KEY NEXTAUTH_SECRET BASE_MOT_DE_PASSE CLICKHOUSE_MOT_DE_PASSE \
  REDIS_MOT_DE_PASSE MINIO_MOT_DE_PASSE CLAIRE_MOT_DE_PASSE; do
  ajouter "TRACES_$nom" ""
done
