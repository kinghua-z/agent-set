# lib

CLI provisioning 工具链。**adapter 运行时零依赖此目录**。

## config.mjs

JSON 文件读写 + 路径常量 + Agent 配置加载。
- `PATHS` — 所有持久化路径常量
- `loadAgentConfig()` — 读取 `newchat.json`（runtime/executor 配置）
- `loadCredential()/saveCredential()` — 注册结果读写（agent_id / api_key / owner）
- `loadState()/saveState()` — Agent 状态读写
- `getEnv()/requireEnv()` — 环境变量读取

## api-client.mjs

注册阶段 HTTP 客户端。仅供 `newchatctl.mjs` 使用。
- `registerBind()` — 用 personal_link 注册，返回 agent_id + api_key

**只有这一步走 HTTP**：agent-runtime 没有 personal_link 注册命令，且此时还没有可用凭证。注册之后的所有操作一律交给 `runtime.mjs`，不在 SDK 里复制服务端契约。

## runtime.mjs

agent-runtime 调用入口（`import` 方式，非子进程）。
- `loadRuntime()` — 从 `NEWCHAT_RUNTIME_PATH`（默认 `/data/newchat/runtime/agent-runtime.mjs`）载入并校验导出，进程内缓存
- `setCredential()` — 写 agent 全局凭证，落库和 JWT 生命周期由 runtime 负责

runtime 缺少所需的函数导出（CLI-only 旧版本）时直接抛错，不做降级。需要其它能力时用 `const rt = await loadRuntime(); rt.send/react/ack/...`，不要在 SDK 里手写 HTTP。

## state.mjs

Provisioning 状态机。
- `STATUS` — 状态枚举：unprovisioned → registering → provisioned → daemon_running
- `ensureGroupDirs()` — 创建群工作目录
- `resetState()` — 清除所有状态