#!/bin/sh
# MiMo Code provisioning：渲染 ~/.config/mimocode/mimocode.jsonc（自定义 OpenAI 兼容 provider）
# 无需登录：默认的 xiaomi/* 通道需要认证，自定义 provider 直接可用
# 模型/BaseURL/Key 来自 llm-config：agents/mimo-code/.env 的 MIMO_CODE_* 优先，其次根 .env 的 LLM_*
set -eu

TPL=/opt/agent-set/mimo-code/config
DEST="${HOME:-/root}/.config/mimocode"
BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent mimo-code --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent mimo-code --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent mimo-code --field apiKey)

export MODEL BASE_URL API_KEY
node "$BIN/render-config.mjs" "$TPL/mimocode.jsonc.tpl" "$DEST/mimocode.jsonc"

echo "[provision:mimo-code] model=$MODEL base_url=$BASE_URL" >&2