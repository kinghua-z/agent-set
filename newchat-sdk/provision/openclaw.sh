#!/bin/sh
# OpenClaw provisioning：把根 .env 的 LLM 配置写入 openclaw.json 的 provider/model。
# 保留 openclaw 运行时写入的其它字段（只合并模型相关配置）。
set -eu

BIN=/opt/newchat/bin
DEST="${HOME:-/home/node}/.openclaw/openclaw.json"

MODEL=$(node "$BIN/llm-config.mjs" --agent openclaw --field model)
BASE_URL=$(node "$BIN/llm-config.mjs" --agent openclaw --field baseUrl)

mkdir -p "$(dirname "$DEST")" "${HOME:-/home/node}/.openclaw/logs"

node - "$DEST" "$MODEL" "$BASE_URL" <<'NODE'
const fs = require('fs');
const [dest, model, baseUrl] = process.argv.slice(2);

let cfg = {};
try {
  cfg = JSON.parse(fs.readFileSync(dest, 'utf8'));
} catch {
  // 首次启动：生成最小配置
}

const id = `openai/${model}`;
cfg.agents ??= {};
cfg.agents.defaults ??= {};
cfg.agents.defaults.model = { primary: id };
cfg.agents.defaults.models = { [id]: {} };

cfg.models ??= {};
cfg.models.providers ??= {};
cfg.models.providers.openai = {
  ...(cfg.models.providers.openai || {}),
  api: 'openai-completions',
  baseUrl,
  models: [{ id: model, name: model, reasoning: true }],
};

fs.writeFileSync(dest, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
console.error(`[provision:openclaw] model=${model} base_url=${baseUrl}`);
NODE