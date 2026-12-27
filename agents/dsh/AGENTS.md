# dsh — DeepSeek Agent 容器目录

DeepSeek Harness (DSH) — DeepSeek 官方 Agent 框架。镜像 `ghcr.io/smanx/deepseek-harness:0.2.0-rc.2`。

## 目录结构

```
dsh/
├── .env              ← DEEPSEEK_API_KEY + DEEPSEEK_BASE_URL（不提交）
├── .env.example      ← 模板
├── newchat.json      ← Agent 配置（name/platform/adapter/runtime/executor）
├── README.md         ← 说明
├── data/             ← Agent 数据（persist volume mount）
│   ├── profiles/headless/cordis.patch.yml  ← 模型名 patch（deepseek-flash → LLM_MODEL）
│   ├── sessions/     ← 会话日志
│   └── storages/     ← 投影缓存
└── workspace/        ← Agent 工作目录（persist volume mount）
```

## 关键配置

- DSH 以 headless 模式运行：`dsh headless --json`
- Permission mode: `danger-full-access`（最高权限）
- 默认模型通过 `cordis.patch.yml` override 为根 `.env` 中 `LLM_MODEL` 指定的模型
- entrypoint 中 Phase 1.6 会 patch 所有 pi-ai catalog 文件中的模型名

## 数据卷映射

| 主机路径 | 容器路径 | 用途 |
|----------|----------|------|
| `./dsh/data` | `/root/.dsh` | DSH 数据目录 |
| `./dsh/workspace` | `/workspace` | 工作目录 |
| `./newchat-sdk` | `/opt/newchat:ro` | SDK 只读挂载 |
| `newchat_data_dsh` | `/data/newchat` | NewChat 运行数据