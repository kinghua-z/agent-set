/**
 * OpenCode Adapter
 *
 * OpenCode 2.x 的 `run --format json` 输出 NDJSON 事件流，每行一个事件：
 *   {"type":"step_start","part":{"type":"step-start",...}}
 *   {"type":"text","part":{"type":"text","text":"最终回答"}}
 *   {"type":"step_finish","part":{"type":"step-finish","tokens":{...}}}
 * 只提取 text 事件里的 part.text，忽略元数据（token 统计、step 事件、工具日志）。
 * 兼容旧版 {"response":"..."} 单对象输出。
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

function opencodeParseOutput(stdout) {
  const textParts = [];

  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const evt = JSON.parse(trimmed);
      if (evt.type === 'text' && evt.part?.text) {
        textParts.push(evt.part.text);
      } else if (typeof evt.response === 'string') {
        textParts.push(evt.response);
      }
    } catch {
      // 非 JSON 行忽略
    }
  }

  const text = textParts.join('\n').trim();
  if (text) {
    const replies = extractStructuredReplies(text);
    return replies.length > 0 ? replies : [{ content: text, content_type: 'text' }];
  }

  // 兜底：无事件格式的纯文本输出
  const stripped = stdout.trim();
  return stripped ? [{ content: stripped, content_type: 'text' }] : [];
}

// OpenCode reads prompt from stdin via shell wrapper: $(cat)
// --auto: auto-approve permissions not explicitly denied
// 模型不在此硬编码：由 /root/.config/opencode/opencode.json 的 "model" 决定
// （config.json 用 {env:OPENCODE_MODEL} 插值，取自 agents/opencode/.env）
startAdapter('sh', ['-c', 'opencode run --format json --auto "$(cat)"'], opencodeParseOutput);