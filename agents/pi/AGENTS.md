# pi — Pi Agent 容器目录

Pi — 极简终端编码 Agent（npm `@earendil-works/pi-coding-agent`，安装时 `--ignore-scripts`）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
pi/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config/
│   ├── models.json.tpl   ← provider 配置模板
│   └── settings.json.tpl ← 默认 provider/model 模板
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.pi）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`pi --print "$(cat)"`（adapter 不传 `--model`，模型由配置默认值决定）
- provision：`newchat-sdk/provision/pi.sh` 渲染 `~/.pi/agent/models.json` 与 `~/.pi/agent/settings.json`
  - provider `oneapi` 类型 `openai-completions`，模型列表只含 `${MODEL}`
  - `settings.json` 设置 `defaultProvider` / `defaultModel`
- 模型/Base URL/Key 来自 llm-config（`PI_*` → 根 `.env` 的 `LLM_*`）
- 输出解析：`extractStructuredReplies` 优先，否则整段文本作为回复

## Docker 构建

```bash
docker compose build pi  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/pi/data` | `/root/.pi` | Pi 数据与渲染后的配置 |
| `./agents/pi/config` | `/opt/agent-set/pi/config:ro` | 配置模板 |
| `./agents/pi/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_pi` | `/data/newchat` | NewChat 运行数据 |
