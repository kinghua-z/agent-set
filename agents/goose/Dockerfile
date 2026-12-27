FROM agent-set/base:latest

# 可切换 apt 镜像源（默认官方源；国内构建可传 mirrors.aliyun.com 等）
ARG APT_MIRROR=deb.debian.org
RUN sed -i "s|deb.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true \
    && apt-get update && apt-get install -y --no-install-recommends bzip2 \
    && rm -rf /var/lib/apt/lists/*

# Goose — Block/AAIF open-source AI agent (Rust binary)
# 版本固定：修改版本时同步更新 GOOSE_VERSION 与 GOOSE_SHA256（见 release assets 的 sha256 digest）
ARG GOOSE_VERSION=v1.64.0
ARG GOOSE_SHA256=60d18abe7a93a38b4986192e317e11346761c4d25a5bd6faf831a1fc3246f4ad

# Download binary directly (install script needs /dev/tty for interactive config)
RUN set -eu; \
    tmp="$(mktemp -d)"; \
    curl -fsSL -o "$tmp/goose.tar.bz2" \
      "https://github.com/aaif-goose/goose/releases/download/${GOOSE_VERSION}/goose-x86_64-unknown-linux-gnu.tar.bz2"; \
    echo "${GOOSE_SHA256}  $tmp/goose.tar.bz2" | sha256sum -c -; \
    mkdir -p /root/.local/bin; \
    tar -xjf "$tmp/goose.tar.bz2" -C "$tmp"; \
    mv "$tmp/goose" /root/.local/bin/goose; \
    chmod +x /root/.local/bin/goose; \
    rm -rf "$tmp"

ENV PATH="/root/.local/bin:$PATH"

# NewChat config
COPY agents/goose/newchat.json /opt/newchat/configs/newchat.json
