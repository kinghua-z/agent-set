FROM agent-set/base:latest

# Hermes Agent — Nous Research 自进化 AI 智能体（Python）
# base 镜像已含 python3.11 + pip + pipx + uv
# 版本固定：保证构建可复现；升级时修改 ARG
ARG HERMES_VERSION=0.19.0
RUN pip3 install --no-cache-dir --break-system-packages "hermes-agent==${HERMES_VERSION}"

# 预置配置目录（配置由 provision/hermes.sh 渲染，模板经 compose 只读挂载到 /opt/agent-set/hermes/config）
RUN mkdir -p /root/.hermes

# NewChat config
COPY agents/hermes/newchat.json /opt/newchat/configs/newchat.json