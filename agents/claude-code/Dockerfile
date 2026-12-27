FROM agent-set/base:latest

# 版本固定：保证构建可复现；升级时修改 ARG
ARG CLAUDE_CODE_VERSION=2.1.353
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}"

# 以 root 运行：IS_SANDBOX=1 豁免 Claude Code 的 root 校验，配合 --dangerously-skip-permissions 全权限
RUN printf "%s\n" "alias claude='IS_SANDBOX=1 command claude --dangerously-skip-permissions'" >> /root/.bashrc

# 预置 onboarding 与 workspace 信任状态，跳过首次进入的交互确认
RUN printf '%s\n' '{"hasCompletedOnboarding": true, "projects": {"/workspace": {"hasTrustDialogAccepted": true}}}' > /root/.claude.json

# NewChat config
COPY agents/claude-code/newchat.json /opt/newchat/configs/newchat.json

# agent-runtime send/react 依赖 IS_SANDBOX
ENV IS_SANDBOX=1