# jcode — Jcode Agent 容器目录

Jcode — 轻量级 Go 编码 Agent（[1jehuang/jcode](https://github.com/1jehuang/jcode)）。通过 `Dockerfile` 自构建镜像，从 GitHub Release 下载二进制并校验 sha256。

## 目录结构

```
jcode/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像（ARG JCODE_VERSION / JCODE_SHA256）
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.jcode）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`jcode run --json "$(cat)"`，输出单个 JSON 对象，取 `text` 字段
- 版本固定：Dockerfile 中 `JCODE_VERSION` / `JCODE_SHA256` 控制下载版本与校验，更新时两者同步修改
- provision：`newchat-sdk/provision/jcode.sh` 调用 `jcode provider add oneapi --base-url ... --model ... --api-key-stdin --set-default --overwrite` 注册 provider（无模板文件）
- 模型/Key 来自 llm-config（`JCODE_*` → 根 `.env` 的 `LLM_*`）；配置写入容器内 `~/.jcode`、`~/.config/jcode`，每次启动重新生成
- 输出解析：取 JSON `text`；兜底清洗 `💭 ...` 思考行与 `[Tokens]` 统计行
- 仓库不携带二进制：`agents/jcode/bin/` 已被 `.gitignore` 忽略，本机遗留文件不参与构建

## Docker 构建

```bash
docker compose build jcode  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/jcode/data` | `/root/.jcode` | Jcode 数据 |
| `./agents/jcode/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_jcode` | `/data/newchat` | NewChat 运行数据 |
