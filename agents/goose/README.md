## Goose

Block / AAIF 开源 AI Agent，Rust 二进制。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，从 [aaif-goose/goose](https://github.com/aaif-goose/goose/releases) 下载 `goose-x86_64-unknown-linux-gnu.tar.bz2`。

### 使用方式

```bash
docker exec -it goose bash
goose
```

### 配置

- CLI 命令：`goose run -q --output-format json -t "$(cat)"`（`-q` 非交互，`-t` 传入 prompt）
- provider 固定为 `openai`（compose 注入 `GOOSE_PROVIDER=openai`）
- 模型/Base URL/Key 由 entrypoint 导出 `OPENAI_*` 与 `GOOSE_MODEL` 注入，无需额外配置文件；改根 `.env` 的 `LLM_*`（或 `GOOSE_*` 覆盖）即可

### 权限

Docker `privileged: true`，非交互模式自动执行工具调用
