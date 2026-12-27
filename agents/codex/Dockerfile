FROM agent-set/base:latest

# codex 专属：沙箱运行时 + 编译工具链
ARG APT_MIRROR=deb.debian.org
RUN sed -i "s|deb.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true \
    && apt-get update && apt-get install -y --no-install-recommends \
    bubblewrap build-essential pkg-config \
    && rm -rf /var/lib/apt/lists/*

# 版本固定：保证构建可复现；升级时修改 ARG
ARG CODEX_VERSION=0.179.0
RUN npm install -g "@openai/codex@${CODEX_VERSION}"

# NewChat config
COPY agents/codex/newchat.json /opt/newchat/configs/newchat.json