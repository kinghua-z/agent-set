## DSH (DeepSeek Harness)

DeepSeek 官方 Agent，以 HTTP API 方式暴露 SSE 对话接口。

### 镜像

`ghcr.io/smanx/deepseek-harness:0.2.0-rc.2`（预构建镜像，无需本地 build）

### 端口

`3080` — 通过 HTTP POST 发起对话，SSE 流式返回

### 使用方式

```bash
curl -X POST http://localhost:3080/ \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "你好"}]}'
```

### 配置

环境变量在 `dsh/.env`（模板见 `dsh/.env.example`），compose 通过 `env_file` 引入：

- `DEEPSEEK_API_KEY`：API Key
- `DEEPSEEK_BASE_URL`：Base URL

### 权限

`DSH_PERMISSION_MODE=danger-full-access` — 最高权限，不询问确认