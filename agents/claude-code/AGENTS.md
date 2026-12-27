# claude-code — Claude Code Agent 容器目录

Claude Code — Anthropic 官方 Agent CLI。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
claude-code/
├── .env              ← ANTHROPIC_API_KEY + ANTHROPIC_BASE_URL（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置
├── Dockerfile        ← 自构建镜像
├── settings.json     ← Claude Code 设置（模型名等）
├── README.md         ← 说明
├── data/             ← Agent 数据（persist volume mount）
│   ├── settings.json ← 运行时配置
│   ├── projects/     ← 会话项目
│   └── plugins/      ← 插件
└── workspace/        ← 工作目录
    └── groups/       ← 按群隔离的工作空间
```

## 关键配置

- CLI 命令：`claude --output-format stream-json --verbose --dangerously-skip-permissions -p -`
- 模型通过 `ANTHROPIC_BASE_URL` 指向 oneapi 代理
- `--dangerously-skip-permissions` 跳过权限检查
- 通过 `stream-json` 输出格式解析 assistant/result 事件

## Docker 构建

```bash
docker compose build claude-code  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./claude-code/data` | `/root/.claude` | Claude Code 数据 |
| `./claude-code/settings.json:ro` | via entrypoint copy | 运行时配置 |
| `./claude-code/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_claude` | `/data/newchat` | NewChat 运行数据