#!/usr/bin/env node
/**
 * 模板渲染器：读取模板，替换 ${VAR}，写入目标文件。
 *
 * 用法：
 *   node render-config.mjs <template> <target> [--mode 600]
 *
 * - 变量取自 process.env；缺失或空值 → 报错退出 2（fail fast，不静默写坏配置）
 * - 目标内容未变化时跳过写入（保留 mtime）
 * - 默认权限 600（配置文件通常含 API Key）
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const VAR_RE = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

export function renderTemplate(text, env = process.env) {
  const missing = new Set();
  const out = text.replace(VAR_RE, (_match, name) => {
    const value = env[name];
    if (value === undefined || value === '') {
      missing.add(name);
      return '';
    }
    return value;
  });
  if (missing.size > 0) {
    throw new Error(`缺少环境变量: ${[...missing].join(', ')}`);
  }
  return out;
}

function parseArgs(argv) {
  const positional = [];
  let mode = 0o600;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--mode') {
      mode = Number.parseInt(argv[i + 1], 8);
      i += 1;
    } else {
      positional.push(argv[i]);
    }
  }
  return { positional, mode };
}

function main(argv) {
  const { positional, mode } = parseArgs(argv);
  const [template, target] = positional;
  if (!template || !target) {
    console.error('用法: render-config.mjs <template> <target> [--mode 600]');
    process.exit(2);
  }

  let rendered;
  try {
    rendered = renderTemplate(readFileSync(template, 'utf8'));
  } catch (err) {
    console.error(`[render-config] ${template}: ${err.message}`);
    process.exit(2);
  }

  if (existsSync(target) && readFileSync(target, 'utf8') === rendered) {
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, rendered, { mode });
  chmodSync(target, mode);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main(process.argv.slice(2));
}