#!/bin/sh
# Claude Code provisioning：拷贝静态 settings.json（权限 bypass）
# 模型/BaseURL/Key 由 entrypoint 导出为 ANTHROPIC_*，取自 llm-config
set -eu

DEST="${HOME:-/root}/.claude"
mkdir -p "$DEST"
cp -f /opt/agent-set/claude-code/config/settings.json "$DEST/settings.json"

echo "[provision:claude-code] settings copied" >&2