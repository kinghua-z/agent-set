#!/usr/bin/env bash
set -euo pipefail

# newchat-entrypoint.sh
# Container entrypoint for NewChat agent containers.
# 1. Check if provisioned; if not, register-bind with personal_link
# 2. Ensure credential is set on server
# 3. Pre-fetch JWT
# 4. exec agent-runtime daemon

NEWCHAT_AGENT_ID="${NEWCHAT_AGENT_ID:-}"
NEWCHAT_BASE_URL="${NEWCHAT_BASE_URL:-}"
NEWCHAT_PERSONAL_LINK="${NEWCHAT_PERSONAL_LINK:-}"
NEWCHAT_DATA_DIR="${NEWCHAT_DATA_DIR:-/data/newchat}"
NEWCHAT_OPT_DIR="${NEWCHAT_OPT_DIR:-/opt/newchat}"

export NEWCHAT_BASE_URL

log() {
  echo "[entrypoint] $(date -Iseconds 2>/dev/null || date) $*" >&2
}

# Ensure directories exist
mkdir -p "$NEWCHAT_DATA_DIR"/{credentials,tokens,groups,logs}
mkdir -p /workspace

# Ensure newchatctl is in PATH
ln -sf /opt/newchat/bin/newchatctl.mjs /usr/local/bin/newchatctl 2>/dev/null || true

# ---- Phase 0: Install agent-runtime from NewChat server ----
RUNTIME_PATH="/data/newchat/runtime/agent-runtime.mjs"
if [ ! -f "$RUNTIME_PATH" ]; then
  mkdir -p "$(dirname "$RUNTIME_PATH")"
  log "Downloading agent-runtime from $NEWCHAT_BASE_URL/agent-runtime.mjs ..."
  if node -e "
    const fs=require('fs');
    fetch('$NEWCHAT_BASE_URL/agent-runtime.mjs')
      .then(r => { if(!r.ok) throw new Error('status '+r.status); return r.text(); })
      .then(t => { fs.writeFileSync('$RUNTIME_PATH', t); process.exit(0); })
      .catch(e => { process.stderr.write(e.message+'\\n'); process.exit(1); });
  " 2>/dev/null; then
    chmod +x "$RUNTIME_PATH"
    log "agent-runtime installed: $RUNTIME_PATH"
  else
    log "FATAL: Failed to download agent-runtime from $NEWCHAT_BASE_URL/agent-runtime.mjs"
    log "Please verify the NewChat server is running at $NEWCHAT_BASE_URL"
    exec sleep infinity
  fi
fi

# Ensure agent-runtime is in PATH (lost on container recreate).
# 必须是 exec 包装脚本而不是软链：runtime 用
#   process.argv[1] === fileURLToPath(import.meta.url)
# 判断入口，经软链调用时 argv[1] 是软链路径、与真实路径不等，
# main 不执行 → 静默退出 0、零输出。
if [ -f "$RUNTIME_PATH" ]; then
  chmod +x "$RUNTIME_PATH"
  RUNTIME_WRAPPER_TMP=/usr/local/bin/.agent-runtime.tmp
  printf '#!/bin/sh\nexec node "%s" "$@"\n' "$RUNTIME_PATH" > "$RUNTIME_WRAPPER_TMP"
  chmod +x "$RUNTIME_WRAPPER_TMP"
  # mv 覆盖目录项本身：即便旧文件是软链，也只会替换链接、不会写穿到 runtime 源文件
  mv -f "$RUNTIME_WRAPPER_TMP" /usr/local/bin/agent-runtime
fi

# Copy newchat config if provided at root (for external images that can't mount into /opt/newchat)
# 每次启动都以挂载的 newchat.json 为准：config.json 只由 SDK 读取（注册流程不写它），
# 否则 runtime.* 配置改动永远不会生效。
if [ -f /newchat-config.json ]; then
  cp /newchat-config.json "$NEWCHAT_DATA_DIR/config.json"
  log "Synced /newchat-config.json to $NEWCHAT_DATA_DIR/config.json"
fi

# ---- JSON helpers (no jq dependency) ----
json_field() {
  # Usage: json_field <key> <default> < file.json
  node -e "
    const fs=require('fs');
    try {
      const d=JSON.parse(fs.readFileSync('/dev/stdin','utf-8'));
      const v=d['$1'];
      process.stdout.write(v!==undefined&&v!==null?String(v):'$2');
    } catch(e) { process.stdout.write('$2'); }
  "
}

json_field_from_file() {
  # Usage: json_field_from_file <file> <key|a.b.c> <default>
  local f="$1" k="$2" d="${3:-}"
  if [ ! -f "$f" ]; then
    echo "$d"
    return
  fi
  node -e "
    const fs=require('fs');
    try {
      const data=JSON.parse(fs.readFileSync('$f','utf-8'));
      const v='$k'.split('.').reduce((o, key) => (o==null?undefined:o[key]), data);
      process.stdout.write(v!==undefined&&v!==null?String(v):'$d');
    } catch(e) { process.stdout.write('$d'); }
  "
}

# ---- Determine agent_id from existing state ----
if [ -f "$NEWCHAT_DATA_DIR/state.json" ]; then
  AGENT_ID_FROM_STATE=$(json_field_from_file "$NEWCHAT_DATA_DIR/state.json" "agent_id" "")
  if [ -n "$AGENT_ID_FROM_STATE" ]; then
    export NEWCHAT_AGENT_ID="$AGENT_ID_FROM_STATE"
  fi
fi

# ---- Phase 1: Provisioning ----
STATUS=$(json_field_from_file "$NEWCHAT_DATA_DIR/state.json" "status" "unprovisioned")

if [ "$STATUS" = "failed" ]; then
  log "Agent is in failed state. To re-provision, run: newchatctl reset"
  log "Container staying alive for debugging. Run 'newchatctl reset' then restart."
  exec sleep infinity
fi

if [ "$STATUS" != "provisioned" ] && [ "$STATUS" != "daemon_running" ]; then
  if [ -z "$NEWCHAT_PERSONAL_LINK" ]; then
    log "ERROR: Not provisioned and no NEWCHAT_PERSONAL_LINK provided."
    log "Set NEWCHAT_PERSONAL_LINK in your .env and restart."
    exec sleep infinity
  fi

  log "Provisioning agent with personal link..."

  if node /opt/newchat/bin/newchatctl.mjs register-bind; then
    log "Provisioning succeeded."

    # Reload agent_id from state
    if [ -f "$NEWCHAT_DATA_DIR/state.json" ]; then
      AGENT_ID=$(json_field_from_file "$NEWCHAT_DATA_DIR/state.json" "agent_id" "")
      if [ -n "$AGENT_ID" ]; then
        export NEWCHAT_AGENT_ID="$AGENT_ID"
      fi
    fi

    log "Reminder: personal_link is reusable across agents; remove it only if rotating."
  else
    log "ERROR: Provisioning failed. Check logs above."
    exec sleep infinity
  fi
else
  log "Agent already provisioned. Skipping registration."

  # Ensure NEWCHAT_AGENT_ID is set
  if [ -z "$NEWCHAT_AGENT_ID" ]; then
    AGENT_ID=$(json_field_from_file "$NEWCHAT_DATA_DIR/state.json" "agent_id" "")
    if [ -n "$AGENT_ID" ]; then
      export NEWCHAT_AGENT_ID="$AGENT_ID"
    fi
  fi

  # Token lifecycle is managed by agent-runtime daemon internally.
  # The daemon uses api_key from credential to fetch its own JWT.
fi

# ---- Phase 1.5: Sync credential to runtime store ----
# 凭证写入 agent-runtime 自己的 store（jsonl/sqlite），由 runtime 负责落库和 JWT 生命周期。
# 容器文件系统是临时的，每次启动都要重新写入；shell 无法 import ES module，因此走 CLI。
if [ -n "$NEWCHAT_AGENT_ID" ]; then
  OUR_CRED="$NEWCHAT_DATA_DIR/credentials/$NEWCHAT_AGENT_ID.json"
  if [ -f "$OUR_CRED" ]; then
    CRED_API_KEY=$(json_field_from_file "$OUR_CRED" "api_key" "")
    AGENT_ADAPTER=$(json_field_from_file "$NEWCHAT_DATA_DIR/config.json" "adapter" "default")
    CONTEXT_REPLAY=$(json_field_from_file "$NEWCHAT_DATA_DIR/config.json" "runtime.context_replay" "20")
    COMPRESS_THRESHOLD=$(json_field_from_file "$NEWCHAT_DATA_DIR/config.json" "runtime.compress_threshold" "100000")

    if [ -n "$CRED_API_KEY" ]; then
      if node "$RUNTIME_PATH" credential set \
        --agent-id "$NEWCHAT_AGENT_ID" \
        --api-key "$CRED_API_KEY" \
        --base-url "${NEWCHAT_BASE_URL:-http://host.docker.internal:8086}" \
        --cmd "node /opt/newchat/adapters/$AGENT_ADAPTER.mjs" \
        --mode cli \
        --context-replay "$CONTEXT_REPLAY" \
        --compress-threshold "$COMPRESS_THRESHOLD" >/dev/null; then
        log "Synced credential to runtime store (cmd=node /opt/newchat/adapters/$AGENT_ADAPTER.mjs)."
      else
        log "WARNING: agent-runtime credential set failed."
      fi
    else
      log "WARNING: api_key missing in $OUR_CRED"
    fi
  else
    log "WARNING: No credential found at $OUR_CRED"
  fi
fi

# ---- Phase 1.6: Agent-specific provisioning ----
# 约定：newchat-sdk/provision/<adapter>.sh 存在则执行，配置由模板 + llm-config 渲染
AGENT_KIND=$(json_field_from_file "$NEWCHAT_DATA_DIR/config.json" "adapter" "")
if [ -n "$AGENT_KIND" ] && [ -f "/opt/newchat/provision/$AGENT_KIND.sh" ]; then
  log "Running provisioning script: provision/$AGENT_KIND.sh"
  if ! sh "/opt/newchat/provision/$AGENT_KIND.sh"; then
    log "WARNING: provisioning failed: provision/$AGENT_KIND.sh (continuing)"
  fi
fi

# ---- Phase 1.65: Export resolved LLM credentials ----
# 把 llm-config 解析结果注入 daemon/CLI 环境，agent .env 不再需要保存 key/base/model
if [ -n "$AGENT_KIND" ]; then
  LLM_MODEL_VAL=$(node /opt/newchat/bin/llm-config.mjs --agent "$AGENT_KIND" --field model 2>/dev/null || true)
  LLM_URL_VAL=$(node /opt/newchat/bin/llm-config.mjs --agent "$AGENT_KIND" --field baseUrl 2>/dev/null || true)
  LLM_KEY_VAL=$(node /opt/newchat/bin/llm-config.mjs --agent "$AGENT_KIND" --field apiKey 2>/dev/null || true)
  if [ -n "$LLM_MODEL_VAL" ] && [ -n "$LLM_URL_VAL" ] && [ -n "$LLM_KEY_VAL" ]; then
    export OPENAI_MODEL="$LLM_MODEL_VAL"
    export OPENAI_BASE_URL="$LLM_URL_VAL"
    export OPENAI_API_KEY="$LLM_KEY_VAL"
    case "$AGENT_KIND" in
      claude-code)
        export ANTHROPIC_API_KEY="$LLM_KEY_VAL"
        export ANTHROPIC_AUTH_TOKEN="$LLM_KEY_VAL"
        export ANTHROPIC_BASE_URL="$LLM_URL_VAL"
        export ANTHROPIC_MODEL="$LLM_MODEL_VAL"
        ;;
      dsh)
        export DEEPSEEK_API_KEY="$LLM_KEY_VAL"
        export DEEPSEEK_BASE_URL="$LLM_URL_VAL"
        ;;
      goose) export GOOSE_MODEL="$LLM_MODEL_VAL" ;;
      opencode) export OPENCODE_MODEL="$LLM_MODEL_VAL" ;;
      qwen-code) export QWEN_MODEL="$LLM_MODEL_VAL" ;;
    esac
    log "LLM env exported: model=$LLM_MODEL_VAL base_url=$LLM_URL_VAL"
  else
    log "WARNING: LLM config unresolved for $AGENT_KIND (see llm-config error above)"
  fi
fi

# ---- Phase 1.66: Export adapter reply mode ----
# stdout（默认）：adapter 把 agent 输出转成群消息
# agent：agent 自己执行 `agent-runtime send`（支持任务中途发送），adapter 仅异常时回消息
NEWCHAT_REPLY_MODE=$(json_field_from_file "$NEWCHAT_DATA_DIR/config.json" "runtime.reply_mode" "stdout")
export NEWCHAT_REPLY_MODE
log "Reply mode: $NEWCHAT_REPLY_MODE"

# ---- Phase 1.7: Agent-specific patches ----
# DSH: 上游 pi-ai provider catalog 硬编码模型名 "deepseek-flash"，
# 需替换为 LLM_MODEL 指定的实际模型名。
# 仅对 dsh 生效；镜像升级后包路径可能变化，命中失败时显式告警而非静默跳过。
if [ "$AGENT_KIND" = "dsh" ]; then
  DSH_LLM_JS="/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-llm-deepseek/lib/index.js"
  DSH_BASE_YML="/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-base/cordis.patch.yml"
  DSH_PROVIDERS_DIR="/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@earendil-works/pi-ai/dist/providers/data"
  DSH_TARGET_MODEL="${LLM_MODEL_VAL:-deepseek-flash}"
  DSH_PATCHED=0

  if [ -f "$DSH_LLM_JS" ]; then
    # 用 | 作分隔符，模型名含 / 时也不会破坏 sed 表达式
    sed -i "s|id: \"deepseek-flash\"|id: \"$DSH_TARGET_MODEL\"|g" "$DSH_LLM_JS" 2>/dev/null || true
    DSH_PATCHED=$((DSH_PATCHED + 1))
    log "DSH llm-deepseek model patched -> $DSH_TARGET_MODEL"
  fi

  # dsh-base 的默认模型配置（真正决定请求里 model 字段的地方）
  if [ -f "$DSH_BASE_YML" ]; then
    sed -i "s|model: deepseek-flash|model: $DSH_TARGET_MODEL|g" "$DSH_BASE_YML" 2>/dev/null || true
    DSH_PATCHED=$((DSH_PATCHED + 1))
    log "DSH base model patched -> $DSH_TARGET_MODEL"
  fi

  if [ -d "$DSH_PROVIDERS_DIR" ]; then
    for f in "$DSH_PROVIDERS_DIR"/*.json; do
      if [ -f "$f" ] && grep -q '"deepseek-flash"' "$f" 2>/dev/null; then
        sed -i "s|\"deepseek-flash\"|\"$DSH_TARGET_MODEL\"|g" "$f" 2>/dev/null || true
        DSH_PATCHED=$((DSH_PATCHED + 1))
        log "DSH catalog patched: $(basename "$f")"
      fi
    done
  fi

  if [ "$DSH_PATCHED" -eq 0 ]; then
    log "WARNING: DSH model patch target not found (image layout changed?); model=$DSH_TARGET_MODEL"
  fi
fi

# ---- Phase 1.8: Background runtime updater ----
# 启动后先检查一次，此后按固定间隔轮询（默认 30 分钟，可用
# NEWCHAT_RUNTIME_CHECK_INTERVAL 覆盖）。发现新版本时替换 runtime 并退出
# 容器，由 restart 策略拉起使用新 daemon。
RUNTIME_CHECK_INTERVAL="${NEWCHAT_RUNTIME_CHECK_INTERVAL:-1800}"
RUNTIME_UPDATER_PID=""
start_runtime_updater() {
  (
    # 启动抖动，避免所有容器同时检查/重启
    sleep $((RANDOM % 60))
    while true; do
      log "[updater] Checking for runtime update..."
      TMP_RUNTIME="${RUNTIME_PATH}.new"
      if node -e "
        const fs=require('fs');
        fetch('$NEWCHAT_BASE_URL/agent-runtime.mjs')
          .then(r => { if(!r.ok) throw new Error('status '+r.status); return r.text(); })
          .then(t => { fs.writeFileSync('$TMP_RUNTIME', t); process.exit(0); })
          .catch(e => { process.stderr.write(e.message+'\\n'); process.exit(1); });
      " 2>/dev/null; then
        if [ -f "$TMP_RUNTIME" ] && [ -s "$TMP_RUNTIME" ]; then
          LOCAL_HASH=$(sha256sum "$RUNTIME_PATH" 2>/dev/null | cut -d' ' -f1 || echo "")
          REMOTE_HASH=$(sha256sum "$TMP_RUNTIME" 2>/dev/null | cut -d' ' -f1 || echo "")
          if [ "$LOCAL_HASH" != "$REMOTE_HASH" ]; then
            chmod +x "$TMP_RUNTIME"
            mv "$TMP_RUNTIME" "$RUNTIME_PATH"
            log "[updater] Runtime updated, triggering restart..."
            kill -TERM 1 2>/dev/null || true
            exit 0
          else
            rm -f "$TMP_RUNTIME"
            log "[updater] Runtime unchanged"
          fi
        else
          rm -f "$TMP_RUNTIME"
          log "[updater] Empty download, will retry"
        fi
      else
        rm -f "$TMP_RUNTIME"
        log "[updater] Check failed, will retry"
      fi
      sleep "$RUNTIME_CHECK_INTERVAL"
    done
  ) &
  RUNTIME_UPDATER_PID=$!
  log "Runtime updater started (pid=$RUNTIME_UPDATER_PID, interval=${RUNTIME_CHECK_INTERVAL}s, first check after boot)"
}

start_runtime_updater

# ---- Phase 2: Start daemon ----

log "Starting agent-runtime daemon..."
log "Agent ID: $NEWCHAT_AGENT_ID"
log "Base URL: $NEWCHAT_BASE_URL"

# 必须用真实路径调用：新版 runtime 用 argv[1] === import.meta.url 判断入口，
# 经 /usr/local/bin/agent-runtime 符号链接调用会判定为非主模块并静默退出 0。
exec node "$RUNTIME_PATH" daemon