#!/usr/bin/env bash
# The prompt writer machine on GPU.ai (ai/writer/Dockerfile). Started by GPU.ai as the image's command.
#
#   model       WRITER_MODEL (a Hugging Face GGUF, repo:quant), downloaded at every start onto the
#               instance's own disk by llama.cpp's server, then all of it on the GPU
#   address     a Cloudflare quick tunnel to the front door on :8080 (writer.js), published in R2
#               (state/writer-machine.json); the AI machine finds it there
#   off         the front door asks the site to end the instance after WRITER_IDLE_MINUTES without a
#               prompt to write; GPU.ai ends it after a few hours whatever happens
#
# Required env: GATEWAY_SECRET, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, SITE_URL, MACHINE_NAME.
# Optional: WRITER_MODEL, WRITER_CONTEXT, WRITER_IDLE_MINUTES, HF_TOKEN.
set -euo pipefail

: "${GATEWAY_SECRET:?GATEWAY_SECRET is required}"
MODEL="${WRITER_MODEL:-llmfan46/gemma-4-26B-A4B-it-ultra-uncensored-heretic-GGUF:Q4_K_M}"
URL_FILE=/opt/machine-url
log() { echo "[writer] $*"; }
mkdir -p /opt/models
rm -f "$URL_FILE"

log "opening the tunnel"
( /usr/local/bin/cloudflared tunnel --no-autoupdate --url http://127.0.0.1:8080 2>&1 \
    | while IFS= read -r line; do
        echo "[tunnel] $line"
        if [ ! -s "$URL_FILE" ] && [[ "$line" =~ (https://[a-z0-9-]+\.trycloudflare\.com) ]]; then
          echo "${BASH_REMATCH[1]}" > "$URL_FILE"
          log "the tunnel is up at ${BASH_REMATCH[1]}"
        fi
      done ) &

# The model: downloaded by the server itself (-hf), every layer on the GPU, no picture reader (words only).
log "downloading and loading $MODEL"
( env -u LLAMA_ARG_HOST -u LLAMA_ARG_PORT -u GATEWAY_SECRET -u R2_SECRET_ACCESS_KEY LLAMA_CACHE=/opt/models \
    /app/llama-server -hf "$MODEL" --no-mmproj --host 127.0.0.1 --port 8081 \
      -ngl 999 -c "${WRITER_CONTEXT:-16384}" -np 1 -fa on --jinja --no-webui ) 2>&1 | sed -u 's/^/[llama] /' &

log "starting the front door on :8080"
exec env -u HF_TOKEN PORT=8080 LLAMA_URL=http://127.0.0.1:8081 \
  MACHINE_URL_FILE="$URL_FILE" MACHINE_NAME="${MACHINE_NAME:-orbit-ai-writer}" WRITER_MODEL="$MODEL" \
  /opt/node/bin/node /opt/gate/src/writer.js
