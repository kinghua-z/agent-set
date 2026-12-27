## Pi

极简终端编码 Agent。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g --ignore-scripts @earendil-works/pi-coding-agent`。

### 使用方式

```bash
docker exec -it pi bash
pi
```

### 配置

- CLI 命令：`pi --print "$(cat)"`（非交互输出）
- `newchat-sdk/provision/pi.sh` 由 [models.json.tpl](config/models.json.tpl) 与 [settings.json.tpl](config/settings.json.tpl) 渲染 `~/.pi/agent/models.json`、`~/.pi/agent/settings.json`
- 模型 / Base URL / Key 来自根 `.env` 的 `LLM_*`（可用 `PI_*` 覆盖）；adapter 不硬编码 `--model`

### 权限

Docker `privileged: true`，非交互自动执行
