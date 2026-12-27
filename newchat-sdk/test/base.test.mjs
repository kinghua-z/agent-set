/**
 * base.mjs 纯函数单元测试（node:test，零第三方依赖）
 * 运行：node --test newchat-sdk/test/*.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  extractStructuredReplies,
  stripCodeFences,
  defaultParseLine,
} from '../adapters/base.mjs';

// ---- extractStructuredReplies ----

test('extractStructuredReplies: 提取 protocol JSON 行', () => {
  const text = [
    '一些调试输出',
    '{"type":"reply","content":"第一条","content_type":"text"}',
    '{"type":"done"}',
    '{"type":"reply","content":"第二条","content_type":"markdown"}',
  ].join('\n');
  assert.deepEqual(extractStructuredReplies(text), [
    { content: '第一条', content_type: 'text' },
    { content: '第二条', content_type: 'markdown' },
  ]);
});

test('extractStructuredReplies: 无 protocol 行时返回空数组', () => {
  assert.deepEqual(extractStructuredReplies('普通文本\n{"foo":1}'), []);
});

// ---- stripCodeFences ----

test('stripCodeFences: 剥离 ```json 代码块', () => {
  assert.equal(stripCodeFences('```json\n{"a":1}\n```'), '{"a":1}');
});

test('stripCodeFences: 普通文本原样返回', () => {
  assert.equal(stripCodeFences('hello'), 'hello');
});

// ---- defaultParseLine ----

test('defaultParseLine: 解析 reply 行', () => {
  assert.deepEqual(defaultParseLine({ type: 'reply', content: 'x' }), {
    content: 'x',
    content_type: 'text',
  });
  assert.deepEqual(defaultParseLine({ type: 'reply', content: '', content_type: 'markdown' }), {
    content: '',
    content_type: 'markdown',
  });
});

test('defaultParseLine: 非 reply 行返回 null', () => {
  assert.equal(defaultParseLine({ type: 'done' }), null);
  assert.equal(defaultParseLine({ foo: 'bar' }), null);
});