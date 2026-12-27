import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');

export const PATHS = Object.freeze({
  OPT_NEWCHAT: '/opt/newchat',
  DATA_NEWCHAT: '/data/newchat',
  WORKSPACE: '/workspace',
  CREDENTIALS_DIR: '/data/newchat/credentials',
  GROUPS_DIR: '/data/newchat/groups',
  LOGS_DIR: '/data/newchat/logs',
  STATE_FILE: '/data/newchat/state.json',
  CONFIG_FILE: '/data/newchat/config.json',
});

/**
 * Load agent config from newchat.json (mounted at /opt/newchat/configs/<agent>.json)
 * or from /data/newchat/config.json as fallback.
 */
export function loadAgentConfig(agentId) {
  const paths = [
    join(PATHS.OPT_NEWCHAT, 'configs', `${agentId}.json`),
    join(PATHS.OPT_NEWCHAT, 'configs', 'newchat.json'),
    PATHS.CONFIG_FILE,
  ];

  for (const p of paths) {
    if (existsSync(p)) {
      const raw = readFileSync(p, 'utf-8');
      const cfg = JSON.parse(raw);
      return {
        name: cfg.name || agentId,
        platform: cfg.platform || agentId,
        adapter: cfg.adapter || agentId,
        runtime: {
          max_concurrent_groups: cfg.runtime?.max_concurrent_groups ?? 3,
          context_replay: cfg.runtime?.context_replay ?? 20,
          compress_threshold: cfg.runtime?.compress_threshold ?? 100000,
          new_messages_limit: cfg.runtime?.new_messages_limit ?? 50,
        },
        executor: {
          timeout_ms: cfg.executor?.timeout_ms ?? 480000,
        },
      };
    }
  }
  return null;
}

export function loadCredential(agentId) {
  const p = join(PATHS.CREDENTIALS_DIR, `${agentId}.json`);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf-8'));
}

export function saveCredential(agentId, data) {
  mkdirSync(PATHS.CREDENTIALS_DIR, { recursive: true });
  writeFileSync(join(PATHS.CREDENTIALS_DIR, `${agentId}.json`), JSON.stringify(data, null, 2), { mode: 0o600 });
}

export function loadState() {
  if (!existsSync(PATHS.STATE_FILE)) return { status: 'unprovisioned' };
  return JSON.parse(readFileSync(PATHS.STATE_FILE, 'utf-8'));
}

export function saveState(state) {
  mkdirSync(dirname(PATHS.STATE_FILE), { recursive: true });
  writeFileSync(PATHS.STATE_FILE, JSON.stringify(state, null, 2));
}

export function loadGroupState(gid) {
  const p = join(PATHS.GROUPS_DIR, gid, 'state.json');
  if (!existsSync(p)) return { cursor: 0 };
  return JSON.parse(readFileSync(p, 'utf-8'));
}

export function saveGroupState(gid, state) {
  const dir = join(PATHS.GROUPS_DIR, gid);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json'), JSON.stringify(state, null, 2));
}

export function getEnv(name, fallback = '') {
  return process.env[name] || fallback;
}

export function requireEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env: ${name}`);
  return v;
}