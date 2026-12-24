#!/usr/bin/env bash
# Cherche un texte partout où la passerelle et Langfuse écrivent, et compte par endroit.
# À la racine du dépôt : bash passerelle/chercher-texte.sh <texte>
# Sort en erreur si le texte est trouvé, ou si un endroit n’a pas pu être lu.
set -euo pipefail
cd "$(dirname "$0")/.."
TEXTE=${1:?texte à chercher}
total=0

# grep rend 1 quand il ne trouve rien : ce n’est pas une panne
lignes() { grep -a -c -F -- "$TEXTE" || [ $? -eq 1 ]; }
noter() { printf '%s : %s\n' "$1" "$2"; total=$((total + $2)); }
dans() { docker compose exec -T "$@" < /dev/null; }
clickhouse() {
  dans traces-clickhouse sh -c \
    'clickhouse-client --user "$CLICKHOUSE_USER" --password "$CLICKHOUSE_PASSWORD" -q "$1"' _ "$1"
}
fichiers() { # fichiers <service> <dossier> : les fichiers d’un volume, compressés ou non
  docker run --rm --volumes-from "$(docker compose ps -q "$1"):ro" -e TEXTE="$TEXTE" \
    --entrypoint bash postgres:19 -c '
      while IFS= read -r -d "" f; do
        if grep -qaF -- "$TEXTE" "$f" || gzip -cd "$f" 2>/dev/null | grep -qaF -- "$TEXTE"
        then echo "$TEXTE"; fi
      done < <(find "$1" -type f -print0)' _ "$2" | lignes
}

# 1. ClickHouse : toutes les tables des traces, et ses journaux internes
tables=$(clickhouse "select database || '.' || name from system.tables where engine != 'Null' and
  engine not like '%View' and (database = 'default' or database = 'system' and name like '%\_log%')")
trouve=0
for t in $tables; do
  n=$(clickhouse "select * from $t format JSONEachRow" | lignes)
  trouve=$((trouve + n))
done
noter "ClickHouse, toutes ses tables" "$trouve"

# 2. Le stockage objet : les événements bruts
n=$(fichiers traces-minio /data); noter "MinIO, les événements bruts" "$n"

# 3. Redis : la file d’attente et le cache
mdp=$(grep '^TRACES_REDIS_MOT_DE_PASSE=' .env | cut -d= -f2)
n=$(dans -e REDISCLI_AUTH="$mdp" traces-redis sh -c '
  redis-cli --scan | while IFS= read -r c; do
    case $(redis-cli type "$c" < /dev/null) in
      string) redis-cli get "$c" ;; hash) redis-cli hgetall "$c" ;; set) redis-cli smembers "$c" ;;
      list) redis-cli lrange "$c" 0 -1 ;; zset) redis-cli zrange "$c" 0 -1 ;; stream) redis-cli xrange "$c" - + ;;
    esac < /dev/null
  done' | lignes)
noter "Redis, la file et le cache" "$n"

# 4. Les deux bases PostgreSQL : le journal des appels est dans la première
n=$(dans passerelle-base pg_dump -U litellm -d litellm --data-only --inserts | lignes)
noter "PostgreSQL de la passerelle" "$n"
n=$(dans traces-base pg_dump -U langfuse -d langfuse --data-only --inserts | lignes)
noter "PostgreSQL de Langfuse" "$n"

# 5. Les journaux des huit services, et ceux que ClickHouse écrit dans un fichier
n=$(docker compose logs --no-color passerelle passerelle-base traces-web traces-worker \
  traces-clickhouse traces-minio traces-redis traces-base 2>&1 | lignes)
noter "Les journaux de Docker" "$n"
n=$(fichiers traces-clickhouse /var/log/clickhouse-server); noter "Les journaux de ClickHouse" "$n"

echo "Total : $total"
[ "$total" -eq 0 ]
