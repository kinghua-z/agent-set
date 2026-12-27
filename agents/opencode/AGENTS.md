# opencode — OpenCode Agent 容器目录

OpenCode — 开源终端编程代理（npm `@opencode/cli`）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
opencode/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config.json       ← OpenCode 配置（含 {env:...} 插值）
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.local/share/opencode）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`opencode run --format json --auto "$(cat)"`（`--auto` 自动批准未被显式拒绝的权限）
- 输出解析：`--format json` 为 NDJSON 事件流，只提取 `type=text` 的 `part.text`；兼容旧版 `{"response":"..."}`
- 配置：compose 启动命令把 `config.json` 复制到 `/root/.config/opencode/opencode.json`
  - `model` 用 `{env:OPENCODE_MODEL}` 插值，provider 的 `baseURL` / `apiKey` 用 `{env:OPENAI_BASE_URL}` / `{env:OPENAI_API_KEY}`
  - 上述环境变量由 entrypoint Phase 1.65 导出（`OPENCODE_MODEL` ← llm-config 的 model；`OPENCODE_*` → 根 `.env` 的 `LLM_*`）
  - 无 provision 脚本与模板文件

## Docker 构建

```bash
docker compose build opencode  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/opencode/data` | `/root/.local/share/opencode` | OpenCode 数据（会话/存储） |
| `./agents/opencode/config.json` | `/opt/agent-set/opencode/config.json:ro` | 配置源文件（启动时复制） |
| `./agents/opencode/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_opencode` | `/data/newchat` | NewChat 运行数据 |
