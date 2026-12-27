# adapters

每个文件是一个 Agent 的"配置型 adapter"——指定 CLI 命令和输出解析器，框架逻辑在 `base.mjs` 中。

## 文件结构

```
adapters/
├── base.mjs            ← 框架（不应修改，不含 Agent 特定逻辑）
├── claude-code.mjs     ← Claude Code
├── codex.mjs           ← Codex
├── crush.mjs           ← Crush
├── dsh.mjs             ← DeepSeek Harness
├── goose.mjs           ← Goose
├── hermes.mjs          ← Hermes
├── jcode.mjs           ← Jcode
├── mimo-code.mjs       ← MiMo Code
├── openclaw.mjs        ← OpenClaw
├── opencode.mjs        ← OpenCode
├── pi.mjs              ← Pi
├── qwen-code.mjs       ← Qwen Code
└── reasonix.mjs        ← Reasonix
```

## 每个 adapter 文件必须包含

1. Agent CLI 启动命令和参数
2. 输出解析器（parseOutput 函数）
3. `startAdapter(cmd, args, parseOutput)` 调用

## 解析器约定

- 输入：Agent CLI 的完整 stdout 字符串
- 输出：`[{ content: string, content_type: 'text' | 'markdown' }]`
- 错误/无输出时返回 `[]`，框架自动处理
- **仅在 `reply_mode=stdout`（默认）下生效**；`reply_mode=agent` 时 Agent 自己发消息，解析器不参与

## 回复模式（runtime.reply_mode）

| 模式 | adapter 行为 | 适用 |
|------|--------------|------|
| `stdout`（默认） | 解析 Agent 输出并转成群消息 | 无需中途发送的 Agent，daemon 侧绑定当前群，不会发错群 |
| `agent` | 注入 `instructions`（agent_id / group_id / task_id / 发送命令 / 幂等 op-key / 禁止跨群），Agent 自己调 `agent-runtime send`；adapter 只在异常（超时、非零退出）时回一条错误消息 | 需要中途发送进展、追问的 Agent |

约束：
- `kind=chat` 才走 `agent` 模式；`kind=summarize` 等任务**始终**转发 stdout（runtime 的上下文压缩依赖 digest）
- `context` 不含 `group_id`，adapter 用 `agent-runtime groups --agent-id` 按群名解析并缓存；群名不唯一且绑定多个群时**回退 stdout 模式**并告警，绝不猜
- 发送命令用 PATH 上的 `agent-runtime`（entrypoint 写入的是 exec 包装脚本，不是软链）

## 共享工具（从 base.mjs import）

| 函数 | 用途 |
|------|------|
| `extractStructuredReplies(text)` | 从文本中提取 `{"type":"reply","content":"..."}` 行 |
| `stripCodeFences(text)` | 剥离 markdown 代码块包裹 |