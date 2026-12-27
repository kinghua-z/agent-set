FROM agent-set/base:latest

# Qwen Code CLI — 阿里通义实验室 AI 编程代理
# 版本固定：保证构建可复现；升级时修改 ARG
ARG QWEN_CODE_VERSION=0.30.8
RUN npm install -g "@qwen-code/qwen-code@${QWEN_CODE_VERSION}"

# NewChat config
COPY agents/qwen-code/newchat.json /opt/newchat/configs/newchat.json