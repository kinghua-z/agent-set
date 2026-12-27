## Crush

Charm 出品的终端 AI 编程助手。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，`npm install -g @charmland/crush` 安装 Go 二进制。

### 使用方式

```bash
docker exec -it crush bash
crush
```

### 配置

- CLI 命令：`crush run -y "$(cat)"`（`-y` 自动批准工具调用）
- `newchat-sdk/provision/crush.sh` 由 [crushrc.tpl](config/crushrc.tpl) 渲染 `~/.config/crush/crushrc`，声明 `oneapi` provider 与默认模型；只需改根 `.env` 的 `LLM_*`（或 `CRUSH_*` 覆盖）
- 注意：crushrc 是配置脚本，`provider add` / `model add` 只能在 crushrc 中执行，不是 CLI 子命令

### 权限

Docker `privileged: true` + `-y`，工具调用不询问确认
