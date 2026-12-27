# bin

容器入口和 CLI 工具。

## newchat-entrypoint.sh

容器 PID 1 的前置脚本。启动顺序：
1. Phase 0: 从 NewChat 服务端下载 `agent-runtime.mjs`
2. Phase 1: provisioning（首次注册/已注册跳过）
3. Phase 1.5: `node "$RUNTIME_PATH" credential set` 写入 runtime 自己的 credential store
4. Phase 1.6: 执行 `newchat-sdk/provision/<adapter>.sh`（存在才执行；模板渲染 / CLI 配置）
5. Phase 1.66: 导出 `NEWCHAT_REPLY_MODE`（`newchat.json` 的 `runtime.reply_mode`，默认 `stdout`）
6. Phase 1.7: Agent 特定补丁（如 DSH 模型名替换）
7. Phase 1.8: 启动 runtime updater（启动后先检查一次，之后默认每 30 分钟轮询；`NEWCHAT_RUNTIME_CHECK_INTERVAL` 可覆盖）
8. Phase 2: `exec node "$RUNTIME_PATH" daemon`

> `/newchat-config.json` **每次启动都会**同步到 `/data/newchat/config.json`（注册流程不写该文件），
> 否则 `runtime.*` 配置（context_replay、reply_mode 等）的改动永远不会生效。

> runtime 用 `process.argv[1] === fileURLToPath(import.meta.url)` 判断入口，**经软链调用会静默退出 0**。
> 因此：脚本内一律用 `$RUNTIME_PATH` 真实路径；`/usr/local/bin/agent-runtime` 写成 `exec node "$RUNTIME_PATH" "$@"` 的包装脚本（不是软链）。

## llm-config.mjs

LLM 配置唯一入口。优先级（字段级）：`<AGENT>_MODEL/_BASE_URL/_API_KEY` → `LLM_*` / `LLM_<PROFILE>_*` → 报错退出 2。
- `--agent <name>` 指定 Agent（决定覆盖变量前缀）
- `--field model|baseUrl|apiKey` 输出单值；`--json` 输出完整结果（含 sources）
- profile 来源：`/data/newchat/config.json` 的 `llm.profile` → `<AGENT>_PROFILE` → `default`

## render-config.mjs

模板渲染：`node render-config.mjs <template> <target> [--mode 600]`。
`${VAR}` 取自环境变量，缺失即退出 2；内容未变跳过写入；默认权限 600。

## newchatctl.mjs

CLI 注册和管理工具。子命令：
- `register-bind` — 用 personal_link 注册 Agent，并把凭证写入 runtime（`lib/runtime.mjs`）
- `credential-set` — 手动写入 credential（同样经 runtime）
- `status` — 查询 provisioning 状态
- `reset` — 清除状态重新注册

## healthcheck.mjs

Docker healthcheck 脚本。检查 agent 状态是否为 `provisioned` 或 `daemon_running`，以及本地是否仍有注册凭证（`registered`）。