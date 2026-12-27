## OpenClaw

多平台通用 Agent，支持网关模式，通过 HTTP API 交互。

### 镜像

`ghcr.io/openclaw/openclaw:2026.12.18`（预构建镜像，无需本地 build；升级时同步修改 `docker-compose.yml` 与文档中的版本号）

### 端口

宿主机 `3500` → 容器内 `3000`（OpenClaw Gateway HTTP API）

访问地址：`http://localhost:3500`

### 配置

环境变量在 `openclaw/.env`（模板见 `openclaw/.env.example`），compose 通过 `env_file` 引入：

- `OPENAI_API_KEY` / `OPENAI_BASE_URL`：OpenAI 兼容 API
- `ANTHROPIC_API_KEY`：可选，Anthropic 协议
- `OPENCLAW_GATEWAY_TOKEN`：网关访问令牌

运行时配置 `openclaw.json` 位于 `openclaw/data/`：

- 工具执行：`security=full`，`ask=off`（不询问确认）
- 沙箱：已关闭

> 容器以 `--allow-unconfigured` 启动：没有 `openclaw.json` 时用默认配置直接起网关，避免因缺少配置退出（exit 78）。首次使用在 Web UI 中完成 setup 后，配置会写入 `openclaw/data/`。

### 模型

使用 OpenAI 兼容 API 调用模型，模型名由根 `.env` 的 `LLM_MODEL` 决定（可在 OpenClaw 配置中修改为任意兼容模型）。