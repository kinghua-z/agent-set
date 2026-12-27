import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderTemplate } from '../bin/render-config.mjs';

const CLI = fileURLToPath(new URL('../bin/render-config.mjs', import.meta.url));

test('renderTemplate: 替换 ${VAR}', () => {
  assert.equal(
    renderTemplate('model: ${MODEL}\nkey: ${KEY}', { MODEL: 'm1', KEY: 'k1' }),
    'model: m1\nkey: k1'
  );
});

test('renderTemplate: 未定义变量报错', () => {
  assert.throws(() => renderTemplate('${MODEL}', {}), /缺少环境变量: MODEL/);
});

test('renderTemplate: 空值视为缺失', () => {
  assert.throws(() => renderTemplate('${MODEL}', { MODEL: '' }), /MODEL/);
});

test('CLI: 渲染到目标文件，权限 600', () => {
  const dir = mkdtempSync(join(tmpdir(), 'render-config-'));
  const template = join(dir, 'a.tpl');
  const target = join(dir, 'out', 'a.conf');
  writeFileSync(template, 'base: ${BASE_URL}\n', 'utf8');

  execFileSync(process.execPath, [CLI, template, target], {
    env: { ...process.env, BASE_URL: 'https://example.com/v1' },
  });

  assert.equal(readFileSync(target, 'utf8'), 'base: https://example.com/v1\n');
  assert.equal(statSync(target).mode & 0o777, 0o600);
});

test('CLI: 缺变量时退出码 2 且不写目标文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'render-config-'));
  const template = join(dir, 'b.tpl');
  const target = join(dir, 'b.conf');
  writeFileSync(template, 'model: ${MODEL}\n', 'utf8');

  const res = spawnSync(process.execPath, [CLI, template, target], {
    env: { ...process.env, MODEL: '' },
    encoding: 'utf8',
  });

  assert.equal(res.status, 2);
  assert.match(res.stderr, /MODEL/);
  assert.throws(() => statSync(target));
});