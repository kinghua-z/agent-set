FROM agent-set/base:latest

# Pi — minimal terminal coding agent harness
# 版本固定：保证构建可复现；升级时修改 ARG
ARG PI_VERSION=1.10.0
RUN npm install -g --ignore-scripts "@earendil-works/pi-coding-agent@${PI_VERSION}"

# 预置配置目录
RUN mkdir -p /root/.pi/agent

# NewChat config
COPY agents/pi/newchat.json /opt/newchat/configs/newchat.json