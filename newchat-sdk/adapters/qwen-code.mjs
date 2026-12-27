/**
 * Qwen Code Adapter
 *
 * Qwen Code is Alibaba's open-source terminal AI coding agent.
 * Uses `qwen -p --output-format stream-json --dangerously-skip-permissions`
 * for headless execution with structured output.
 *
 * Stream-json output events:
 *   {"type":"user","message":{...}}
 *   {"type":"assistant","message":{"content":[{"type":"text","text":"..."}]}}
 *   {"type":"result","result":"..."}
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

function qwenParseOutput(stdout) {
  const replies = [];
  let combinedText = '';
  let resultText = '';

  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);

      // Direct {"type":"reply",...} lines (agent follows chat prompt)
      if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
        replies.push({
          content: parsed.content,
          content_type: parsed.content_type || 'text',
        });
      }

      // Assistant messages with content blocks
      if (parsed.type === 'assistant' && parsed.message?.content) {
        const texts = parsed.message.content
          .filter(c => c.type === 'text' && c.text)
          .map(c => c.text);
        if (texts.length > 0) {
          combinedText += (combinedText ? '\n' : '') + texts.join('\n');
        }
      }

      // Result event（最终答案，优先于 assistant 段落，避免重复）
      if (parsed.type === 'result' && parsed.result) {
        resultText = parsed.result;
      }
    } catch {
      // Non-JSON line — skip
    }
  }

  if (replies.length > 0) return replies;

  const finalText = (resultText || combinedText).trim();
  if (finalText) {
    const structured = extractStructuredReplies(finalText);
    if (structured.length > 0) return structured;
    return [{ content: finalText, content_type: 'text' }];
  }

  // Fallback: raw text
  const stripped = stdout.trim();
  if (stripped) return [{ content: stripped, content_type: 'text' }];
  return [];
}

// Qwen Code reads prompt from stdin via shell wrapper: $(cat)
// -p: print (headless), --output-format stream-json
// -y: yolo，自动批准所有工具。缺少它时 headless 下 run_shell_command 被关闭，
//     agent 无法执行 `agent-runtime send`（reply_mode=agent 会静默无回复）
startAdapter('sh', [
  '-c',
  'qwen -p "$(cat)" -y --output-format stream-json',
], qwenParseOutput);