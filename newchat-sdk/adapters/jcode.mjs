/**
 * Jcode Adapter — lightweight Go coding agent harness
 * Headless: jcode run --json "prompt"
 *
 * --json 输出单个对象：{"text":"最终回答","usage":{...},...}
 * 用 text 字段，避免把思考碎片（I should… / Let me…）当成回复。
 */
import { startAdapter, extractStructuredReplies } from './base.mjs';

function parse(stdout) {
  try {
    const data = JSON.parse(stdout.trim());
    if (typeof data.text === 'string' && data.text.trim()) {
      const text = data.text.trim();
      const replies = extractStructuredReplies(text);
      return replies.length > 0 ? replies : [{ content: text, content_type: 'text' }];
    }
  } catch { /* 非 JSON，走兜底 */ }

  const replies = extractStructuredReplies(stdout);
  if (replies.length > 0) return replies;

  // 兜底：去掉思考行（💭 ...）与 token 统计尾行（[Tokens] ...）
  const cleaned = stdout
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter(line => !/^\s*💭/.test(line) && !/^\s*\[Tokens\]/.test(line))
    .join('\n')
    .trim();
  return cleaned ? [{ content: cleaned, content_type: 'text' }] : [];
}

startAdapter('sh', ['-c', 'jcode run --json "$(cat)"'], parse);