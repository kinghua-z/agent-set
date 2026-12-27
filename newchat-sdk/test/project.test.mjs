/**
 * 项目配置一致性测试：防止 docker-compose / Makefile / agents / adapters / 文档 漂移。
 * 这是"文档写 4 个 Agent、实际 12 个"这类问题的自动防线。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/** 从 docker-compose.yml 顶层 services: 块提取服务名 */
function composeServices() {
  const lines = read('docker-compose.yml').split('\n');
  const services = [];
  let inServices = false;
  for (const line of lines) {
    if (/^\s*(#|$)/.test(line)) continue;
    if (/^services:\s*$/.test(line)) { inServices = true; continue; }
    if (inServices && /^\S/.test(line)) break;
    if (inServices) {
      const m = line.match(/^  ([A-Za-z0-9_-]+):\s*$/);
      if (m) services.push(m[1]);
    }
  }
  return services;
}

function makefileAgents() {
  const m = read('Makefile').match(/^AGENTS\s*:=\s*(.+)$/m);
  assert.ok(m, 'Makefile 缺少 AGENTS 定义');
  return m[1].trim().split(/\s+/);
}

const services = composeServices();

test('docker-compose 至少包含一个服务', () => {
  assert.ok(services.length > 0, '未解析到任何 service');
});

test('Makefile AGENTS 与 docker-compose 服务列表完全一致', () => {
  assert.deepEqual([...makefileAgents()].sort(), [...services].sort());
});

test('根 .env.example 的 ENABLED_AGENTS 是合法子集，且注释列出全部可选 Agent', () => {
  const raw = read('.env.example');
  const m = raw.match(/^ENABLED_AGENTS=(.*)$/m);
  assert.ok(m, '.env.example 缺少 ENABLED_AGENTS');
  const enabled = m[1].split(/[\s,]+/).filter(Boolean);
  assert.ok(enabled.length > 0, '.env.example 的 ENABLED_AGENTS 不应为空（留空表示全部）');
  for (const a of enabled) {
    assert.ok(services.includes(a), `.env.example 的 ENABLED_AGENTS 含未知 agent: ${a}`);
  }
  const note = raw.split('\n').find((line) => line.includes('可选值')) || '';
  for (const a of services) {
    assert.ok(note.includes(a), `.env.example 注释未列出可选 Agent: ${a}`);
  }
});

test('Makefile up/build 按 ENABLED_AGENTS 选择性启动，且校验 agent 名', () => {
  const makefile = read('Makefile');
  assert.match(makefile, /^up:[^\n]*\n\tdocker compose up -d \$\(ENABLED_AGENTS\)$/m);
  assert.match(makefile, /^build:[^\n]*\n\tdocker compose build \$\(ENABLED_AGENTS\)$/m);
  assert.match(makefile, /^check-agents:/m);
});

for (const agent of services) {
  test(`${agent}: agents/${agent}/newchat.json 存在且 adapter 有对应实现`, () => {
    const configPath = `agents/${agent}/newchat.json`;
    assert.ok(existsSync(join(ROOT, configPath)), `缺少 ${configPath}`);

    const config = JSON.parse(read(configPath));
    assert.ok(config.name, `${configPath} 缺少 name`);
    assert.ok(config.adapter, `${configPath} 缺少 adapter`);

    const adapterPath = `newchat-sdk/adapters/${config.adapter}.mjs`;
    assert.ok(existsSync(join(ROOT, adapterPath)), `${agent} 的 ${adapterPath} 不存在`);
  });

  test(`${agent}: agents/${agent}/.env.example 存在`, () => {
    assert.ok(existsSync(join(ROOT, 'agents', agent, '.env.example')));
  });

  test(`${agent}: agents/${agent}/AGENTS.md 与 README.md 存在`, () => {
    assert.ok(existsSync(join(ROOT, 'agents', agent, 'AGENTS.md')), `缺少 agents/${agent}/AGENTS.md`);
    assert.ok(existsSync(join(ROOT, 'agents', agent, 'README.md')), `缺少 agents/${agent}/README.md`);
  });

  test(`${agent}: README 已收录该 Agent`, () => {
    assert.ok(read('README.md').includes(`agents/${agent}/`), `README 未提及 agents/${agent}/`);
  });

  test(`${agent}: compose 的 NEWCHAT_PERSONAL_LINK 支持默认值 + 差异化覆盖`, () => {
    const key = `${agent.replace(/-/g, '_').toUpperCase()}_PERSONAL_LINK`;
    const pattern = `NEWCHAT_PERSONAL_LINK: \${${key}:-\${NEWCHAT_PERSONAL_LINK:-}}`;
    assert.ok(
      read('docker-compose.yml').includes(pattern),
      `docker-compose.yml 的 ${agent} 未使用 ${pattern}`
    );
  });
}

test('根 .env.example 提供默认 PERSONAL_LINK（NEWCHAT_PERSONAL_LINK）', () => {
  assert.match(read('.env.example'), /^NEWCHAT_PERSONAL_LINK=.+/m, '根 .env.example 缺少 NEWCHAT_PERSONAL_LINK');
});

test('根 .env.example 提供 LLM 默认配置（default profile）', () => {
  const envExample = read('.env.example');
  for (const key of ['LLM_API_KEY', 'LLM_BASE_URL', 'LLM_MODEL']) {
    assert.ok(envExample.includes(`${key}=`), `根 .env.example 缺少 ${key}`);
  }
});

test('已迁移 Agent 提供 provision 脚本与配置模板', () => {
  const migrated = {
    hermes: ['config/config.yaml.tpl', 'config/env.tpl'],
    crush: ['config/crushrc.tpl'],
    pi: ['config/models.json.tpl', 'config/settings.json.tpl'],
    reasonix: ['config/config.toml.tpl', 'config/env.tpl'],
    codex: ['config/config.toml.tpl'],
    'claude-code': ['config/settings.json'],
    'mimo-code': ['config/mimocode.jsonc.tpl'],
  };
  for (const [agent, templates] of Object.entries(migrated)) {
    assert.ok(
      existsSync(join(ROOT, 'newchat-sdk/provision', `${agent}.sh`)),
      `缺少 newchat-sdk/provision/${agent}.sh`
    );
    for (const tpl of templates) {
      assert.ok(existsSync(join(ROOT, 'agents', agent, tpl)), `缺少 agents/${agent}/${tpl}`);
    }
  }
});

test('docker-compose.yml 不含模型/代理字面量', () => {
  const lines = read('docker-compose.yml')
    .split('\n')
    .filter((line) => !/^\s*(image|dockerfile):/.test(line));
  const banned = [
    /deepseek-[a-z0-9.]+/i,
    /oneapi\./i,
    /api\.openai\.com/i,
    /\bgpt-\d/i,
    /claude-(opus|sonnet|haiku)/i,
  ];
  for (const pattern of banned) {
    assert.ok(!pattern.test(lines.join('\n')), `docker-compose.yml 含字面量: ${pattern}`);
  }
});

test('已迁移 Agent 的 compose 不再内联配置命令', () => {
  const compose = read('docker-compose.yml');
  const inlinePatterns = [
    /printf 'provider add/,
    /printf 'model:/,
  ];
  for (const pattern of inlinePatterns) {
    assert.ok(!pattern.test(compose), `docker-compose.yml 仍包含内联配置命令: ${pattern}`);
  }
});

test('SDK 只在注册阶段直连服务端 HTTP', () => {
  const libDir = join(ROOT, 'newchat-sdk/lib');
  const others = readdirSync(libDir).filter((f) => f.endsWith('.mjs') && f !== 'api-client.mjs');

  for (const f of others) {
    const src = readFileSync(join(libDir, f), 'utf8');
    assert.ok(
      !/\bfetch\s*\(/.test(src),
      `newchat-sdk/lib/${f} 不应直接调用服务端接口，应通过 lib/runtime.mjs 委托 agent-runtime`
    );
  }

  const api = readFileSync(join(libDir, 'api-client.mjs'), 'utf8');
  const endpoints = [...api.matchAll(/baseUrl\(\)\}(\/[^`'"\s]+)/g)].map((m) => m[1]);
  assert.deepEqual(endpoints, ['/v1/agent/register-bind'], 'api-client 只允许保留注册接口');
});