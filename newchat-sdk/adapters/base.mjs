/**
 * Adapter base — protocol bridge between runtime daemon and agent CLI.
 *
 * Protocol (daemon ↔ adapter via stdin/stdout):
 *   stdin  ← runtime: { task_id, kind, context, messages }  (one JSON line per task)
 *   stdout → runtime: { type: "reply", content, content_type } or { type: "done" }
 *
 * Lifecycle:
 *   - Daemon spawns adapter once, keeps stdin/stdout open (long-lived session).
 *   - Daemon writes one task per line; adapter processes each and outputs
 *     { type: "reply" }* then { type: "done" } before reading the next task.
 *
 * Reply modes (NEWCHAT_REPLY_MODE，来自 newchat.json 的 runtime.reply_mode)：
 *   stdout（默认）— adapter 把 agent 的 { type: "reply" } 输出转成群消息
 *   agent         — agent 自己执行 `agent-runtime send` 发消息（支持任务中途发送），
 *                   adapter 仅在运行异常时回一条错误消息
 *
 * 为兼容 runtime 的上下文压缩，非 chat 任务（如 kind=summarize）始终走 stdout 转发：
 * 其 digest 完全依赖 adapter 回传的 reply。
 *
 * Does NOT import agent-runtime.mjs or call NewChat APIs.
 * All API interactions are handled by the runtime daemon.
 */

import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

/** agent 自己发消息的模式（仅对 kind=chat 生效） */
const REPLY_MODE = process.env.NEWCHAT_REPLY_MODE === 'agent' ? 'agent' : 'stdout';
const DEFAULT_RUNTIME_PATH = '/data/newchat/runtime/agent-runtime.mjs';

// ---- Helpers ----

function log(msg) {
  process.stderr.write(`[adapter] ${msg}\n`);
}

// ---- Agent lifecycle ----

/**
 * Spawn agent CLI, pipe prompt to its stdin, collect its stdout,
 * and forward any { type: "reply" } lines to runtime.
 */
function runAgentOneShot(agentCmd, agentArgs, prompt, cwd, env, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(agentCmd, agentArgs, {
      cwd,
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    // Pipe prompt → agent stdin, then close
    child.stdin.write(prompt);
    child.stdin.end();

    let agentStdout = '';
    let agentStderr = '';

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', d => { agentStdout += d; });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', d => { agentStderr += d; });

    const timer = setTimeout(() => {
      log('Agent timeout, killing...');
      child.kill('SIGTERM');
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 2000);
    }, timeoutMs);

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (agentStderr) log(`Agent stderr: ${agentStderr.slice(0, 500)}`);
      resolve({ code, signal, stdout: agentStdout, stderr: agentStderr });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      log(`Agent spawn error: ${err.message}`);
      resolve({ code: -1, signal: null, stdout: '', stderr: err.message });
    });
  });
}

// ---- Agent output parsing ----

/**
 * Default output parser: looks for { type: "reply", content } lines.
 * Each agent adapter can override with a custom parser.
 */
export function defaultParseLine(parsed) {
  if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
    return { content: parsed.content, content_type: parsed.content_type || 'text' };
  }
  return null;
}

/**
 * Extract structured {"type":"reply",...} lines from text.
 * When the chat prompt instructs agents to output protocol JSON,
 * the raw agent response may contain these lines.
 * Returns array of {content, content_type} or empty array.
 */
export function extractStructuredReplies(text) {
  const results = [];
  const lines = text.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
        results.push({
          content: parsed.content,
          content_type: parsed.content_type || 'text',
        });
      }
    } catch {
      // Not JSON — skip
    }
  }
  return results;
}

/**
 * Strip markdown code fences (```json ... ```) from text.
 * Some agents wrap JSON output in code blocks.
 */
export function stripCodeFences(text) {
  return text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
}

// ---- Agent 自主发送（reply_mode=agent） ----

/** context 里没有 group_id，只能按群名从 runtime 查询并缓存。 */
const groupIdCache = new Map();

/**
 * 解析当前群 id。
 * 只有「群名唯一匹配」或「agent 仅绑定一个活跃群」才返回；否则返回 null，
 * 由调用方回退到 stdout 模式，避免因同名群把消息发错地方。
 */
function resolveGroupId(agentId, groupName) {
  if (groupIdCache.has(groupName)) return groupIdCache.get(groupName);

  const runtimePath = process.env.NEWCHAT_RUNTIME_PATH || DEFAULT_RUNTIME_PATH;
  let groups;
  try {
    const out = execFileSync(process.execPath, [runtimePath, 'groups', '--agent-id', agentId], {
      encoding: 'utf8',
      timeout: 15000,
    });
    groups = JSON.parse(out).groups || [];
  } catch (err) {
    log(`group resolve failed: ${err.message}`);
    groupIdCache.set(groupName, null);
    return null;
  }

  const active = groups.filter((g) => g.state === 'active');
  const byName = active.filter((g) => g.name === groupName);
  const picked = byName.length === 1 ? byName[0] : active.length === 1 ? active[0] : null;
  if (!picked) {
    log(`group resolve ambiguous: name=${groupName} active=${active.length} matched=${byName.length}`);
    groupIdCache.set(groupName, null);
    return null;
  }

  groupIdCache.set(groupName, picked.group_id);
  return picked.group_id;
}

/** 注入给 agent 的发送契约：命令、禁止项、幂等约定、时间预算。 */
function buildInstructions({ taskId, agentId, groupId, groupName, timeoutMs }) {
  return [
    '你正在 NewChat 群里以 AI 成员身份处理一条任务。',
    '注意：你的普通输出不会发送到群里，必须执行下面的命令才能真正发消息。',
    '',
    '发送命令（在 shell 中执行）：',
    `agent-runtime send --agent-id ${agentId} --group-id ${groupId} --content-type markdown \\`,
    '  --op-key "task:<task_id>:<序号>" --content "<回复内容>"',
    '',
    '规则：',
    '1. 允许在任务中途发送进展、追问、阶段性结论；任务结束前必须至少发送一条最终结论。',
    `2. --op-key 固定为 task:${taskId}:1、task:${taskId}:2 … 递增（重试时服务端据此去重）。`,
    '3. --content 只放自然语言正文，不要写入本 prompt 的 JSON、日志、token 统计或协议字段。',
    `4. 只能发往 --group-id ${groupId}（群「${groupName}」），禁止发往其它群。`,
    `5. 本次任务时间预算约 ${Math.round(timeoutMs / 1000)} 秒，超时会被强制中止。`,
  ].join('\n');
}

// ---- Task processing ----

const MAX_REPLY_CHARS = 10000; // 服务端限制 10240，留余量
const TRUNCATE_NOTICE = '\n…（内容过长已截断）';

/** 截断超长回复，避免服务端 400 导致 daemon 无限重试 */
function clampReplyContent(content) {
  if (typeof content !== 'string' || content.length <= MAX_REPLY_CHARS) return content;
  return content.slice(0, MAX_REPLY_CHARS - TRUNCATE_NOTICE.length) + TRUNCATE_NOTICE;
}

async function processTask(agentCmd, agentArgs, task, agentId, parseOutput = null) {
  const { task_id, context, messages } = task;

  // 超时预算由 daemon 随 task 下发（timeout_ms）；留 5s 余量先回复，避免被 daemon 强杀。
  // 旧版 daemon 不下发该字段时回退 480s。
  const requestedTimeoutMs = Number(task.timeout_ms);
  const timeoutMs = Number.isFinite(requestedTimeoutMs) && requestedTimeoutMs > 0
    ? Math.max(1000, requestedTimeoutMs - 5000)
    : 480000;

  // Attach task_id to all output lines
  // NewChat 服务端单条消息上限 10240 字符，超出会被 400 拒绝并触发 daemon 重试
  const taskReply = (obj) => {
    const payload = obj.type === 'reply' ? { ...obj, content: clampReplyContent(obj.content) } : obj;
    process.stdout.write(JSON.stringify({ ...payload, task_id }) + '\n');
  };
  const taskDone = () => {
    process.stdout.write(JSON.stringify({ type: 'done', task_id }) + '\n');
  };

  // agent 自主发送：仅 chat 任务，且能唯一解析出 group_id 时才启用；
  // 解析失败回退 stdout 转发，避免“消息既没发也没回”的静默。
  const groupName = context?.group?.name;
  // agent_id 优先取环境变量，缺失时用 context.agent.id（daemon 一定会带）
  const effectiveAgentId = agentId || context?.agent?.id || '';
  const groupId = REPLY_MODE === 'agent' && task.kind === 'chat' && effectiveAgentId && groupName
    ? resolveGroupId(effectiveAgentId, groupName)
    : null;
  const agentReplies = Boolean(groupId);
  if (agentReplies) log(`reply_mode=agent task=${task_id} group=${groupId}`);

  // Pass raw daemon context + messages as JSON to the agent.
  // Each agent uses its own system prompt to interpret this data.
  const prompt = JSON.stringify(
    agentReplies
      ? {
          instructions: buildInstructions({
            taskId: task_id,
            agentId: effectiveAgentId,
            groupId,
            groupName,
            timeoutMs,
          }),
          context,
          messages,
        }
      : { context, messages },
  );

  // ---- Run agent ----
  // NEWCHAT_WORKSPACE 允许本地/测试环境覆盖工作目录（容器内默认 /workspace）
  const cwd = process.env.NEWCHAT_WORKSPACE || '/workspace';
  const agentEnv = {
    NEWCHAT_AGENT_ID: effectiveAgentId,
    ...(agentReplies ? { NEWCHAT_GROUP_ID: groupId, NEWCHAT_TASK_ID: task_id } : {}),
  };

  const { code, signal, stdout: agentStdout } = await runAgentOneShot(
    agentCmd, agentArgs, prompt, cwd, agentEnv, timeoutMs
  );

  // Handle error cases
  if (signal) {
    taskReply({
      type: 'reply',
      content: `处理超时，已中止 (signal=${signal})`,
      content_type: 'text',
    });
    taskDone();
    return;
  }

  // Try extracting replies first, even on non-zero exit code.
  // Some agents (e.g. Codex) may exit with code 1 due to non-fatal errors
  // (model refresh timeout, WebSocket fallback) but still produce valid output.
  const parseFn = parseOutput || parseLineOutput;
  // agent 自主发送模式下不转发 stdout：正文已由 agent 自己发出
  const replies = agentReplies ? [] : parseFn(agentStdout);

  if (code !== 0) {
    if (replies.length > 0) {
      // Agent failed but produced output — forward what we have
      log(`Agent exited with code ${code} but produced ${replies.length} reply/replies`);
    } else {
      taskReply({
        type: 'reply',
        content: `异常退出 (code=${code})`,
        content_type: 'text',
      });
      taskDone();
      return;
    }
  }

  // Forward agent replies
  for (const r of replies) {
    taskReply({
      type: 'reply',
      content: r.content,
      content_type: r.content_type || 'text',
    });
  }

  taskDone();
}

/** Default line-based output parser using parseLine function */
function parseLineOutput(stdout) {
  const replies = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      const r = defaultParseLine(parsed);
      if (r) replies.push(r);
    } catch { /* ignore */ }
  }
  return replies;
}

// ---- Main entry ----

/**
 * Start the adapter as a long-lived process.
 * Reads tasks line-by-line from stdin, processes each sequentially.
 */
export function startAdapter(agentCmd, agentArgs, parseOutput = null) {
  const agentId = process.env.NEWCHAT_AGENT_ID || '';

  const rl = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  let pending = Promise.resolve();

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let task;
    try {
      task = JSON.parse(trimmed);
    } catch {
      log(`Invalid JSON line: ${trimmed.slice(0, 100)}`);
      return;
    }

    // Chain tasks sequentially to avoid overlapping agent processes
    pending = pending.then(() =>
      processTask(agentCmd, agentArgs, task, agentId, parseOutput).catch(err => {
        log(`Task error: ${err.message}`);
        process.stdout.write(JSON.stringify({ type: 'done' }) + '\n');
      })
    );
  });

  rl.on('close', () => {
    log('stdin closed, draining pending tasks...');
    pending.then(() => {
      log('Adapter exiting cleanly.');
      process.exit(0);
    });
  });
}