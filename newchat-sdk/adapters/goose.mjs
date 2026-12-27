/**
 * Goose Adapter — Block/AAIF open-source agent (Rust binary)
 * Headless: goose run -q --output-format json -t "prompt"
 *
 * --output-format json 输出：
 *   {"messages":[{"role":"assistant","content":[{"type":"text","text":"..."}]}], ...}
 * 只取 assistant 的 text，避免把工具调用日志当成回复。
 */
import { startAdapter, extractStructuredReplies } from './base.mjs';

function parse(stdout) {
  try {
    const data = JSON.parse(stdout.trim());
    if (Array.isArray(data.messages)) {
      const text = data.messages
        .filter((m) => m.role === 'assistant')
        .flatMap((m) => (m.content || []).filter((c) => c.type === 'text' && c.text).map((c) => c.text))
        .join('\n')
        .trim();
      if (text) {
        const replies = extractStructuredReplies(text);
        return replies.length > 0 ? replies : [{ content: text, content_type: 'text' }];
      }
    }
  } catch { /* 非 JSON，走兜底 */ }

  const replies = extractStructuredReplies(stdout);
  if (replies.length > 0) return replies;
  const s = stdout.trim();
  return s ? [{ content: s, content_type: 'text' }] : [];
}

startAdapter('sh', ['-c', 'goose run -q --output-format json -t "$(cat)"'], parse);