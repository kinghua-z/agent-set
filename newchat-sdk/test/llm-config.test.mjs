import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { resolveLlm } from '../bin/llm-config.mjs';

const CLI = fileURLToPath(new URL('../bin/llm-config.mjs', import.meta.url));

const baseEnv = {
  LLM_MODEL: 'default-model',
  LLM_BASE_URL: 'https://default.example/v1',
  LLM_API_KEY: 'default-key',
};

test('resolveLlm: 无覆盖时使用 default profile', () => {
  const r = resolveLlm({ agent: 'hermes', env: baseEnv });
  assert.deepEqual(
    { profile: r.profile, model: r.model, baseUrl: r.baseUrl, apiKey: r.apiKey },
    {
      profile: 'default',
      model: 'default-model',
      baseUrl: 'https://default.example/v1',
      apiKey: 'default-key',
    }
  );
});

test('resolveLlm: 字段级覆盖（只覆盖 model）', () => {
  const r = resolveLlm({ agent: 'hermes', env: { ...baseEnv, HERMES_MODEL: 'override-model' } });
  assert.equal(r.model, 'override-model');
  assert.equal(r.baseUrl, 'https://default.example/v1');
  assert.deepEqual(r.sources, {
    model: 'HERMES_MODEL',
    baseUrl: 'LLM_BASE_URL',
    apiKey: 'LLM_API_KEY',
  });
});

test('resolveLlm: agent 名带连字符时转换正确', () => {
  const env = { ...baseEnv, 'QWEN_CODE_MODEL': 'qwen-override' };
  const r = resolveLlm({ agent: 'qwen-code', env });
  assert.equal(r.model, 'qwen-override');
  assert.equal(r.sources.model, 'QWEN_CODE_MODEL');
});

test('resolveLlm: 命名 profile', () => {
  const env = {
    ...baseEnv,
    LLM_ANTHROPIC_MODEL: 'claude-x',
    LLM_ANTHROPIC_BASE_URL: 'https://anthropic.example',
    LLM_ANTHROPIC_API_KEY: 'anthropic-key',
  };
  const r = resolveLlm({ agent: 'claude-code', profile: 'anthropic', env });
  assert.equal(r.model, 'claude-x');
  assert.equal(r.sources.baseUrl, 'LLM_ANTHROPIC_BASE_URL');
});

test('resolveLlm: 缺失字段时报错并列出查找的变量', () => {
  assert.throws(
    () => resolveLlm({ agent: 'hermes', env: { LLM_MODEL: 'm' } }),
    /缺少 LLM 配置：baseUrl.*HERMES_BASE_URL \/ LLM_BASE_URL/
  );
});

test('CLI: --field 输出单值；--json 输出完整解析结果', () => {
  const env = { ...process.env, ...baseEnv };
  const one = spawnSync(process.execPath, [CLI, '--agent', 'hermes', '--field', 'model'], {
    env,
    encoding: 'utf8',
  });
  assert.equal(one.status, 0);
  assert.equal(one.stdout.trim(), 'default-model');

  const all = spawnSync(process.execPath, [CLI, '--agent', 'hermes', '--json'], {
    env,
    encoding: 'utf8',
  });
  assert.equal(all.status, 0);
  assert.equal(JSON.parse(all.stdout).profile, 'default');
});

test('CLI: 缺配置时退出码 2', () => {
  const res = spawnSync(process.execPath, [CLI, '--agent', 'ghost', '--field', 'model'], {
    env: { ...process.env, LLM_MODEL: '', LLM_BASE_URL: '', LLM_API_KEY: '' },
    encoding: 'utf8',
  });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /ghost|LLM_MODEL/);
});