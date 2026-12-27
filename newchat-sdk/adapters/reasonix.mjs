/**
 * Reasonix Adapter — DeepSeek-native AI coding agent
 * Headless: reasonix run --yolo --output-format json "prompt"
 *
 * --output-format json 输出：{"type":"result","subtype":"success","result":"最终回答",...}
 * 用 result 字段，避免把工具调用行（-> bash {...}）当成回复。
 */
import { startAdapter, extractStructuredReplies } from './base.mjs';

function parse(stdout) {
  try {
    const data = JSON.parse(stdout.trim());
    if (typeof data.result === 'string' && data.result.trim()) {
      const text = data.result.trim();
      const replies = extractStructuredReplies(text);
      return replies.length > 0 ? replies : [{ content: text, content_type: 'text' }];
    }
  } catch { /* 非 JSON，走兜底 */ }

  const replies = extractStructuredReplies(stdout);
  if (replies.length > 0) return replies;

  // 兜底：去掉 ANSI 控制符、"▎ thinking" 标记行与结尾 token/耗时统计行
  const cleaned = stdout
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter(line => !/^\s*▎\s*thinking\s*$/.test(line) && !/^\s*·\s.*\btok\b/.test(line))
    .join('\n')
    .trim();
  return cleaned ? [{ content: cleaned, content_type: 'text' }] : [];
}

startAdapter('sh', ['-c', 'reasonix run --yolo --output-format json "$(cat)"'], parse);