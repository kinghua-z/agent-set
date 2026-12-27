#!/bin/sh
# Jcode provisioning：无模板，直接用解析后的值注册 provider（jcode 只支持 CLI 配置）
# 模型/BaseURL/Key 来自 llm-config：agents/jcode/.env 的 JCODE_* 优先，其次根 .env 的 LLM_*
set -eu

BIN=/opt/newchat/bin

MODEL=$(node "$BIN/llm-config.mjs" --agent jcode --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent jcode --field baseUrl)
API_KEY=$(node "$BIN/llm-config.mjs" --agent jcode --field apiKey)

mkdir -p "${HOME:-/root}/.jcode" "${HOME:-/root}/.config/jcode"
printf '%s' "$API_KEY" | jcode provider add oneapi \
  --base-url "$BASE_URL" --model "$MODEL" \
  --api-key-stdin --set-default --overwrite

echo "[provision:jcode] model=$MODEL base_url=$BASE_URL" >&2