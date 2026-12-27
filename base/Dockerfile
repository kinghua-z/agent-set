# 基础镜像默认官方源；国内可传 --build-arg BASE_IMAGE=m.daocloud.io/docker.io/library/node:24-bookworm-slim
ARG BASE_IMAGE=node:24-bookworm-slim
FROM ${BASE_IMAGE}

# Agent 运行时通用环境：禁用分页/编辑器阻塞，统一 UTF-8
ENV LANG=C.UTF-8 \
    PAGER=cat \
    GIT_PAGER=cat \
    GIT_EDITOR=true

# 可切换 apt 镜像源（默认官方源；国内构建可传 mirrors.aliyun.com 等）
ARG APT_MIRROR=deb.debian.org
RUN sed -i "s|deb.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true

# apt-get update 带重试（Docker Desktop 网络不稳定时防止大文件下载中断）
RUN for i in 1 2 3 4 5; do \
      apt-get update -o Acquire::Retries=3 -o Acquire::http::Timeout=30 && break || sleep 5; \
    done

RUN apt-get install -y --no-install-recommends \
    # 基础工具
    bash git curl wget ca-certificates jq yq ripgrep fd-find file \
    diffutils patch unzip zip xz-utils procps psmisc lsof make \
    # 运行时
    python3 python3-venv python3-pip pipx \
    # 网络联调
    netcat-openbsd iproute2 dnsutils openssl \
    # 协作与验证
    gh sqlite3 shellcheck \
    && rm -rf /var/lib/apt/lists/*

# 固定工具版本，保证构建可复现；升级时同步修改 ARG
ARG UV_VERSION=0.14.0
ARG PNPM_VERSION=12.30.1

# uv：Python 包管理（绕开 PEP 668）
RUN pip3 install --no-cache-dir --break-system-packages "uv==${UV_VERSION}"

# pnpm：前端项目依赖管理
RUN npm install -g "pnpm@${PNPM_VERSION}"

# Debian 的 fd 二进制名为 fdfind，补一个 fd 别名
RUN ln -sf /usr/bin/fdfind /usr/local/bin/fd

# ---- NewChat SDK (adapters, profiles, tools; agent-runtime is downloaded at bootstrap) ----
COPY newchat-sdk/ /opt/newchat/

RUN mkdir -p /opt/newchat/configs /opt/newchat/runtime \
    && chmod +x /opt/newchat/bin/newchat-entrypoint.sh \
    && chmod +x /opt/newchat/bin/newchatctl.mjs \
    && chmod +x /opt/newchat/bin/healthcheck.mjs \
    && ln -sf /opt/newchat/bin/newchatctl.mjs /usr/local/bin/newchatctl

ENV NEWCHAT_DATA_DIR=/data/newchat \
    NEWCHAT_OPT_DIR=/opt/newchat

WORKDIR /workspace

ENTRYPOINT ["/opt/newchat/bin/newchat-entrypoint.sh"]