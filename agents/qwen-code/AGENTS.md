# qwen-code — Qwen Code Agent 容器目录

Qwen Code — 阿里通义实验室开源的终端 AI 编程代理（npm `@qwen-code/qwen-code`）。通过 `Dockerfile` 自构建镜像。

## 目录结构

```
qwen-code/
├── .env              ← API Key/Base URL/模型覆盖（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（reply_mode=agent）
├── Dockerfile        ← 自构建镜像
├── README.md         ← 说明
├── data/             ← Agent 数据（挂载到 /root/.qwen）
└── workspace/        ← 工作目录
```

## 关键配置

- CLI 命令：`qwen -p "$(cat)" -y --output-format stream-json`
  - `-y`（yolo）必须保留：缺少时 headless 下 shell 工具被关闭，Agent 无法调用 `agent-runtime send`
- 输出解析：解析 stream-json 的 `assistant` 消息与 `result` 事件，优先取 `result` 避免重复；兼容 `{"type":"reply"}` 行
- 模型/Key：无 provision 脚本与模板，entrypoint Phase 1.65 导出 `OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` 与 `QWEN_MODEL` 环境变量注入（`QWEN_CODE_*` → 根 `.env` 的 `LLM_*`）

## Docker 构建

```bash
docker compose build qwen-code  # 或 make build
```

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./agents/qwen-code/data` | `/root/.qwen` | Qwen Code 数据 |
| `./agents/qwen-code/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_qwen_code` | `/data/newchat` | NewChat 运行数据 |
