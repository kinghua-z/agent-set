FROM agent-set/base:latest

# MiMo Code CLI — 小米开源终端 AI 编程助手
# 版本固定：保证构建可复现；升级时修改 ARG
ARG MIMO_CODE_VERSION=0.1.18
RUN npm install -g "@mimo-ai/cli@${MIMO_CODE_VERSION}"

# 预置配置目录
RUN mkdir -p /root/.config/mimocode /root/.local/share/mimocode

# NewChat config
COPY agents/mimo-code/newchat.json /opt/newchat/configs/newchat.json