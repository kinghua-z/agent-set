# newchat-sdk

所有 Agent 共享的 SDK。以只读 bind mount 方式挂载到每个 Agent 容器。

## adapters/

每个 Agent 一个文件，格式：导入 `base.mjs` 的 `startAdapter`，传入 CLI 命令 + 参数 + 输出解析器。

**base.mjs** — 框架层，不包含任何 Agent 特定逻辑。
- `startAdapter(cmd, args, parseOutput)` — 长连接入口
- `processTask()` — 串行处理每个 task：`JSON.stringify({context,messages})` → spawn Agent CLI → 解析输出 → 转发回复（不做是否回应的过滤，交由 agent 判断）
- `reply_mode`（`NEWCHAT_REPLY_MODE`，来自 `newchat.json` 的 `runtime.reply_mode`）— `stdout`（默认）转发 Agent 输出；`agent` 时 chat 任务改为注入 `instructions` 发送契约、由 Agent 自己调 `agent-runtime send`，adapter 仅异常时回消息；非 chat 任务（summarize）恒走 stdout
- `resolveGroupId()` — `reply_mode=agent` 用：按群名从 `agent-runtime groups` 解析 group_id（`context` 不含 group_id），不唯一则回退 stdout
- `runAgentOneShot()` — 启动 Agent CLI，pipe prompt，捕获 stdout/stderr；超时取 `task.timeout_ms` 留 5s 余量，缺省 480s
- `extractStructuredReplies()` / `stripCodeFences()` — 共享工具函数，被各 adapter 的 parser 使用

## bin/

CLI 工具和容器入口。
- `newchat-entrypoint.sh` — 容器 PID 1 的前置脚本：下载 runtime → provisioning → 同步 credential → 执行 `provision/<adapter>.sh` → Agent 特定补丁 → 启动 runtime updater → exec daemon
- `newchatctl.mjs` — CLI 工具：register-bind、credential 写入、状态查询
- `healthcheck.mjs` — Docker healthcheck
- `llm-config.mjs` — LLM 配置解析（`<AGENT>_*` → `LLM_*` profile，缺失即报错）
- `render-config.mjs` — 模板渲染（`${VAR}` 替换，缺失即报错）

## provision/

每 Agent 一个 provisioning 脚本（`<adapter>.sh`），由 entrypoint 按 `newchat.json` 的 adapter 字段加载。
脚本只负责：调用 `llm-config.mjs` 取模型/URL/Key → 调用 `render-config.mjs` 渲染 `agents/<a>/config/*.tpl`（或调用 CLI 自带的配置命令）。

## lib/

CLI provisioning 工具链。adapter 运行时零依赖此目录。
- `config.mjs` — JSON 文件读写（credential/state）、路径常量
- `api-client.mjs` — 仅注册阶段 HTTP（register-bind）
- `runtime.mjs` — import agent-runtime 调用群操作 / 写凭证，SDK 不自建 HTTP
- `state.mjs` — Provisioning 状态机