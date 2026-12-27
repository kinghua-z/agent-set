# runtime

Agent runtime daemon 的本地缓存目录。容器内的 `/data/newchat/runtime/` 持久化到 Docker volume。

## 文件

- `agent-runtime.mjs` — daemon 主程序，由 entrypoint 的 Phase 0 从 NewChat 服务端下载
- `.new` — 后台 updater 下载新版本时的临时文件

## 更新机制

entrypoint 的 Phase 1.7 启动一个后台 updater，每 48h 检查 NewChat 服务端是否有新版本。检测到更新时自动替换文件并重启容器。

首次启动时文件不存在，会从 `$NEWCHAT_BASE_URL/agent-runtime.mjs` 下载。

## 注意

此目录由 entrypoint 自动管理，**不应手动修改**。删除此文件会触发重新下载。