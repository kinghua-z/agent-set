/**
 * DSH (DeepSeek Harness) Adapter
 *
 * DSH headless mode reads prompt from stdin.
 * --json outputs JSON Lines events:
 *   {"type":"session",...}
 *   {"type":"final","text":"..."}
 *   {"type":"error","message":"..."}
 *   {"type":"reply","content":"..."} (directly in stream or inside final.text)
 */

import { startAdapter, extractStructuredReplies, stripCodeFences } from './base.mjs';

// ---- DSH output parsing ----

function dshParseOutput(stdout) {
  const lines = stdout.split('\n');
  let finalTexts = [];
  let errorMsg = '';
  const directReplies = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);

      if (parsed.type === 'error' && parsed.message) {
        errorMsg += (errorMsg ? '\n' : '') + parsed.message;
      }
      // headless 的 turn_end 会以 status 事件携带错误（无 type=error 行）
      if (parsed.type === 'status' && parsed.reason?.kind === 'error' && parsed.reason.error?.message) {
        errorMsg += (errorMsg ? '\n' : '') + parsed.reason.error.message;
      }
      if (parsed.type === 'final' && parsed.text) {
        finalTexts.push(parsed.text);
      }
      if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
        directReplies.push({
          content: parsed.content,
          content_type: parsed.content_type || 'text',
        });
      }
    } catch {
      // Non-JSON line — skip
    }
  }

  if (errorMsg && finalTexts.length === 0 && directReplies.length === 0) {
    return [{ content: `DSH error: ${errorMsg}`, content_type: 'text' }];
  }

  if (directReplies.length > 0) return directReplies;

  const combinedFinal = finalTexts.join('\n');
  if (combinedFinal) {
    const replyLines = extractStructuredReplies(stripCodeFences(combinedFinal));
    if (replyLines.length > 0) return replyLines;
    return [{ content: stripCodeFences(combinedFinal), content_type: 'text' }];
  }

  const stripped = stripCodeFences(stdout);
  if (stripped) {
    const fallbackReplies = extractStructuredReplies(stripped);
    if (fallbackReplies.length > 0) return fallbackReplies;
    return [{ content: stripped, content_type: 'text' }];
  }

  return [];
}

// ---- Entry ----

startAdapter('dsh', ['headless', '--json'], dshParseOutput);