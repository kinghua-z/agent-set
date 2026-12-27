## Qwen Code

阿里通义实验室开源的终端 AI 编程代理。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g @qwen-code/qwen-code`。

### 使用方式

```bash
docker exec -it qwen-code bash
qwen
```

### 配置

- CLI 命令：`qwen -p "$(cat)" -y --output-format stream-json`（`-y` 自动批准所有工具，headless 必需）
- 模型 / Base URL / Key 由 entrypoint 导出环境变量（`OPENAI_*`、`QWEN_MODEL`）注入，来自根 `.env` 的 `LLM_*`（可用 `QWEN_CODE_*` 覆盖）
- 输出为 stream-json，adapter 优先取 `result` 事件文本

### 权限

Docker `privileged: true` + `-y`，不询问确认
