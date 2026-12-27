# openclaw — OpenClaw Agent 容器目录

OpenClaw — 开源 Agent 框架。镜像 `ghcr.io/openclaw/openclaw:2026.12.18`（版本固定在 `docker-compose.yml`，升级时同步更新这里与 README）。

## 目录结构

```
openclaw/
├── .env              ← API Key 和模型配置（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置
├── README.md         ← 说明
├── data/             ← Agent 数据（persist volume mount）
│   └── .openclaw/    ← OpenClaw 运行时数据
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`node /app/openclaw.mjs agent exec --json --cwd /workspace --message-file -`
- 容器内 `HOME=/home/node`（volume 挂载点）
- 通过 `--json` 输出单 JSON 对象 `{"ok":true,"final":"..."}`
- 模型通过 `openclaw models set` 配置为 `openai/<LLM_MODEL>`（由根 `.env` 的 `LLM_MODEL` 决定）

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./openclaw/data` | `/home/node/.openclaw` | OpenClaw 数据 |
| `./openclaw/workspace` | `/root/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_openclaw` | `/data/newchat` | NewChat 运行数据