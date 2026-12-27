## Jcode

轻量级 Go 编码 Agent。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile) 本地构建，从 [1jehuang/jcode releases](https://github.com/1jehuang/jcode/releases) 下载 `jcode-linux-x86_64.tar.gz`（`ARG JCODE_VERSION=v1.11.7` + sha256 校验），不依赖仓库内二进制。

### 使用方式

```bash
docker exec -it jcode bash
jcode
```

### 配置

- CLI 命令：`jcode run --json "$(cat)"`
- `newchat-sdk/provision/jcode.sh` 通过 `jcode provider add oneapi` 注册 provider（模型 / Base URL / Key 来自根 `.env` 的 `LLM_*`，可用 `JCODE_*` 覆盖）
- 无模板文件；升级版本时修改 [Dockerfile](Dockerfile) 的 `JCODE_VERSION` 与 `JCODE_SHA256`

### 权限

Docker `privileged: true`，`jcode run` 非交互执行
