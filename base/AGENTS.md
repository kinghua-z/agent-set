# base — 共享基础镜像

所有自构建 Agent（claude-code、codex）的底座镜像。

## Dockerfile 内容

- 基镜像：`node:24-bookworm-slim`
- 预装工具：git、curl、python3、pipx、uv、pnpm、ripgrep、sqlite3 等
- 预置 `newchat-sdk/` 到 `/opt/newchat/`
- 设置 `NEWCHAT_DATA_DIR=/data/newchat`、`NEWCHAT_OPT_DIR=/opt/newchat`

## 构建

```bash
make base    # docker build -t agent-set/base:latest -f base/Dockerfile .
```

各 Agent Dockerfile 从 `agent-set/base:latest` 继承，再安装各自的 Agent CLI。