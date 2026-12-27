# reasonix — Reasonix Agent 容器目录

Reasonix — DeepSeek 原生 AI 编码代理（Go 二进制，经 npm `reasonix` 安装）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
reasonix/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config/
│   ├── config.toml.tpl ← provider/默认模型模板
│   └── env.tpl         ← OPENAI_* 环境变量模板
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.reasonix）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`reasonix run --yolo --output-format json "$(cat)"`（`--yolo` 跳过审批）
- provision：`newchat-sdk/provision/reasonix.sh` 渲染 `~/.reasonix/config.toml` 与 `~/.reasonix/.env`
  - provider `oneapi`（kind=openai，`api_key_env=OPENAI_API_KEY`），`default_model` 指定模型
  - `[sandbox] bash = "off"` 关闭 bash 沙箱
- 模型/Base URL/Key 来自 llm-config（`REASONIX_*` → 根 `.env` 的 `LLM_*`）
- 输出解析：取 JSON `result` 字段；兜底清洗 ANSI 控制符、`▎ thinking` 行与 token 统计行

## Docker 构建

```bash
docker compose build reasonix  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/reasonix/data` | `/root/.reasonix` | Reasonix 数据与渲染后的配置 |
| `./agents/reasonix/config` | `/opt/agent-set/reasonix/config:ro` | 配置模板 |
| `./agents/reasonix/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_reasonix` | `/data/newchat` | NewChat 运行数据 |
