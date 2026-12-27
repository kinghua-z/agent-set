# hermes — Hermes Agent 容器目录

Hermes — Nous Research 自进化 AI Agent（Python，`pip install hermes-agent`）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
hermes/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config/
│   ├── config.yaml.tpl ← Hermes 配置模板（model/provider/display）
│   └── env.tpl         ← Hermes .env 模板
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.hermes）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`hermes chat -q "$(cat)" -Q --yolo`（`-Q` 安静模式，`--yolo` 跳过审批）
- provision：`newchat-sdk/provision/hermes.sh` 渲染 `~/.hermes/config.yaml` 与 `~/.hermes/.env`
  - 自定义 provider（openai 兼容）：`base_url` / `model` / `api_key` 均来自 llm-config（`HERMES_*` → 根 `.env` 的 `LLM_*`）
  - `display.show_reasoning: false` 避免输出思考过程
- 输出解析：过滤 `tirith security scanner ...` 提示行，再提取回复

## Docker 构建

```bash
docker compose build hermes  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/hermes/data` | `/root/.hermes` | Hermes 数据与渲染后的配置 |
| `./agents/hermes/config` | `/opt/agent-set/hermes/config:ro` | 配置模板 |
| `./agents/hermes/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_hermes` | `/data/newchat` | NewChat 运行数据 |
