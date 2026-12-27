FROM agent-set/base:latest

# Jcode — lightweight Go coding agent harness
# 从 GitHub Release 下载（避免仓库内携带大体积二进制）
# 更新版本：修改 JCODE_VERSION 并同步 JCODE_SHA256（见 release 页 assets 的 sha256 digest）
ARG JCODE_VERSION=v1.11.7
ARG JCODE_SHA256=b8188deb7f65b1297570bfff213e8e891538895ecf7719018e89810132c7372f

RUN set -eu; \
    tmp="$(mktemp -d)"; \
    curl -fsSL -o "$tmp/jcode.tar.gz" \
      "https://github.com/1jehuang/jcode/releases/download/${JCODE_VERSION}/jcode-linux-x86_64.tar.gz"; \
    echo "${JCODE_SHA256}  $tmp/jcode.tar.gz" | sha256sum -c -; \
    mkdir -p /root/.local/bin; \
    tar -xzf "$tmp/jcode.tar.gz" -C "$tmp"; \
    cp "$tmp/jcode-linux-x86_64" /root/.local/bin/jcode; \
    cp "$tmp/jcode-linux-x86_64.bin" /root/.local/bin/jcode-linux-x86_64.bin; \
    chmod +x /root/.local/bin/jcode /root/.local/bin/jcode-linux-x86_64.bin; \
    ln -sf /root/.local/bin/jcode /usr/local/bin/jcode; \
    rm -rf "$tmp"

ENV PATH="/root/.local/bin:$PATH"

# 预置配置目录
RUN mkdir -p /root/.jcode

# NewChat config
COPY agents/jcode/newchat.json /opt/newchat/configs/newchat.json
