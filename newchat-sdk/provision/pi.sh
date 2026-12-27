#!/bin/sh
# Pi provisioning：渲染 ~/.pi/agent/models.json（provider）与 settings.json（默认模型）
# 模型/BaseURL/Key 来自 llm-config：agents/pi/.env 的 PI_* 优先，其次根 .env 的 LLM_*
set -eu

TPL=/opt/agent-set/pi/config
DEST="${HOME:-/root}/.pi/agent"
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent pi --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent pi --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent pi --field apiKey)

export MODEL BASE_URL API_KEY
mkdir -p "$DEST"
node "$BIN/render-config.mjs" "$TPL/models.json.tpl" "$DEST/models.json"
node "$BIN/render-config.mjs" "$TPL/settings.json.tpl" "$DEST/settings.json"

echo "[provision:pi] model=$MODEL base_url=$BASE_URL" >&2