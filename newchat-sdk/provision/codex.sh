#!/bin/sh
# Codex provisioning：渲染 ~/.codex/config.toml（模型 / Base URL / 全权限沙箱）
# API Key 由 entrypoint 的 LLM env 导出为 OPENAI_API_KEY
set -eu

TPL=/opt/agent-set/codex/config
DEST="${HOME:-/root}/.codex"
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent codex --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent codex --field baseUrl)

export MODEL BASE_URL
mkdir -p "$DEST"
node "$BIN/render-config.mjs" "$TPL/config.toml.tpl" "$DEST/config.toml"

echo "[provision:codex] model=$MODEL base_url=$BASE_URL" >&2