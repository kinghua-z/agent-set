SHELL := /bin/bash
AGENTS := dsh openclaw codex claude-code opencode hermes qwen-code pi goose jcode crush reasonix mimo-code
## 需要启动的 Agent（逗号或空格分隔），读取根 .env 的 ENABLED_AGENTS；缺省/留空 = 全部
## 优先级：命令行 > 环境变量 > .env > 全部
comma := ,
ENABLED_AGENTS ?= $(shell sed -n 's/^ENABLED_AGENTS[[:space:]]*=[[:space:]]*//p' .env 2>/dev/null | tail -n 1 | tr -d '"')
# override：让命令行/环境的 ENABLED_AGENTS 也走逗号归一化和空值兜底
override ENABLED_AGENTS := $(strip $(subst $(comma), ,$(ENABLED_AGENTS)))
ifeq ($(ENABLED_AGENTS),)
override ENABLED_AGENTS := $(AGENTS)
endif
AGENT_DIRS := $(addprefix agents/,$(AGENTS))
APT_MIRROR ?= deb.debian.org
BASE_IMAGE ?= node:24-bookworm-slim
export APT_MIRROR

.PHONY: init base check-agents up down build build-all logs ps test lint \
	shell-codex shell-claude shell-dsh shell-openclaw shell-opencode shell-hermes shell-qwen-code

## 创建各 Agent 的 data/workspace 目录；缺失的 .env 从 .env.example 生成（权限 600）
init:
	@for a in $(AGENT_DIRS); do \
		mkdir -p $$a/data $$a/workspace; \
		if [ -f $$a/.env.example ] && [ ! -f $$a/.env ]; then \
			cp $$a/.env.example $$a/.env; \
			chmod 600 $$a/.env; \
			echo "created $$a/.env from example (mode 600)"; \
		fi; \
	done
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		chmod 600 .env; \
		echo "created .env from example (mode 600) - edit with your NEWCHAT_PERSONAL_LINK"; \
	fi

## 构建共享基础镜像（所有 CLI Agent 的底座，含 newchat-sdk）
base:
	docker build --build-arg BASE_IMAGE=$(BASE_IMAGE) --build-arg APT_MIRROR=$(APT_MIRROR) -t agent-set/base:latest -f base/Dockerfile .

## 校验 ENABLED_AGENTS：非空且都在已知列表内
check-agents:
	@bad=""; for a in $(ENABLED_AGENTS); do \
		case " $(AGENTS) " in *" $$a "*) ;; *) bad="$$bad $$a";; esac; \
	done; \
	if [ -n "$$bad" ]; then \
		echo "ENABLED_AGENTS 含未知 agent:$$bad" >&2; \
		echo "可选: $(AGENTS)" >&2; \
		exit 2; \
	fi; \
	echo "启动 agent: $(ENABLED_AGENTS)"

## 启动 Agent（按 ENABLED_AGENTS 选择性启动；缺省/留空 = 全部）
up: init base check-agents
	docker compose up -d $(ENABLED_AGENTS)

## 停止全部 Agent（docker compose down 会清理整个 project，与 ENABLED_AGENTS 无关）
down:
	docker compose down

## 构建自建镜像（base + ENABLED_AGENTS 需要构建的镜像）
build: base check-agents
	docker compose build $(ENABLED_AGENTS)

## 构建全部镜像（含未启用的 Agent）
build-all: base
	docker compose build

## 查看运行状态与日志
ps:
	docker compose ps

logs:
	docker compose logs -f --tail=100

logs-dsh:
	docker compose logs -f --tail=100 dsh

logs-openclaw:
	docker compose logs -f --tail=100 openclaw

logs-codex:
	docker compose logs -f --tail=100 codex

logs-claude:
	docker compose logs -f --tail=100 claude-code

## 进入 Agent 容器调试
shell-codex:
	docker exec -it codex bash

shell-claude:
	docker exec -it claude-code bash

shell-dsh:
	docker exec -it dsh bash

shell-openclaw:
	docker exec -it openclaw bash

shell-opencode:
	docker exec -it opencode bash

shell-hermes:
	docker exec -it hermes bash

shell-qwen-code:
	docker exec -it qwen-code bash

## NewChat 管理命令（在容器内执行，范围 = ENABLED_AGENTS）
newchat-status:
	@for a in $(ENABLED_AGENTS); do \
		echo "=== $$a ==="; \
		docker exec $$a node /opt/newchat/bin/newchatctl.mjs status 2>/dev/null || echo "  (not running)"; \
	done

newchat-health:
	@for a in $(ENABLED_AGENTS); do \
		echo "=== $$a ==="; \
		docker exec $$a node /opt/newchat/bin/healthcheck.mjs 2>/dev/null || echo "  (not running)"; \
	done

## 自动化测试：adapter 纯函数 + 协议链路 + 项目配置一致性（node:test，零第三方依赖）
test:
	node --test newchat-sdk/test/*.test.mjs

## 静态检查：JS 语法（node --check）+ Shell 语法（bash -n）
lint:
	@set -e; \
	find newchat-sdk -type f -name '*.mjs' -print0 | while IFS= read -r -d '' f; do node --check "$$f"; done; \
	for f in newchat-sdk/bin/*.sh newchat-sdk/provision/*.sh agents/*/bin/*; do \
		if [ -f "$$f" ] && head -n 1 "$$f" | grep -q '^#!.*\b\(ba\)\?sh'; then bash -n "$$f"; fi; \
	done; \
	echo "lint ok"