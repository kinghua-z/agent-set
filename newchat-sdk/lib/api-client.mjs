import { requireEnv } from './config.mjs';

/**
 * 注册阶段的 HTTP 客户端。
 *
 * 只有“personal_link → agent_id + api_key”这一步必须走 HTTP：agent-runtime
 * 没有对应命令，且此时还没有可用的凭证。注册完成后的所有操作一律通过
 * lib/runtime.mjs 委托给 agent-runtime，不在 SDK 里复制 HTTP 契约。
 */

function baseUrl() {
  return requireEnv('NEWCHAT_BASE_URL').replace(/\/+$/, '');
}

/**
 * 用 personal_link 注册 Agent。
 * @returns {Promise<{agent_id: string, api_key: string, owner_id: string, owner_name: string}>}
 */
export async function registerBind({ token, name, platform }) {
  const res = await fetch(`${baseUrl()}/v1/agent/register-bind`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, name, platform }),
  });

  if (!res.ok) {
    throw new Error(`register-bind failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}