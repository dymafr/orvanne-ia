#!/bin/bash
# Le banc de vLLM, palier par palier : de plus en plus de demandes à la fois. Sur le serveur, depuis serveur-gpu/.
#   bash charge/paliers.sh                                 les quatre paliers, à la longueur d’Orvanne
#   LUS=3796 PALIERS=60 VAGUES=2 bash charge/paliers.sh    un seul palier, avec des demandes plus longues
set -euo pipefail
LUS=${LUS:-1500}                # jetons lus par demande
ECRITS=${ECRITS:-300}           # jetons écrits par demande
PALIERS=${PALIERS:-"1 8 20 40"} # demandes à la fois
VAGUES=${VAGUES:-4}             # chaque palier envoie quatre fois plus de demandes, dix au moins

IMAGE=vllm/vllm-openai-cpu:v0.35.0@sha256:b7ab9181b53ef5c88629acc750b1a701658b92aa10c4d916cca53d7282308710
MODELE=mistralai/Ministral-3-8B-Instruct-2512
COMMIT=d2ff65a33fc5f72d77a65a2bc366feefd44ca320
DECOUPAGE=/root/.cache/huggingface/hub/models--${MODELE//\//--}/snapshots/$COMMIT

source .env
export OPENAI_API_KEY=$VLLM_API_KEY   # le nom que lit le banc
RESULTATS=charge/resultats/$(date +%Y%m%d-%H%M%S)
mkdir -p "$RESULTATS"

for n in $PALIERS; do
  demandes=$((n * VAGUES > 10 ? n * VAGUES : 10))
  # La graine vient de l’horloge : des textes neufs à chaque palier, que le cache ne connaît pas.
  docker run --rm --name banc --cpus 2 --network host -e OPENAI_API_KEY -e HF_HUB_OFFLINE=1 \
    -v serveur-gpu_modeles:/root/.cache/huggingface --entrypoint vllm $IMAGE \
    bench serve --backend openai-chat --endpoint /v1/chat/completions \
    --base-url http://127.0.0.1:8000 \
    --model $MODELE --tokenizer "$DECOUPAGE" --served-model-name ministral-3-8b \
    --dataset-name random --random-input-len "$LUS" --random-output-len "$ECRITS" --ignore-eos \
    --num-prompts $demandes --max-concurrency "$n" --num-warmups $((n < 8 ? n : 8)) \
    --seed "$(date +%s)" --percentile-metrics ttft,tpot --metric-percentiles 95 \
    > "$RESULTATS/$n.txt" 2>&1 || { tail -20 "$RESULTATS/$n.txt"; exit 1; }
  sed -n '/Serving Benchmark Result/,$p' "$RESULTATS/$n.txt"
done

# Le bilan : une ligne par palier.
echo
printf "%-12s%-30s%s\n" "ensemble" "premier jeton, 95e centile" "débit"
for n in $PALIERS; do
  awk -v n="$n" '/^P95 TTFT/ { attente = sprintf("%.2f s", $NF / 1000) } /^Output token throughput/ { debit = $NF }
    END { printf "%-12d%-30s%.0f jetons/s\n", n, attente, debit }' "$RESULTATS/$n.txt"
done
