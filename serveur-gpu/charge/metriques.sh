#!/bin/bash
# Chaque seconde : les demandes en cours, celles qui attendent, et la part du cache KV occupée. Ctrl+C pour arrêter.
echo "num_requests_running   num_requests_waiting   kv_cache_usage_perc"
while sleep 1; do
  curl -s http://127.0.0.1:8000/metrics | awk '
    /^vllm:num_requests_running[{]/ { cours = $NF }
    /^vllm:num_requests_waiting[{]/ { attente = $NF }
    /^vllm:kv_cache_usage_perc[{]/  { cache = $NF }
    END { printf "%11d %22d %22.0f %%\n", cours, attente, cache * 100 }'
done
