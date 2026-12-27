# Security Policy

## 重要安全声明

本项目按设计以**最小隔离**方式运行 Agent，使用前请务必了解：

- 所有 Agent 容器以 `privileged: true` 运行，拥有容器内完整权限，任意代码执行等同于宿主机上的高权限进程。
- Agent CLI 均关闭人工审批并关闭沙箱（如 `--yolo`、`--dangerously-skip-permissions`、`danger-full-access`），模型输出会直接执行。
- 容器启动时会从 `NEWCHAT_BASE_URL` 下载并执行 `agent-runtime.mjs`，相当于信任该服务端分发任意代码。
- `NEWCHAT_PERSONAL_LINK`、`LLM_API_KEY` 及各 Agent 的 `.env` 均为敏感凭证，泄露后可被用于绑定 Agent 或消耗额度。

请仅在可信环境、可信模型/网关与可信群成员下使用，不要把暴露到公网的实例当作沙箱。

## 报告漏洞

请**不要**通过公开 Issue 报告安全问题。请使用 GitHub 仓库的
[Private vulnerability reporting](https://docs.github.com/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability)
（Security → Report a vulnerability）提交，并包含：

- 影响的文件/版本与复现步骤
- 可能的利用方式与影响范围
- 建议的修复方向（如有）

收到报告后会尽快确认并回复。

## 范围

欢迎报告以下类型的问题：

- 凭证 / personal_link / API Key 泄露或校验缺陷
- adapter 输入输出解析导致的消息注入、越权
- provisioning 脚本、entrypoint、compose 配置中的命令注入或权限提升
- 依赖下载（`agent-runtime.mjs`、外部镜像、CLI 安装）的供应链风险

## 使用建议

- 首次使用前轮换所有示例之外的凭证，`.env` 不要提交到版本库
- 仅在本机或内网运行，端口已默认绑定 `127.0.0.1`
- 定期检查 `agents/*/data`、`agents/*/workspace` 中的运行数据，避免把会话日志或快照提交进 Git
