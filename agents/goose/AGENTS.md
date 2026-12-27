# goose — Goose Agent 容器目录

Goose — Block / AAIF 开源 AI Agent（Rust 二进制）。通过 `Dockerfile` 自构建镜像，从 GitHub Release 下载 `x86_64-unknown-linux-gnu` 包。

## 目录结构

```
goose/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.config/goose）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`goose run -q --output-format json -t "$(cat)"`
- 输出解析：取 JSON `messages` 中 `role=assistant` 的 text，避免把工具调用日志当成回复
- provider：compose 注入 `GOOSE_PROVIDER=openai`
- 模型/Key：无 provision 脚本与模板，entrypoint Phase 1.65 导出 `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `GOOSE_MODEL` 环境变量注入
- 构建注意：Dockerfile 下载的是 `releases/download/stable` 移动标签，升级上游自动生效；如需可复现构建可改为固定版本号

## Docker 构建

```bash
docker compose build goose  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/goose/data` | `/root/.config/goose` | Goose 配置与数据 |
| `./agents/goose/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_goose` | `/data/newchat` | NewChat 运行数据 |
