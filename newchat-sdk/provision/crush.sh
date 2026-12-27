#!/bin/sh
# Crush provisioning：由模板渲染 ~/.config/crush/crushrc（provider/model 默认值）
# 模型/BaseURL/Key 来自 llm-config：agents/crush/.env 的 CRUSH_* 优先，其次根 .env 的 LLM_*
set -eu

TPL=/opt/agent-set/crush/config
DEST="${HOME:-/root}/.config/crush"
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent crush --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent crush --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent crush --field apiKey)

export MODEL BASE_URL API_KEY
node "$BIN/render-config.mjs" "$TPL/crushrc.tpl" "$DEST/crushrc"

echo "[provision:crush] model=$MODEL base_url=$BASE_URL" >&2