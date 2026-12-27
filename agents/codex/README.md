## Codex CLI

OpenAI Codex CLI — 命令行 AI 编码助手。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile)（`node:24-bookworm-slim`）本地构建，安装 `@openai/codex`。

### 预装工具

继承 [`agent-set/base`](../base/Dockerfile)：git、curl、wget、jq、yq、ripgrep、fd、file、diffutils、patch、unzip/zip、xz、procps、psmisc、lsof、make、python3.11 + uv、pnpm、nc、iproute2、dig、openssl、gh、sqlite3、shellcheck。

codex 额外安装：`bubblewrap`（沙箱运行）、`build-essential` + `pkg-config`（native 编译）。

### 使用方式

```bash
make shell-codex   # 等价于 docker exec -it codex bash
codex
```

### 配置

- [config.toml](config.toml)：容器启动时复制到 `/root/.codex/config.toml`（Docker Desktop 的 virtiofs 不支持在目录 bind mount 内再挂文件）
  - `model`：由 `LLM_MODEL` 渲染（见 `config/config.toml.tpl`）
  - `sandbox_mode = "danger-full-access"`
  - `approval_policy = "never"`
- `codex/.env`（模板见 `codex/.env.example`）：`OPENAI_API_KEY`、`OPENAI_BASE_URL`

### 权限

Docker `privileged: true` + 内部 `danger-full-access`，完全不询问

### 模型

在 `codex/config.toml` 中修改 `model`；接口地址与密钥通过 `codex/.env` 注入