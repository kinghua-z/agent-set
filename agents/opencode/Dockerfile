FROM agent-set/base:latest

# OpenCode CLI — 开源编程代理
# 版本固定：保证构建可复现；升级时修改 ARG
ARG OPENCODE_VERSION=2.6.5
RUN npm install -g "@opencode/cli@${OPENCODE_VERSION}"

# NewChat config
COPY agents/opencode/newchat.json /opt/newchat/configs/newchat.json