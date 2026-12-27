## OpenCode

开源终端编程代理。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g @opencode/cli`。

### 使用方式

```bash
docker exec -it opencode bash
opencode
```

### 配置

- CLI 命令：`opencode run --format json --auto "$(cat)"`（`--auto` 自动批准）
- [config.json](config.json) 声明 `oneapi` provider（OpenAI 兼容），字段通过 `{env:...}` 插值：`OPENCODE_MODEL` / `OPENAI_BASE_URL` / `OPENAI_API_KEY`，由 entrypoint 从根 `.env` 的 `LLM_*` 解析导出（可用 `OPENCODE_*` 覆盖）
- compose 启动时把 `config.json` 复制到 `/root/.config/opencode/opencode.json`
- 输出为 NDJSON 事件流，adapter 只取 `type=text` 的文本

### 权限

Docker `privileged: true` + `--auto`，不询问确认
