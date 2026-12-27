#!/usr/bin/env node
/**
 * LLM 配置解析：模型/Base URL/API Key 的唯一取值入口。
 *
 * 优先级（字段级）：
 *   <AGENT>_MODEL / _BASE_URL / _API_KEY   ← agents/<agent>/.env 的可选覆盖
 *     ↓ 缺省
 *   LLM_*（default profile）/ LLM_<PROFILE>_*  ← 根 .env
 *     ↓ 缺省
 *   报错退出 2（fail fast）
 *
 * profile 来源：newchat.json 的 llm.profile → <AGENT>_PROFILE → "default"
 *
 * 用法：
 *   node llm-config.mjs --agent hermes --field model
 *   node llm-config.mjs --agent hermes --json
 */
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FIELD_SUFFIX = { model: 'MODEL', baseUrl: 'BASE_URL', apiKey: 'API_KEY' };
const toSnake = (s) => s.replace(/-/g, '_').toUpperCase();

export function resolveLlm({ agent, profile, env = process.env }) {
  const agentPrefix = agent ? toSnake(agent) : '';
  const resolvedProfile = profile || (agentPrefix && env[`${agentPrefix}_PROFILE`]) || 'default';
  const profilePrefix = resolvedProfile === 'default' ? 'LLM' : `LLM_${toSnake(resolvedProfile)}`;

  const result = { profile: resolvedProfile, sources: {} };
  for (const [field, suffix] of Object.entries(FIELD_SUFFIX)) {
    const agentKey = agentPrefix ? `${agentPrefix}_${suffix}` : '';
    const profileKey = `${profilePrefix}_${suffix}`;
    if (agentKey && env[agentKey]) {
      result[field] = env[agentKey];
      result.sources[field] = agentKey;
    } else if (env[profileKey]) {
      result[field] = env[profileKey];
      result.sources[field] = profileKey;
    } else {
      const candidates = [agentKey, profileKey].filter(Boolean).join(' / ');
      throw new Error(`缺少 LLM 配置：${field}（查找 ${candidates}）`);
    }
  }
  return result;
}

/** 从 newchat.json（容器内 /data/newchat/config.json）读取 llm.profile */
export function readProfileFromConfig(configPath = '/data/newchat/config.json') {
  if (!existsSync(configPath)) return undefined;
  try {
    return JSON.parse(readFileSync(configPath, 'utf8'))?.llm?.profile;
  } catch {
    return undefined;
  }
}

function parseArgs(argv) {
  const opts = { agent: '', field: '', json: false, profile: '', config: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') opts.json = true;
    else if (arg === '--agent') opts.agent = argv[++i];
    else if (arg === '--field') opts.field = argv[++i];
    else if (arg === '--profile') opts.profile = argv[++i];
    else if (arg === '--config') opts.config = argv[++i];
  }
  return opts;
}

function main(argv) {
  const opts = parseArgs(argv);
  try {
    const profile = opts.profile || readProfileFromConfig(opts.config || undefined);
    const resolved = resolveLlm({ agent: opts.agent, profile });
    if (opts.json || !opts.field) {
      process.stdout.write(JSON.stringify(resolved) + '\n');
    } else if (opts.field in FIELD_SUFFIX) {
      process.stdout.write(resolved[opts.field] + '\n');
    } else {
      throw new Error(`未知字段: ${opts.field}（可选 model / baseUrl / apiKey）`);
    }
  } catch (err) {
    console.error(`[llm-config] ${err.message}`);
    process.exit(2);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main(process.argv.slice(2));
}