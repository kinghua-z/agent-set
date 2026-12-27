# codex — Codex Agent 容器目录

Codex — OpenAI 官方 Agent CLI (`@openai/codex`)。通过 `Dockerfile` 自构建，需要 `bubblewrap` 沙箱运行时。

## 目录结构

```
codex/
├── .env              ← OPENAI_API_KEY + OPENAI_BASE_URL（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置
├── Dockerfile        ← 自构建镜像
├── config.toml       ← Codex CLI 配置（model/sandbox/api_base）
├── README.md         ← 说明
├── data/             ← Agent 数据（persist volume mount）
│   ├── config.toml   ← 运行时配置（entrypoint 从 /opt 拷贝）
│   ├── sessions/     ← 会话历史
│   └── .tmp/         ← 插件缓存
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`codex exec --json --skip-git-repo-check -C /workspace -`
- `config.toml` 中 `openai_base_url` 指向 oneapi 代理
- Codex 使用 Responses API（WebSocket），oneapi 偶尔返回 503 时会 fallback 到 HTTPS
- `--skip-git-repo-check` 跳过 git 仓库检测
- `danger-full-access` 沙箱模式

## 已知限制

- Codex 的 Rust model manager 硬编码 `api.openai.com`，模型刷新会超时
- 不影响实际对话（使用 `openai_base_url` 配置的代理）

## Docker 构建

```bash
docker compose build codex
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./codex/data` | `/root/.codex` | Codex 数据 |
| `./codex/config.toml:ro` | via entrypoint copy | 运行时配置 |
| `./codex/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_codex` | `/data/newchat` | NewChat 运行数据