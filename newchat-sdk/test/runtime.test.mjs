import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { loadRuntime, setCredential } from '../lib/runtime.mjs';

const libRuntime = fileURLToPath(new URL('./fixtures/runtime-lib.mjs', import.meta.url));
const cliRuntime = fileURLToPath(new URL('./fixtures/runtime-cli-only.mjs', import.meta.url));
const missingRuntime = fileURLToPath(new URL('./fixtures/no-such-runtime.mjs', import.meta.url));

test('loadRuntime: 文件不存在时报错并给出路径提示', async () => {
  process.env.NEWCHAT_RUNTIME_PATH = missingRuntime;
  await assert.rejects(loadRuntime(), /agent-runtime not found at .*no-such-runtime\.mjs/);
});

test('loadRuntime: 缺少命名导出的构建给出明确诊断', async () => {
  process.env.NEWCHAT_RUNTIME_PATH = cliRuntime;
  await assert.rejects(loadRuntime(), /has no named exports \(missing: registerCredential/);
});

test('setCredential: 委托给 runtime 的 registerCredential', async () => {
  process.env.NEWCHAT_RUNTIME_PATH = libRuntime;
  const input = {
    agent_id: 'agt_test',
    api_key: 'ch_test',
    base_url: 'http://host:8081',
    cmd: 'node /opt/newchat/adapters/hermes.mjs',
    mode: 'cli',
    context_replay: 20,
    compress_threshold: 100000,
  };

  await setCredential(input);

  const mod = await import(libRuntime);
  assert.deepEqual(mod.lastCredential(), input);
});