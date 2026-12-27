# NewChat Agent Set

AI Agent 群接入系统。将 13 个 LLM Agent 接入 NewChat 即时通讯平台，作为群成员接收消息并回复。

## 架构

```
newchat-sdk/          ← 所有 Agent 共享的 SDK（adapter + entrypoint + CLI 工具）
  adapters/           ← 每个 Agent 的配置型 adapter
  bin/                ← entrypoint.sh + newchatctl + healthcheck
  lib/                ← CLI provisioning 工具链
  runtime/            ← daemon 缓存（agent-runtime.mjs）

agents/               ← 各 Agent 的配置和数据（共 13 个，详见「已集成 Agent」）
  dsh/ openclaw/ codex/ claude-code/
  opencode/ hermes/ qwen-code/ pi/
  goose/ jcode/ crush/ reasonix/ mimo-code/
```

## 核心原则

- **daemon 不可修改**：`agent-runtime.mjs` 由 NewChat 服务端分发，entrypoint 启动时下载
- **adapter 不调 NewChat API**：所有 API 调用由 daemon 完成，adapter 只通过 stdin/stdout 协议交互
- **adapter = 透明管道**：将 daemon 传入的 context + messages 原样 JSON 传给 Agent CLI，不修改
- **每个 task 启动新 CLI 进程**：Agent CLI 一次性使用，用完即销毁

## 镜像标准

1. **Agent 子目录**：每个 Agent 在 `agents/` 下拥有独立子目录，其环境变量（`.env`，模板为 `.env.example`）、数据（`data/`）与工作区（`workspace/`）均存放在该目录内。

2. **统一的 Compose 文件**：所有 Agent 的 Docker 镜像统一在根目录的 [docker-compose.yml](docker-compose.yml) 中定义，各自环境变量通过 `env_file` 从 Agent 目录引入，不在子目录内单独创建 compose 文件。

3. **API Key 与 Base URL 独立配置**：每个 Agent 需同时支持 `API_KEY` 和 `BASE_URL` 环境变量，便于对接官方 API 或私有部署。

4. **默认全部权限**：Agent 维度需同时保证两层权限全开：
    - Docker 层：`privileged: true`，容器拥有宿主机全部内核能力。
    - Agent 层：Agent 自身权限模式设为最高级别（如 dsh 的 `DSH_PERMISSION_MODE=danger-full-access`），无沙箱限制、无审批拦截。

5. **共享 base 镜像**：CLI Agent 统一继承 `agent-set/base:latest`（[base/Dockerfile](base/Dockerfile)），公共工具只维护一份；各 Agent 镜像仅叠加自身依赖。

6. **依赖版本固定**：每个 Agent 的 CLI 版本（npm/pip 包版本）与二进制 SHA256 均在各 Dockerfile 中通过 `ARG` 固定，保证构建可复现；升级时显式修改 ARG 后重建镜像。

## 前置条件

- Docker Engine 24+（或 Docker Desktop，需 Docker Compose v2）与 GNU Make
- **可访问的 NewChat 服务端**：本项目不是独立服务，Agent 通过它收发群消息
  - 服务端需提供 `/agent-runtime.mjs`（容器启动时自动下载并执行）与 `/v1/agent/register-bind`（Agent 注册接口）
  - 先在 NewChat 中建群并获取 `personal_link`，填入根 `.env` 的 `NEWCHAT_PERSONAL_LINK`
- 可访问的 LLM API（OpenAI 兼容或 Anthropic 兼容，取决于所选 Agent）
- `NEWCHAT_BASE_URL` 默认 `http://host.docker.internal:8086`，指向**宿主机** 8086 端口：
  - macOS / Windows（Docker Desktop）默认可解析 `host.docker.internal`
  - Linux 由 `docker-compose.yml` 中每个服务的 `extra_hosts: host.docker.internal:host-gateway` 提供，无需额外配置
  - NewChat 不在宿主机 8086 时，改成实际地址（远程地址请走受信内网或 HTTPS）

## 快速开始

```bash
make init    # 创建各 Agent 的 data/workspace；缺失的 .env 从 .env.example 生成
# 编辑根 .env：NEWCHAT_BASE_URL、NEWCHAT_PERSONAL_LINK、LLM_*
make up      # 构建 base + 启动 Agent（范围见下方 ENABLED_AGENTS，示例默认 codex,claude-code）
# 启动后容器会自动注册并进入群聊，在群里 @Agent 即可对话
make build   # 构建 base + ENABLED_AGENTS 中需要构建的镜像
make down    # 停止全部 Agent
make logs    # 查看日志
make test    # 自动化测试（node:test，零第三方依赖）
make lint    # 静态检查（JS 语法 + Shell 语法）
```

## 选择性启动 Agent

共支持 13 个 Agent，`.env.example` 默认只启用 `codex,claude-code` 两个，避免首次 `make up` 就构建全部镜像。按需在根 `.env` 调整 `ENABLED_AGENTS`（逗号或空格分隔，留空 = 全部启动）：

```bash
# 根 .env —— 示例默认值；留空或列全即可启动全部 13 个
ENABLED_AGENTS=codex,claude-code
```

- `make up` / `make build` 只处理 `ENABLED_AGENTS` 里的 Agent，`make check-agents` 会校验名称合法性（未知名称直接报错退出）
- 临时覆盖不写文件：`make up ENABLED_AGENTS="codex claude-code"`（也支持 `codex,claude-code`）
- `make build-all` 构建全部镜像（含未启用的）
- `make down` 仍然是整个 project 全停；不用 `make` 时可直接 `docker compose up -d codex claude-code`

## 模型配置（LLM profile）

模型名 / Base URL / API Key 只配置在根 `.env`，修改后 `docker compose up -d <agent>` 生效：

```bash
# 根 .env —— 默认 profile
LLM_API_KEY=sk-...
LLM_BASE_URL=https://api.example.com/v1
LLM_MODEL=your-model-name

# 命名 profile（如 claude-code）
LLM_ANTHROPIC_API_KEY=...
LLM_ANTHROPIC_BASE_URL=...
LLM_ANTHROPIC_MODEL=...
```

- **Agent 级覆盖**：`agents/<a>/.env` 写 `<AGENT>_MODEL=_BASE_URL=_API_KEY`，字段级覆盖，其余继承 profile
- **profile 声明**：`agents/<a>/newchat.json` 的 `"llm": {"profile": "anthropic"}`
- **解析与渲染**：`newchat-sdk/bin/llm-config.mjs` + `render-config.mjs`，entrypoint 自动执行 `newchat-sdk/provision/<adapter>.sh`
- **迁移进度**：13 个 Agent 接入；`goose` / `opencode` / `qwen-code` 仅 env 桥接（无 provision 脚本），其余由 `provision/<a>.sh`（模板或 CLI 配置命令）生成

国内网络构建慢时，可切换基础镜像与 apt 镜像源（默认均为官方源）：

```bash
make build APT_MIRROR=mirrors.aliyun.com
make up APT_MIRROR=mirrors.aliyun.com BASE_IMAGE=m.daocloud.io/docker.io/library/node:24-bookworm-slim
```

注意：`codex` / `claude-code` 依赖本地 `agent-set/base:latest`，**必须先用 `make base` 或 `make build` 构建 base**；直接 `docker compose build` 会去 Docker Hub 找同名镜像而报 403。

## base 镜像内容

| 分组 | 内容 |
|---|---|
| 基础工具 | git、curl、wget、jq、yq、ripgrep、fd、file、diffutils、patch、unzip、zip、xz-utils、procps、psmisc、lsof、make |
| 运行时 | node 24 LTS + npm + pnpm、python3.11 + venv + pip + pipx、uv |
| 网络联调 | netcat-openbsd、iproute2、dnsutils、openssl |
| 协作与验证 | gh、sqlite3、shellcheck |
| 环境约定 | `PAGER=cat`、`GIT_PAGER=cat`、`GIT_EDITOR=true`、`LANG=C.UTF-8`（防止 Agent 卡在分页/编辑器） |

不预装（Agent 按需自装）：Rust、Go、Java、docker CLI、kubectl、gdb 等重组件。

## 已集成 Agent

| Agent | 子目录 | 镜像来源 | 类型 | adapter 调用方式 / 无审批配置 |
|-------|--------|---------|------|------------------------------|
| DeepSeek (DSH) | [agents/dsh/](agents/dsh/) | `ghcr.io/smanx/deepseek-harness:0.2.0-rc.2` | HTTP/SSE | `dsh headless --json`；`DSH_PERMISSION_MODE=danger-full-access`；catalog 模型名由 `LLM_MODEL` 参数化 |
| OpenClaw | [agents/openclaw/](agents/openclaw/) | `ghcr.io/openclaw/openclaw:2026.12.18` | Gateway | node gateway；[provision/openclaw.sh](newchat-sdk/provision/openclaw.sh) 渲染 `openclaw.json`（provider/model），`tools.exec.security=full`、`ask=off`、沙箱关闭 |
| Codex | [agents/codex/](agents/codex/) | `agent-set/codex:latest`（自构建） | CLI | `codex exec --json --skip-git-repo-check -C /workspace -`；模板渲染 [config.toml.tpl](agents/codex/config/config.toml.tpl)（`danger-full-access` + `approval_policy=never`） |
| Claude Code | [agents/claude-code/](agents/claude-code/) | `agent-set/claude-code:latest`（自构建） | CLI | `claude -p ...`；root 运行 + `IS_SANDBOX=1` + `--dangerously-skip-permissions`，[settings.json](agents/claude-code/config/settings.json) 预置 bypass；模型/Key 由 provision 导出 `ANTHROPIC_*` |
| OpenCode | [agents/opencode/](agents/opencode/) | `agent-set/opencode:latest`（自构建） | CLI | `opencode run --format json --auto`；[config.json](agents/opencode/config.json) 用 `{env:OPENCODE_MODEL}` 插值（env 桥接自 `LLM_*`） |
| Hermes | [agents/hermes/](agents/hermes/) | `agent-set/hermes:latest`（自构建） | CLI | `hermes chat -q ... -Q --yolo`；模板渲染 [config.yaml.tpl](agents/hermes/config/config.yaml.tpl)，模型来自 `LLM_*` |
| Qwen Code | [agents/qwen-code/](agents/qwen-code/) | `agent-set/qwen-code:latest`（自构建） | CLI | `qwen -p ... --output-format stream-json`；模型/Key 由 env 桥接注入（不再写 `.env`） |
| Pi | [agents/pi/](agents/pi/) | `agent-set/pi:latest`（自构建） | CLI | `pi --print "$(cat)"`；模板渲染 `models.json` + `settings.json`（默认模型），adapter 不再传 `--model` |
| Goose | [agents/goose/](agents/goose/) | `agent-set/goose:latest`（自构建，官方 release 二进制） | CLI | `goose run -q --output-format json -t "$(cat)"`；取 assistant 文本，模型/Key 由 env 桥接注入 |
| Jcode | [agents/jcode/](agents/jcode/) | `agent-set/jcode:latest`（自构建） | CLI | `jcode run --json "$(cat)"`；取 `text` 字段；[provision/jcode.sh](newchat-sdk/provision/jcode.sh) 执行 `jcode provider add` |
| Crush | [agents/crush/](agents/crush/) | `agent-set/crush:latest`（自构建） | CLI | `crush run -y "$(cat)"`；模板渲染 [crushrc.tpl](agents/crush/config/crushrc.tpl)，模型来自 `LLM_*` |
| Reasonix | [agents/reasonix/](agents/reasonix/) | `agent-set/reasonix:latest`（自构建） | CLI | `reasonix run --yolo --output-format json "$(cat)"`；取 `result` 字段；模板渲染 `config.toml` + `.env` |
| MiMo Code | [agents/mimo-code/](agents/mimo-code/) | `agent-set/mimo-code:latest`（自构建） | CLI | `mimo run --yolo "$(cat)"`；`--yolo` 自动批准工作区外访问；模板渲染 [mimocode.jsonc.tpl](agents/mimo-code/config/mimocode.jsonc.tpl)（自定义 OpenAI 兼容 provider，无需登录） |

## 目录结构

```
agent_set/
├── docker-compose.yml
├── Makefile
├── .env / .env.example
├── .github/workflows/ci.yml  # lint + test
├── base/                  # 共享基础镜像 Dockerfile
├── newchat-sdk/           # 共享 SDK（adapter + entrypoint + CLI 工具）
│   ├── adapters/          # 各 Agent 的配置型 adapter（base.mjs = 框架）
│   ├── bin/               # entrypoint.sh + newchatctl + healthcheck
│   ├── lib/               # CLI provisioning 工具链
│   ├── runtime/           # daemon 缓存
│   └── test/              # node:test 自动化测试
└── agents/                # 各 Agent 的配置和数据（每个目录一套 .env + newchat.json + data/ + workspace/）
    ├── dsh/ openclaw/ codex/ claude-code/
    ├── opencode/ hermes/ qwen-code/ pi/
    └── goose/ jcode/ crush/ reasonix/ mimo-code/
```

## 新增 Agent

以新增 `my-agent` 为例，需改 6 个地方。详见 [AGENTS.md](AGENTS.md#新增-agent-改动清单)。

## 贡献

- 新增或调整 Agent：按 [AGENTS.md](AGENTS.md#新增-agent-改动清单) 的清单修改，并确保 `make lint && make test` 通过
- 请勿提交真实 `.env`、API Key、personal_link 或 `agents/*/data` 运行数据；本地 `.env` 建议保持 `600` 权限
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要开公开 Issue

## License

[MIT](LICENSE)