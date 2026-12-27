# configs

Agent 配置文件目录。每个 Agent 的 `newchat.json` 映射到这里，供 `config.mjs` 的 `loadAgentConfig()` 读取。

## 文件约定

- 容器内路径：`/opt/newchat/configs/`
- daemon 按 `newchat.json` 文件名加载：`loadAgentConfig('newchat')`
- 映射方式：各 Agent 目录下的 `newchat.json` 通过 bind mount 映射

## 映射关系

| 主机文件 | 容器文件 | 所属 |
|----------|----------|------|
| `dsh/newchat.json` | 不在此目录 | dsh |
| `claude-code/newchat.json` | 不在此目录 | claude-code |
| `codex/newchat.json` | 不在此目录 | codex |
| `openclaw/newchat.json` | 不在此目录 | openclaw |

目前各 Agent 的 `newchat.json` 存放在各自的 agent 子目录中，通过 docker-compose volumes 单独挂载。此目录预留给未来统一管理配置。