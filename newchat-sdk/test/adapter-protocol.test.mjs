/**
 * adapter 协议链路测试：spawn 真实 adapter 进程，走 stdin/stdout JSON 协议。
 * 覆盖：@all 触发回复、不触发策略时只输出 done、CLI 异常退出、prompt 透明传递。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ADAPTER = fileURLToPath(new URL('./fixtures/adapter.mjs', import.meta.url));
const RUNTIME_GROUPS = fileURLToPath(new URL('./fixtures/runtime-groups.mjs', import.meta.url));
const WORKDIR = mkdtempSync(join(tmpdir(), 'newchat-adapter-test-'));

/** 启动 adapter，写入一条 task，等进程退出后返回解析后的输出行 */
function runAdapter(task, mode = 'echo', extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [ADAPTER], {
      env: {
        ...process.env,
        FAKE_CLI_MODE: mode,
        NEWCHAT_WORKSPACE: WORKDIR,
        NEWCHAT_AGENT_ID: 'agent-1',
        ...extraEnv,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
    child.on('error', reject);
    child.on('close', (code) => {
      const lines = stdout
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => JSON.parse(l));
      resolve({ code, stderr, lines });
    });

    child.stdin.write(JSON.stringify(task) + '\n');
    child.stdin.end();
  });
}

const context = { group: { name: '测试群' }, owner: { owner_id: 'owner-1' } };
const messages = [
  {
    id: 'm-1',
    author: { id: 'u-1', name: '测试用户' },
    content: { text: '你好' },
    mentions: [{ kind: 'all_agents', id: 'all' }],
  },
];

test('@all 触发回复：输出 reply + done，且 task_id 透传', async () => {
  const task = { task_id: 't-1', kind: 'chat', context, messages };
  const { code, lines } = await runAdapter(task);

  assert.equal(code, 0);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].type, 'reply');
  assert.equal(lines[0].task_id, 't-1');
  assert.equal(lines[1].type, 'done');
  assert.equal(lines[1].task_id, 't-1');
});

test('adapter 是透明管道：CLI 收到的 prompt 与 daemon 传入的 {context, messages} 一致', async () => {
  const { lines } = await runAdapter({ task_id: 't-2', kind: 'chat', context, messages });
  const reply = lines.find((l) => l.type === 'reply');

  assert.ok(reply, '应产生 reply');
  assert.deepEqual(JSON.parse(reply.content), { context, messages });
});

test('未被 @ 的消息也交给 agent 判断：仍输出 reply + done', async () => {
  const silentMessages = [
    { id: 'm-2', author: { id: 'u-1' }, content: { text: '随便聊聊' }, mentions: [] },
  ];
  const { lines } = await runAdapter({
    task_id: 't-3',
    kind: 'chat',
    context: { group: { name: '测试群' } },
    messages: silentMessages,
  });

  assert.equal(lines.length, 2);
  assert.equal(lines[0].type, 'reply');
  assert.equal(lines[1].type, 'done');
});

test('CLI 异常退出：回复异常提示 + done', async () => {
  const { lines } = await runAdapter(
    { task_id: 't-4', kind: 'chat', context, messages },
    'fail'
  );

  assert.equal(lines.length, 2);
  assert.equal(lines[0].type, 'reply');
  assert.match(lines[0].content, /异常退出 \(code=1\)/);
  assert.equal(lines[1].type, 'done');
});

test('超长回复被截断到服务端上限以内', async () => {
  const { lines } = await runAdapter(
    { task_id: 't-5', kind: 'chat', context, messages },
    'long'
  );

  const reply = lines.find((l) => l.type === 'reply');
  assert.ok(reply, '应产生 reply');
  assert.ok(reply.content.length <= 10000, `reply 长度 ${reply.content.length} 超过上限`);
  assert.match(reply.content, /内容过长已截断）$/);
});

// ---- reply_mode=agent：agent 自己调 agent-runtime send ----

const AGENT_MODE_ENV = {
  NEWCHAT_REPLY_MODE: 'agent',
  NEWCHAT_RUNTIME_PATH: RUNTIME_GROUPS,
};

test('reply_mode=agent：注入发送契约，且不转发 stdout', async () => {
  const capture = join(WORKDIR, 'capture-agent.txt');
  const { lines } = await runAdapter(
    { task_id: 't-6', kind: 'chat', context, messages },
    'capture',
    { ...AGENT_MODE_ENV, CAPTURE_FILE: capture },
  );

  assert.deepEqual(lines.map((l) => l.type), ['done'], 'agent 自己发消息时 adapter 只输出 done');

  const prompt = JSON.parse(readFileSync(capture, 'utf8'));
  assert.equal(prompt.context.group.name, '测试群', 'context 仍需原样透传');
  assert.match(prompt.instructions, /--agent-id agent-1/);
  assert.match(prompt.instructions, /--group-id grp-test/);
  assert.match(prompt.instructions, /task:t-6:1/);
});

test('reply_mode=agent：agent 异常退出仍回错误消息', async () => {
  const { lines } = await runAdapter(
    { task_id: 't-7', kind: 'chat', context, messages },
    'fail',
    AGENT_MODE_ENV,
  );

  assert.equal(lines.length, 2);
  assert.equal(lines[0].type, 'reply');
  assert.match(lines[0].content, /异常退出 \(code=1\)/);
  assert.equal(lines[1].type, 'done');
});

test('reply_mode=agent：summarize 任务仍转发 stdout（压缩依赖 digest）', async () => {
  const summarizeContext = { instruction: 'compress' };
  const { lines } = await runAdapter(
    { task_id: 't-8', kind: 'summarize', context: summarizeContext, messages },
    'echo',
    AGENT_MODE_ENV,
  );

  const reply = lines.find((l) => l.type === 'reply');
  assert.ok(reply, 'summarize 必须回传 digest');
  assert.deepEqual(JSON.parse(reply.content), { context: summarizeContext, messages });
});

test('reply_mode=agent：群 id 解析失败时回退 stdout 转发', async () => {
  const { lines } = await runAdapter(
    { task_id: 't-9', kind: 'chat', context, messages },
    'echo',
    { NEWCHAT_REPLY_MODE: 'agent', NEWCHAT_RUNTIME_PATH: join(WORKDIR, 'no-such-runtime.mjs') },
  );

  assert.equal(lines.filter((l) => l.type === 'reply').length, 1, '解析失败必须回退转发，不能静默');
});