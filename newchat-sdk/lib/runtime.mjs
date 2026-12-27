import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * agent-runtime 调用入口。
 *
 * SDK 不再自行拼装 NewChat 的 HTTP 契约：注册完成后的所有操作
 * （发送消息 / 表情反应 / 已读 / 群列表 / 凭证）都委托给 agent-runtime。
 * adapter 仍然只走 stdin/stdout，不经过本模块。
 *
 * runtime 由 entrypoint Phase 0 下载到 /data/newchat/runtime/agent-runtime.mjs。
 */

const DEFAULT_RUNTIME_PATH = '/data/newchat/runtime/agent-runtime.mjs';

/** SDK 依赖的 runtime 导出，缺失即判定为不可导入的构建（如打包只留 main）。 */
const REQUIRED_EXPORTS = [
  'registerCredential',
  'react',
  'send',
  'sendFile',
  'ack',
  'listGroups',
  'syncMemberships',
  'pull',
  'getMyProfile',
];

/** 收集 ESM 导出名：`export { a, b as c }` / `export function f` / `export const x`。 */
function exportedNames(source) {
  const names = new Set();
  for (const m of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop().trim();
      if (name) names.add(name);
    }
  }
  for (const m of source.matchAll(/export\s+(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z0-9_$]+)/g)) {
    names.add(m[1]);
  }
  return names;
}

/**
 * 载入并校验 agent-runtime。模块本身由 Node 缓存，这里只做存在性与导出校验。
 * @returns {Promise<Record<string, Function>>}
 */
export async function loadRuntime() {
  const runtimePath = process.env.NEWCHAT_RUNTIME_PATH || DEFAULT_RUNTIME_PATH;
  if (!existsSync(runtimePath)) {
    throw new Error(
      `agent-runtime not found at ${runtimePath} (run entrypoint Phase 0, or set NEWCHAT_RUNTIME_PATH)`,
    );
  }

  // CLI-only 构建（只导出 main）在模块顶层直接跑 main，import 会直接杀掉当前进程。
  // 先做导出名探测，把“构建缺少命名导出”变成可读错误。
  const exported = exportedNames(readFileSync(runtimePath, 'utf8'));
  const missing = REQUIRED_EXPORTS.filter((name) => !exported.has(name));
  if (missing.length > 0) {
    throw new Error(
      `agent-runtime at ${runtimePath} has no named exports (missing: ${missing.join(', ')}); ` +
        'the build only exposes main',
    );
  }

  let mod;
  try {
    mod = await import(pathToFileURL(runtimePath).href);
  } catch (err) {
    throw new Error(`failed to load agent-runtime from ${runtimePath}: ${err.message}`);
  }

  return mod;
}

/**
 * 写入/更新 agent 全局凭证。
 * 落库（jsonl / sqlite）和 JWT 生命周期都由 runtime 负责。
 */
export async function setCredential(input) {
  const runtime = await loadRuntime();
  await runtime.registerCredential(input);
}