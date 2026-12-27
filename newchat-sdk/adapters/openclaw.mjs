/**
 * OpenClaw Adapter
 *
 * OpenClaw agent exec --json outputs a single JSON object:
 *   {"ok":true,"final":"...","payloads":[...]}
 *
 * The agent may also follow the chat prompt format and output
 * {"type":"reply",...} lines inside the final text.
 */

import { startAdapter } from './base.mjs';

// ---- OpenClaw output parsing ----

function openclawParseOutput(stdout) {
  // Try parsing the whole output as a single JSON object (openclaw --json format)
  try {
    const parsed = JSON.parse(stdout.trim());
    let finalText = null;

    if (parsed.ok && parsed.final) {
      finalText = parsed.final;
    } else if (parsed.payloads) {
      const texts = parsed.payloads.filter(p => p.text).map(p => p.text);
      if (texts.length > 0) finalText = texts.join('\n');
    }

    if (finalText) {
      // Agent may output protocol JSON lines (from chat profile instructions).
      const lines = finalText.split('\n');
      const replyLines = [];
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const inner = JSON.parse(trimmed);
          if (inner.type === 'reply' && inner.content) {
            replyLines.push({ content: inner.content, content_type: inner.content_type || 'text' });
          }
        } catch { /* not JSON */ }
      }
      if (replyLines.length > 0) return replyLines;

      // Fallback: use raw text
      return [{ content: finalText, content_type: 'text' }];
    }
  } catch {
    // Not a single JSON object, fall through
  }

  // Fallback: line-based { type: "reply" } parsing
  const replies = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
        replies.push({ content: parsed.content, content_type: parsed.content_type || 'text' });
      }
    } catch { /* ignore */ }
  }
  return replies;
}

// ---- Entry ----

startAdapter('node', [
  '/app/openclaw.mjs',
  'agent', 'exec',
  '--json',
  '--cwd', '/workspace',
  '--message-file', '-',
], openclawParseOutput);