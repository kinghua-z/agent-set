## Reasonix

DeepSeek 原生 AI 编码代理。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g reasonix`。

### 使用方式

```bash
docker exec -it reasonix bash
reasonix
```

### 配置

- CLI 命令：`reasonix run --yolo --output-format json "$(cat)"`（`--yolo` 自动批准）
- `newchat-sdk/provision/reasonix.sh` 由 [config.toml.tpl](config/config.toml.tpl) 与 [env.tpl](config/env.tpl) 渲染 `~/.reasonix/config.toml`、`~/.reasonix/.env`
- provider 为自定义 OpenAI 兼容通道，模型 / Base URL / Key 来自根 `.env` 的 `LLM_*`（可用 `REASONIX_*` 覆盖）；bash 沙箱已关闭

### 权限

Docker `privileged: true` + `--yolo` + 无沙箱，不询问确认
