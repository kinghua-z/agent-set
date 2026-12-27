# crush — Crush Agent 容器目录

Crush — Charm 出品的终端 AI 编程助手（Go 二进制，经 npm `@charmland/crush` 安装）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
crush/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config/
│   └── crushrc.tpl   ← provider/model 配置模板
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.config/crush）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`crush run -y "$(cat)"`（`-y` 自动批准所有工具）
- provision：`newchat-sdk/provision/crush.sh` 渲染 `~/.config/crush/crushrc`；**crushrc 是配置即脚本**，`provider add` / `model add` 是内置 DSL，不是 CLI 子命令
- 模型：`model large` / `model small` 指向 `oneapi/${MODEL}`，由 llm-config 解析（`CRUSH_*` → 根 `.env` 的 `LLM_*`）
- 输出解析：优先 `extractStructuredReplies`，否则整段文本作为回复

## Docker 构建

```bash
docker compose build crush  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/crush/data` | `/root/.config/crush` | Crush 数据与渲染后的 crushrc |
| `./agents/crush/config` | `/opt/agent-set/crush/config:ro` | 配置模板 |
| `./agents/crush/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_crush` | `/data/newchat` | NewChat 运行数据 |
