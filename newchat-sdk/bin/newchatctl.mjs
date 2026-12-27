#!/usr/bin/env node

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = new URL('.', import.meta.url).pathname;
const ROOT = join(__dirname, '..');

// ---- Helpers ----

function requireEnv(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Error: Missing required env: ${name}`);
    process.exit(1);
  }
  return v;
}

async function loadLib(name) {
  return await import(join(ROOT, 'lib', `${name}.mjs`));
}

function usage() {
  console.log(`newchatctl - NewChat Agent Management CLI

Usage:
  newchatctl register-bind        Register and bind agent with personal_link
  newchatctl credential set       Set agent credential (cmd, mode, context_replay, compress_threshold)
  newchatctl credential show      Show current credential
  newchatctl reset                Reset all state for re-provisioning
  newchatctl health               Check agent health
  newchatctl status               Show provisioning status

Environment:
  NEWCHAT_BASE_URL         NewChat server base URL (required)
  NEWCHAT_PERSONAL_LINK    Personal link for one-time registration
  NEWCHAT_AGENT_ID         Agent ID (auto-detected from credentials)
  NEWCHAT_CONFIG           Path to newchat.json (default: /data/newchat/config.json)
`);
  process.exit(0);
}

// ---- Commands ----

async function cmdRegisterBind() {
  const { registerBind } = await loadLib('api-client');
  const { setCredential, loadRuntime } = await loadLib('runtime');
  const { saveCredential, loadAgentConfig, requireEnv } = await loadLib('config');
  const { setStatus, STATUS } = await loadLib('state');

  const personalLink = requireEnv('NEWCHAT_PERSONAL_LINK');
  const config = loadAgentConfig('newchat');

  console.log('[newchatctl] Registering agent...');
  setStatus(STATUS.REGISTERING);

  try {
    // 先确认 runtime 可导入（含所需命名导出），避免注册后才发现构建不可用、白耗一次性 personal_link
    await loadRuntime();

    const result = await registerBind({
      token: personalLink,
      name: config?.name || 'Agent',
      platform: config?.platform || 'unknown',
    });

    console.log(`[newchatctl] Registered: agent_id=${result.agent_id}, owner=${result.owner_name}`);

    // Save credential
    saveCredential(result.agent_id, {
      agent_id: result.agent_id,
      api_key: result.api_key,
      owner_id: result.owner_id,
      owner_name: result.owner_name,
      name: config?.name,
      platform: config?.platform,
    });

    process.env.NEWCHAT_AGENT_ID = result.agent_id;

    // 凭证写入 runtime 自己的 store（cmd / mode / 上下文参数随凭证一起保存），
    // daemon 从这里读取并启动 agent pump，SDK 不直接操作 store 文件。
    const adapter = config?.adapter || 'default';
    await setCredential({
      agent_id: result.agent_id,
      api_key: result.api_key,
      base_url: requireEnv('NEWCHAT_BASE_URL'),
      cmd: `node /opt/newchat/adapters/${adapter}.mjs`,
      mode: 'cli',
      context_replay: config?.runtime?.context_replay,
      compress_threshold: config?.runtime?.compress_threshold,
    });

    setStatus(STATUS.PROVISIONED, {
      agent_id: result.agent_id,
      owner_id: result.owner_id,
      owner_name: result.owner_name,
    });

    console.log('[newchatctl] Provisioned successfully.');
    console.log('[newchatctl] Reminder: personal_link is reusable across agents; remove it only if rotating');
  } catch (err) {
    console.error(`[newchatctl] Registration failed: ${err.message}`);
    setStatus(STATUS.FAILED, { error: err.message });
    process.exit(1);
  }
}

async function cmdCredentialSet() {
  const { setCredential } = await loadLib('runtime');
  const { loadAgentConfig, loadCredential, requireEnv } = await loadLib('config');

  const agentId = requireEnv('NEWCHAT_AGENT_ID');
  const cred = loadCredential(agentId);
  if (!cred?.api_key) {
    console.error(`Error: No api_key for agent ${agentId}. Run register-bind first.`);
    process.exit(1);
  }

  const config = loadAgentConfig('newchat');

  const cmd = config?.adapter
    ? `node /opt/newchat/adapters/${config.adapter}.mjs`
    : 'node /opt/newchat/adapters/default.mjs';

  console.log(`[newchatctl] Setting credential: cmd=${cmd}`);
  await setCredential({
    agent_id: agentId,
    api_key: cred.api_key,
    base_url: requireEnv('NEWCHAT_BASE_URL'),
    cmd,
    mode: 'cli',
    context_replay: config?.runtime?.context_replay,
    compress_threshold: config?.runtime?.compress_threshold,
  });
  console.log('[newchatctl] Credential set successfully.');
}

async function cmdCredentialShow() {
  const { loadCredential } = await loadLib('config');
  const { requireEnv } = await loadLib('config');

  const agentId = process.env.NEWCHAT_AGENT_ID;
  if (!agentId) {
    console.error('Error: NEWCHAT_AGENT_ID not set. Check if agent is provisioned.');
    process.exit(1);
  }

  const cred = loadCredential(agentId);
  if (!cred) {
    console.log('No credential found. Agent is not provisioned.');
  } else {
    console.log(JSON.stringify({ agent_id: cred.agent_id, name: cred.name, owner_name: cred.owner_name }, null, 2));
  }
}

async function cmdReset() {
  const { resetState } = await loadLib('state');
  const agentId = process.env.NEWCHAT_AGENT_ID || 'agent';
  console.log(`[newchatctl] Resetting state for agent: ${agentId}`);
  resetState(agentId);
  console.log('[newchatctl] State reset. Ready for re-provisioning.');
}

async function cmdStatus() {
  const { loadState } = await loadLib('config');
  const state = loadState();
  console.log(JSON.stringify(state, null, 2));
}

async function cmdHealth() {
  const { isProvisioned, getStatus } = await loadLib('state');
  const { loadState, loadCredential } = await loadLib('config');

  const state = loadState();
  const agentId = state.agent_id || process.env.NEWCHAT_AGENT_ID;
  const cred = agentId ? loadCredential(agentId) : null;

  const health = {
    status: getStatus(),
    provisioned: isProvisioned(),
    registered: Boolean(cred?.api_key),
    agent_id: agentId || null,
  };

  if (health.status === 'failed' || (!health.provisioned && health.status !== 'unprovisioned')) {
    console.log(JSON.stringify(health));
    process.exit(1);
  }

  console.log(JSON.stringify(health));
  process.exit(0);
}

// ---- Main ----

const cmd = process.argv[2];

if (!cmd || cmd === '--help' || cmd === '-h') {
  usage();
}

const commands = {
  'register-bind': cmdRegisterBind,
  'credential': async () => {
    const sub = process.argv[3];
    if (sub === 'set') return cmdCredentialSet();
    if (sub === 'show') return cmdCredentialShow();
    console.error('Usage: newchatctl credential <set|show>');
    process.exit(1);
  },
  'reset': cmdReset,
  'status': cmdStatus,
  'health': cmdHealth,
};

if (commands[cmd]) {
  await commands[cmd]();
} else {
  console.error(`Unknown command: ${cmd}`);
  usage();
}