## MiMo Code

小米开源的终端 AI 编程助手。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g @mimo-ai/cli`。

### 使用方式

```bash
docker exec -it mimo-code bash
mimo
```

### 配置

- CLI 命令：`mimo run --yolo "$(cat)"`（`--yolo` 自动批准工具调用）
- `newchat-sdk/provision/mimo-code.sh` 由 [mimocode.jsonc.tpl](config/mimocode.jsonc.tpl) 渲染 `~/.config/mimocode/mimocode.jsonc`
- 使用自定义 OpenAI 兼容 provider，不需要小米账号登录；模型 / Base URL / Key 来自根 `.env` 的 `LLM_*`（可用 `MIMO_CODE_*` 覆盖）

### 权限

Docker `privileged: true` + `--yolo`，不询问确认
