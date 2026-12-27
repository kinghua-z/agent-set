## Hermes

Nous Research 开源自进化 AI Agent（Python）。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`pip3 install hermes-agent`。

### 使用方式

```bash
docker exec -it hermes bash
hermes
```

### 配置

- CLI 命令：`hermes chat -q "$(cat)" -Q --yolo`（`-Q` 安静模式，`--yolo` 自动批准）
- `newchat-sdk/provision/hermes.sh` 由 [config.yaml.tpl](config/config.yaml.tpl) 与 [env.tpl](config/env.tpl) 渲染 `~/.hermes/config.yaml`、`~/.hermes/.env`
- 模型 / Base URL / Key 来自根 `.env` 的 `LLM_*`（可用 `HERMES_*` 覆盖）；`display.show_reasoning` 已关闭，不输出思考过程
- adapter 会过滤 `tirith security scanner` 提示行

### 权限

Docker `privileged: true` + `--yolo`，不询问确认
