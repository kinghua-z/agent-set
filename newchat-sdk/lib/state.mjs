import { loadState, saveState, loadGroupState, saveGroupState, PATHS } from './config.mjs';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * State machine transitions for agent provisioning.
 */
export const STATUS = Object.freeze({
  UNPROVISIONED: 'unprovisioned',
  REGISTERING: 'registering',
  PROVISIONED: 'provisioned',
  FAILED: 'failed',
  DAEMON_RUNNING: 'daemon_running',
});

export function getStatus() {
  const state = loadState();
  return state.status || STATUS.UNPROVISIONED;
}

export function setStatus(status, extra = {}) {
  const state = loadState();
  saveState({ ...state, status, ...extra, updated_at: new Date().toISOString() });
}

export function isProvisioned() {
  return getStatus() === STATUS.PROVISIONED || getStatus() === STATUS.DAEMON_RUNNING;
}

/**
 * Group cursor management: track last acked seq per group.
 */
export function getGroupCursor(gid) {
  const state = loadGroupState(gid);
  return state.cursor || 0;
}

export function setGroupCursor(gid, seq) {
  const state = loadGroupState(gid);
  saveGroupState(gid, { ...state, cursor: seq, updated_at: new Date().toISOString() });
}

/**
 * Ensure group directories exist.
 */
export function ensureGroupDirs(gid) {
  const dirs = [
    join(PATHS.GROUPS_DIR, gid, 'home'),
    join(PATHS.GROUPS_DIR, gid, 'tmp'),
    join(PATHS.GROUPS_DIR, gid, 'mcp'),
    join('/workspace/groups', gid, 'work'),
    join('/workspace/groups', gid, 'inbox'),
    join('/workspace/groups', gid, 'artifacts'),
  ];
  for (const d of dirs) {
    mkdirSync(d, { recursive: true });
  }
}

/**
 * Reset all state for re-provisioning.
 */
export function resetState(agentId) {
  const files = [
    PATHS.STATE_FILE,
    join(PATHS.CREDENTIALS_DIR, `${agentId}.json`),
  ];
  for (const f of files) {
    try { rmSync(f, { force: true }); } catch {}
  }
  // Also clear group state files (cursors)
  try { rmSync(PATHS.GROUPS_DIR, { recursive: true, force: true }); } catch {}
}