# mimo-code — MiMo Code Agent 容器目录

MiMo Code — 小米开源的终端 AI 编程助手（npm `@mimo-ai/cli`）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
mimo-code/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── config/
│   └── mimocode.jsonc.tpl ← 自定义 provider 配置模板
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.local/share/mimocode）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`mimo run --yolo "$(cat)"`（`--yolo` 自动批准工作区外访问等权限申请）
- provision：`newchat-sdk/provision/mimo-code.sh` 渲染 `~/.config/mimocode/mimocode.jsonc`，声明自定义 `oneapi` provider（OpenAI 兼容），无需登录
- 模型/Base URL/Key 来自 llm-config（`MIMO_CODE_*` → 根 `.env` 的 `LLM_*`）
- 输出解析：`extractStructuredReplies` 优先，否则整段文本作为回复

## Docker 构建

```bash
docker compose build mimo-code  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/mimo-code/data` | `/root/.local/share/mimocode` | MiMo Code 数据 |
| `./agents/mimo-code/config` | `/opt/agent-set/mimo-code/config:ro` | 配置模板 |
| `./agents/mimo-code/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_mimo_code` | `/data/newchat` | NewChat 运行数据 |
