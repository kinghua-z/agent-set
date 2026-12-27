#!/bin/sh
# Hermes provisioning：由模板渲染 ~/.hermes/config.yaml 与 ~/.hermes/.env
# 模型/BaseURL/Key 来自 llm-config：agents/hermes/.env 的 HERMES_* 优先，其次根 .env 的 LLM_*
set -eu

DEST="${HOME:-/root}/.hermes"
TPL=/opt/agent-set/hermes/config
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent hermes --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent hermes --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent hermes --field apiKey)

export MODEL BASE_URL API_KEY
mkdir -p "$DEST"
node "$BIN/render-config.mjs" "$TPL/config.yaml.tpl" "$DEST/config.yaml"
node "$BIN/render-config.mjs" "$TPL/env.tpl" "$DEST/.env"

echo "[provision:hermes] model=$MODEL base_url=$BASE_URL" >&2