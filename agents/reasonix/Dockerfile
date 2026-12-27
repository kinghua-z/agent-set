FROM agent-set/base:latest

# Reasonix — DeepSeek-native AI coding agent (Go binary via npm)
# 版本固定：保证构建可复现；升级时修改 ARG
ARG REASONIX_VERSION=2.61.0
RUN npm install -g "reasonix@${REASONIX_VERSION}"

# 预置配置目录
RUN mkdir -p /root/.reasonix

# NewChat config
COPY agents/reasonix/newchat.json /opt/newchat/configs/newchat.json