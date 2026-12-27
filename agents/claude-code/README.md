## Claude Code

Anthropic Claude Code CLI — 命令行 AI 编码助手。

### 镜像

基于 [`agent-set/base`](../base/Dockerfile)（`node:24-bookworm-slim`）本地构建，安装 `@anthropic-ai/claude-code`。

以 **root** 运行，Agent 拥有容器内完整权限，可直接装包、改系统配置。

### 预装工具

继承 [`agent-set/base`](../base/Dockerfile)：git、curl、wget、jq、yq、ripgrep、fd、file、diffutils、patch、unzip/zip、xz、procps、psmisc、lsof、make、python3.11 + uv、pnpm、nc、iproute2、dig、openssl、gh、sqlite3、shellcheck。

### 使用方式

```bash
make shell-claude   # 等价于 docker exec -it claude-code bash
claude
```

### 权限

- Docker `privileged: true`
- 以 root 运行；`IS_SANDBOX=1` 豁免 Claude Code 对 root 使用 bypass 模式的校验（compose 环境变量 + alias 内均已设置）
- alias 自动附带 `--dangerously-skip-permissions`（在 `/root/.bashrc`）
- [settings.json](settings.json) 于容器启动时复制到 `~/.claude/settings.json`（virtiofs 不支持目录内嵌套文件挂载）：`defaultMode=bypassPermissions`、`skipDangerousModePermissionPrompt=true`
- 镜像内置 `~/.claude.json`：已完成 onboarding、`/workspace` 信任已预设

进入容器后直接输入 `claude` 即可，不会询问权限。

> 兼容性提示：`IS_SANDBOX` 为 Claude Code 的 root 豁免开关，非官方文档保证项。若未来版本移除该豁免，`claude` 会直接报错退出，此时回退方案是改用非 root 用户 + `sudo` NOPASSWD。

### 认证

环境变量在 `claude-code/.env`（模板见 `claude-code/.env.example`）：

- `ANTHROPIC_BASE_URL`：不要带 `/v1/messages` 后缀
- `ANTHROPIC_AUTH_TOKEN`：Bearer 认证（优先）
- `ANTHROPIC_API_KEY`：x-api-key 认证（兼容）

### 模型

`ANTHROPIC_MODEL` 由根 `.env` 的 `LLM_MODEL`（或 `agents/claude-code/.env` 的 `CLAUDE_CODE_MODEL`）决定，通过兼容 Anthropic 协议的代理访问