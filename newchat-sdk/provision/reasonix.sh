#!/bin/sh
# Reasonix provisioning：渲染 ~/.reasonix/config.toml 与 ~/.reasonix/.env
# 模型/BaseURL/Key 来自 llm-config：agents/reasonix/.env 的 REASONIX_* 优先，其次根 .env 的 LLM_*
set -eu

TPL=/opt/agent-set/reasonix/config
DEST="${HOME:-/root}/.reasonix"
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent reasonix --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent reasonix --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent reasonix --field apiKey)

export MODEL BASE_URL API_KEY
mkdir -p "$DEST"
node "$BIN/render-config.mjs" "$TPL/config.toml.tpl" "$DEST/config.toml"
node "$BIN/render-config.mjs" "$TPL/env.tpl" "$DEST/.env"

echo "[provision:reasonix] model=$MODEL base_url=$BASE_URL" >&2