#!/usr/bin/env node

import { loadState, loadCredential } from '../lib/config.mjs';

const state = loadState();
const agentId = state.agent_id || process.env.NEWCHAT_AGENT_ID;
const cred = agentId ? loadCredential(agentId) : null;

const health = {
  status: state.status || 'unprovisioned',
  provisioned: (state.status === 'provisioned' || state.status === 'daemon_running'),
  registered: Boolean(cred?.api_key),
  agent_id: agentId || null,
  timestamp: new Date().toISOString(),
};

// unhealthy if: failed, or stuck in registering without credential
const isHealthy = health.status !== 'failed' &&
  (health.status === 'unprovisioned' || health.status === 'daemon_running' || health.provisioned);

console.log(JSON.stringify(health));
process.exit(isHealthy ? 0 : 1);