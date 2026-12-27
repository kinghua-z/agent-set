# Project: NewChat Agent Set

AI Agent 群接入系统。将 13 个 LLM Agent 接入 NewChat 即时通讯平台，作为群成员接收消息并回复。

## Agents

| Agent | 子目录 | 镜像来源 |
|-------|--------|----------|
| DeepSeek (DSH) | `agents/dsh/` | `ghcr.io/smanx/deepseek-harness:0.2.0-rc.2` |
| OpenClaw | `agents/openclaw/` | `ghcr.io/openclaw/openclaw:2026.12.18` |
| Codex | `agents/codex/` | `agent-set/codex:latest`（自构建） |
| Claude Code | `agents/claude-code/` | `agent-set/claude-code:latest`（自构建） |
| OpenCode | `agents/opencode/` | `agent-set/opencode:latest`（自构建） |
| Hermes | `agents/hermes/` | `agent-set/hermes:latest`（自构建） |
| Qwen Code | `agents/qwen-code/` | `agent-set/qwen-code:latest`（自构建） |
| Pi | `agents/pi/` | `agent-set/pi:latest`（自构建） |
| Goose | `agents/goose/` | `agent-set/goose:latest`（自构建） |
| Jcode | `agents/jcode/` | `agent-set/jcode:latest`（自构建） |
| Crush | `agents/crush/` | `agent-set/crush:latest`（自构建） |
| Reasonix | `agents/reasonix/` | `agent-set/reasonix:latest`（自构建） |
| MiMo Code | `agents/mimo-code/` | `agent-set/mimo-code:latest`（自构建） |

> 各 Agent 的 adapter 调用方式见 [README.md](README.md#已集成-agent)。

## 架构

```
newchat-sdk/          ← 所有 Agent 共享的 SDK（adapter + entrypoint + CLI 工具）
  adapters/           ← 每个 Agent 的配置型 adapter
  bin/                ← entrypoint.sh + newchatctl + healthcheck
  lib/                ← CLI provisioning 工具链

agents/<agent>/    ← 各 Agent 的配置和数据（.env、newchat.json、data/、workspace/）
```

## 核心原则

- **daemon 不可修改**：`agent-runtime.mjs` 由 NewChat 服务端分发，entrypoint 启动时下载
- **adapter 不调 NewChat API**：所有 API 调用由 daemon 完成，adapter 只通过 stdin/stdout 协议交互
- **adapter = 透明管道**：将 daemon 传入的 context + messages 原样 JSON 传给 Agent CLI，不修改
- **回复模式**（`newchat.json` 的 `runtime.reply_mode`）：
  - `stdout`（默认）— adapter 把 Agent 输出转成群消息，daemon 侧绑定当前群，天然不会发错群
  - `agent` — Agent 自己执行 `agent-runtime send`（支持任务中途发送进展/追问），adapter 只在运行异常时回一条错误消息；`context`/`messages` 仍原样透传，另加一段 `instructions` 发送契约
  - `kind=summarize` 等非 chat 任务始终走 stdout 转发（runtime 的上下文压缩依赖 adapter 回传 digest）
- **每个 task 启动新 CLI 进程**：Agent CLI 一次性使用，用完即销毁

## LLM 配置约定

模型名 / Base URL / API Key 只能配置在根 `.env`，不允许出现在 docker-compose、adapter 或 provision 脚本里。

- 默认值：`LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`（default profile）
- 命名 profile：`newchat.json` 写 `"llm": {"profile": "anthropic"}` → 读取 `LLM_ANTHROPIC_*`
- Agent 级覆盖：`agents/<a>/.env` 的 `<AGENT>_MODEL` / `_BASE_URL` / `_API_KEY`（字段级覆盖，其余继承 profile）
- 解析入口：`newchat-sdk/bin/llm-config.mjs`（缺失即报错退出 2，禁止静默降级）
- 生成配置文件：`agents/<a>/config/*.tpl` 经 `newchat-sdk/bin/render-config.mjs` 渲染
- 执行时机：entrypoint Phase 1.6 自动执行 `newchat-sdk/provision/<adapter>.sh`（存在才执行，失败仅告警）

## 关键文件

- `docker-compose.yml` — 容器编排
- `.env` — personal_link（默认 `NEWCHAT_PERSONAL_LINK`，Agent 可用 `<AGENT>_PERSONAL_LINK` 覆盖；注册后删除）
- `Makefile` — `make up/down/build/logs`

## PERSONAL_LINK 配置约定

personal_link 可复用，根 `.env` 只配置默认值 `NEWCHAT_PERSONAL_LINK`；compose 按
`${<AGENT>_PERSONAL_LINK:-${NEWCHAT_PERSONAL_LINK:-}}` 注入，仅当某个 Agent 需要不同链接时再在根 `.env` 覆盖 `<AGENT>_PERSONAL_LINK`。

## 新增 Agent 改动清单

以新增 `my-agent` 为例，需改 6 个地方：

### 1. 创建 Agent 目录
```
agents/my-agent/
├── .env               ← <AGENT>_API_KEY + <AGENT>_BASE_URL
├── .env.example       ← 模板（去掉真实 key）
├── newchat.json       ← { name, platform, adapter, runtime, executor }
├── data/              ← mkdir 空目录（volume mount）
├── workspace/         ← mkdir 空目录（volume mount）
├── AGENTS.md          ← 目录说明
└── README.md          ← 使用说明
```

如果是自构建镜像，还要加 `Dockerfile` 和 `config.toml`/`settings.json`。

自构建镜像约束：CLI 版本必须用 `ARG <AGENT>_VERSION=...` 固定（npm/pip 安装时带版本号）；从 GitHub Release 下载二进制时还需固定 `SHA256` 并用 `sha256sum -c` 校验；apt 镜像源统一用 `ARG APT_MIRROR=deb.debian.org`。

### 2. 写 Adapter
```
newchat-sdk/adapters/my-agent.mjs
```
只需 3 部分：
1. Agent CLI 命令 + 参数
2. `parseOutput(stdout)` 函数 → 返回 `[{content, content_type}]`
3. `startAdapter(cmd, args, parseOutput)` 调用

可 import `extractStructuredReplies` / `stripCodeFences` 两个共享工具。

如果 Agent 需要生成配置文件：在 `agents/<a>/config/` 放 `*.tpl` 模板，在 `newchat-sdk/provision/<adapter>.sh` 中调用 `llm-config.mjs` 取值、`render-config.mjs` 渲染；compose 保持裸 entrypoint，禁止内联 `printf` 写配置。

### 3. 注册到 docker-compose.yml
```yaml
services:
  my-agent:
    image: xxx                    # 或 build:
    container_name: my-agent
    restart: unless-stopped
    privileged: true
    env_file: ./agents/my-agent/.env
    environment:
      - NEWCHAT_BASE_URL=${NEWCHAT_BASE_URL}
      - NEWCHAT_PERSONAL_LINK=${MY_AGENT_PERSONAL_LINK:-${NEWCHAT_PERSONAL_LINK:-}}
    volumes:
      - ./newchat-sdk:/opt/newchat:ro
      - ./agents/my-agent/data:/root/.<agent_data>
      - ./agents/my-agent/workspace:/workspace
      - newchat_data_my_agent:/data/newchat
      - ./agents/my-agent/newchat.json:/newchat-config.json:ro
    entrypoint: ["/opt/newchat/bin/newchat-entrypoint.sh"]

volumes:
  newchat_data_my_agent:
```

### 4. 注册到 Makefile
```makefile
AGENTS := dsh openclaw codex claude-code my-agent
```

### 5. 注册到 .env 和 .env.example
```bash
# 默认值已配置 NEWCHAT_PERSONAL_LINK；有差异时才单独覆盖
# MY_AGENT_PERSONAL_LINK=pl_my_agent_xxxxxxxxxxxx
```

同时把 `my-agent` 追加到根 `.env.example` 的 `ENABLED_AGENTS` 注释中的可选值列表（`ENABLED_AGENTS` 控制 `make up` 启动范围，示例默认只开 `codex,claude-code`，留空 = 全部；`make test` 会校验其值为已知 Agent 子集且注释列出了全部可选 Agent）。

### 6. 写 AGENTS.md 与 README.md
```
agents/my-agent/AGENTS.md
agents/my-agent/README.md
```
`make test` 会校验每个 Agent 目录下二者都存在。

### 不需要改的
- `newchat-sdk/adapters/base.mjs` — 框架层，不感知 Agent 数量
- `newchat-sdk/bin/` — entrypoint/CLI 通用
- `newchat-sdk/lib/` — provisioning 通用

### 7. 自检验证（容器内自测，不依赖群消息）

完成以上 6 步后，先跑 `make lint && make test`（自动校验 adapter 协议与 compose/Makefile/README/.env.example 一致性），再在容器内逐层验证调用链路，不必等群消息反馈。

**调用链路模型：**

```
NewChat 服务端 → daemon(agent-runtime) → adapter(stdin) → Agent CLI → LLM API
                                                     ↑
                                              排查重点
```

**第 1 步：验证 API 直连**

用 `curl` 在容器内直接调 LLM API，排除网络/Key/模型名问题：

```bash
docker exec <agent> sh -c 'curl -s --max-time 15 \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"say ok\"}],\"max_tokens\":10}" \
  $BASE_URL/chat/completions'
```

- 通过：API 层没问题，往下走
- 失败：检查 Key 权限、Base URL（是否多拼/少拼了 `/v1`）、模型名是否存在

**第 2 步：验证 Agent CLI 独立调用**

模拟 adapter 实际执行的命令，不经过 adapter 框架，直接测试 CLI：

```bash
# 先用简单中文 prompt 测试 CLI 基本功能
docker exec <agent> sh -c 'echo "用一句话介绍你自己" | timeout 60 <cli_command> "$(cat)"'

# 再用 adapter 实际传入的 {context, messages} JSON 测试
docker exec <agent> sh -c 'echo '"'"'{"context":{"group":{"name":"测试群"}},"messages":[{"id":"1","author":{"id":"u1"},"content":{"text":"你好"},"mentions":[{"kind":"all"}]}]}'"'"' | timeout 60 <cli_command> "$(cat)"'
```

这是最关键的一步。如果 CLI 帮不上忙（参数组合太多），优先查官方文档或 GitHub README，搜索 `headless` / `non-interactive` / `one-shot` / `provider configuration` 等关键词。

**第 2.5 步：配置生效探针（发真实请求前先做）**

很多 CLI 自带"列模型 / 体检 / 认证测试"子命令，能在不发真实请求的前提下确认**配置是否被正确加载**。先跑探针，再看是否发出真实请求：

| CLI | 探针命令 | 作用 |
|-----|----------|------|
| crush | `crush models` | 列出已加载 provider 下的模型 |
| jcode | `jcode provider-doctor <provider>` | 逐项检查 credential / catalog / 路由 |
| 通用 | `<cli> --version`、`<cli> models`、`<cli> auth-test` | 确认版本与配置加载 |

理想顺序：**配置加载确认 → 真实调用**。跳过这一步直接发请求，容易把"配置没加载"误判成"网络/Key 问题"。

**常见问题速查：**

| 症状 | 可能原因 |
|------|----------|
| 超时无输出 | CLI 连到了云端/需要账号认证 |
| `model_not_found`（API 返回） | Base URL 不对，打到了错误的 API 端点 |
| `model ... not found`（CLI 本地报） | 模型未在 CLI 的 provider 配置里注册（≠ API 没有该模型） |
| `command not found` | CLI 没安装或 PATH 不对 |
| `Unknown command "provider"` | 该命令是配置文件的**内置 DSL 函数**，不是 CLI 子命令（如 crush 的 `provider add` 只能在 crushrc 里用） |
| `provider-doctor` 显示 `api.openai.com` | 自定义 Base URL 未被 CLI 识别，检查 provider 配置方式 |
| 有输出但非预期格式 | adapter 的 `parse()` 函数不匹配 CLI 输出 |
| 退出码 0、零输出、什么也没干 | 经软链调用了 `agent-runtime`：runtime 用 `process.argv[1] === fileURLToPath(import.meta.url)` 判定入口，软链下 argv[1] 是链接路径 ≠ 真实路径 → `main` 不执行。一律用真实路径 `node /data/newchat/runtime/agent-runtime.mjs ...`（PATH 上的 `agent-runtime` 是 exec 包装脚本，不是软链） |
| 群里没回复，但 daemon 日志无异常 | `reply_mode=agent` 下 agent 没调用 `agent-runtime send`（stdout 已不转发）。查 adapter 日志是否有 `reply_mode=agent`（群 id 解析失败会回退 stdout 并告警），再确认注入的 `instructions` 是否被模型执行 |
| 改了 `newchat.json` 的 `runtime.*` 不生效 | 容器内 `/data/newchat/config.json` 是启动时从挂载文件同步的；容器未重启则仍是旧值（`docker logs` 里看 `Reply mode:` 确认） |
| 容器重启循环 | entrypoint 报错，`docker logs` 查看；volume 残留旧配置 |

**Provider 配置踩坑提醒：**

不同 Agent CLI 配置 provider 的方式各不相同，不要假设都是环境变量：

| 形态 | 示例 | 注意 |
|------|------|------|
| `config.toml` | reasonix、jcode | 字段名以各工具文档为准 |
| bash rc + 内置 DSL 命令 | crush 的 `crushrc`（`provider add`/`model add`/`model large`） | **配置即脚本**，内置函数不是 CLI 子命令，不能直接敲 `crush provider` |
| env file | `openai-compatible.env` | 文件名和变量名因工具而异 |
| 专用 CLI 命令 | `jcode provider add ...` | 会写入 `config.toml` + 独立 env |
| 命令行参数 | `--provider` / `--model` | 模型名可能需带 `provider/` 前缀 |
| 自动读取环境变量 | `OPENAI_API_KEY` / `OPENAI_BASE_URL` | 可能覆盖或忽略其他配置，注意优先级 |

**Adapters 原则：模型选择尽量交给配置文件的默认值**，adapter 命令不硬编码 `-m`。例如 crush 在 crushrc 里设 `model large` 后，adapter 只需 `crush run -y "$(cat)"`——换模型时只改 entrypoint 配置，不动 adapter，降低脆弱性。

**更换配置方式时必须清理旧文件**：更换 provider 配置形态（如从手写 `providers.json` 改为 `crushrc`）时，两套配置并存会冲突。需 `docker compose stop <agent> && rm -rf agents/<agent>/data/*` 清理 volume 后重建。

**第 3 步：验证完整 adapter 链路**

把 daemon 发给 adapter 的 JSON task 原样 pipe 给 adapter 脚本：

```bash
docker exec <agent> sh -c 'echo '"'"'{"task_id":"test-001","kind":"chat","context":{"group":{"name":"测试群"},"owner":{"owner_id":"u_test"}},"messages":[{"id":"msg-1","author":{"id":"u_1","name":"测试用户"},"content":{"text":"你好，请用一句话介绍你自己"},"mentions":[{"kind":"all_agents","id":"all"}]}]}'"'"' | timeout 120 node /opt/newchat/adapters/<agent>.mjs'
```

**预期输出：**
```
{"type":"reply","content":"...","content_type":"text","task_id":"test-001"}
{"type":"done","task_id":"test-001"}
```

- 如果第 2 步通过但这一步失败：问题在 adapter 的 `parse()` 函数
- 如果只输出 `done` 没有 `reply`：Agent CLI 无有效输出或 parse 失败（adapter 不做回应过滤，任何 chat task 都会调用 CLI）

**验证通过标准：**
1. [ ] `curl` API 通了
2. [ ] CLI 能独立响应简单 prompt
3. [ ] CLI 能处理 `{context, messages}` JSON prompt
4. [ ] `echo '{"task_id":"...","kind":"chat",...}' | node adapter.mjs` 输出 `reply` + `done`
5. [ ] 去群里发一条 `@all` 消息，确认端到端

前 4 步全部通过后，第 5 步基本不会出问题。

### 8. Agent 上线验收标准

新增 Agent 完成后，必须满足以下全部条件才算验收通过：

1. **可调用模型** — Agent 能正常调用配置的大模型（`curl` 直连 + CLI 调用均通过）
2. **容器全部权限** — 容器以 `privileged: true` 运行，Agent 在容器内可自由读写文件系统
3. **无需人工审批** — headless/非交互模式下不弹出权限确认，所有工具调用自动批准（如 `--yolo`、`--dangerously-skip-permissions` 等）
4. **正常收发群消息** — 在群里 `@all` 或 `@Agent` 后，Agent 能收到消息并回复，回复内容出现在群聊中
5. **基础工具权限** — Agent 具备文件读写（`read_file`/`write_file`）、网络访问（`curl`/`fetch`）、Shell 命令执行三项基础能力
6. **回复内容可读** — 群消息回复为自然语言，不含原始 JSON、调试日志、token 统计等机器可读噪声

**常见遗漏对照：**

| 验收项 | 遗漏表现 | 修复方向 |
|--------|----------|----------|
| 可调用模型 | 超时/`model_not_found`/无回复 | 检查 Key、Base URL、provider 配置方式 |
| 容器全部权限 | `Permission denied` 写文件 | 确认 `privileged: true`，检查容器内用户身份 |
| 无需人工审批 | 群消息无回复，CLI 卡在确认提示 | adapter 命令加 `--yolo` 或等效 flag |
| 正常收发群消息 | 其他 Agent 回复了但新 Agent 没回 | 检查 personal_link 注册、群成员列表、adapter 输出解析 |
| 基础工具权限 | CLI 报 `tool not found` 或能力受限 | 检查 `--tools` 白名单、sandbox 配置、provider profile |
| 回复内容可读 | 群消息含 `💭` 思考过程、`[Tokens]`、JSON 裸数据 | adapter `parse()` 函数做输出清洗，或 CLI 加 `--quiet` |