FROM agent-set/base:latest

# Crush — Charm's terminal coding assistant (Go binary via npm)
# 版本固定：保证构建可复现；升级时修改 ARG
ARG CRUSH_VERSION=1.1.0
RUN npm install -g "@charmland/crush@${CRUSH_VERSION}"

# 预置配置目录
RUN mkdir -p /root/.config/crush

# NewChat config
COPY agents/crush/newchat.json /opt/newchat/configs/newchat.json