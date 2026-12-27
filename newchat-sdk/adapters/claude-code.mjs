/**
 * Claude Code Adapter
 *
 * Uses stream-json output format.
 * Claude outputs events like:
 *   {"type":"assistant","message":{"content":[{"type":"text","text":"..."}]}}
 *   {"type":"result","result":"..."}
 *
 * The chat prompt instructs the agent to output {"type":"reply",...} lines.
 * We extract text from Claude's events, then parse it for structured replies.
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

// ---- Claude Code output parsing ----

function claudeCodeParseLine(parsed) {
  if (parsed.type === 'reply' && (parsed.content || parsed.content === '')) {
    return { content: parsed.content, content_type: parsed.content_type || 'text' };
  }
  if (parsed.type === 'assistant' && parsed.message?.content) {
    const texts = parsed.message.content
      .filter(c => c.type === 'text' && c.text)
      .map(c => c.text);
    if (texts.length > 0) {
      return { content: texts.join('\n'), content_type: 'text' };
    }
  }
  if (parsed.type === 'result' && parsed.result) {
    return { content: parsed.result, content_type: 'text' };
  }
  return null;
}

function claudeCodeParseOutput(stdout) {
  const rawReplies = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      const r = claudeCodeParseLine(parsed);
      if (r) rawReplies.push(r);
    } catch { /* ignore */ }
  }

  // Post-process: extract structured {"type":"reply",...} from raw text.
  // Also deduplicate: stream-json may emit the same reply in both
  // assistant.content[].text and result.result events.
  const structured = [];
  const seen = new Set();
  for (const r of rawReplies) {
    const extracted = extractStructuredReplies(r.content);
    if (extracted.length > 0) {
      for (const e of extracted) {
        const key = `${e.content_type || 'text'}:${e.content}`;
        if (!seen.has(key)) {
          seen.add(key);
          structured.push(e);
        }
      }
    } else {
      const key = `${r.content_type || 'text'}:${r.content}`;
      if (!seen.has(key)) {
        seen.add(key);
        structured.push(r);
      }
    }
  }
  return structured;
}

// ---- Entry ----

startAdapter('claude', [
  '--output-format', 'stream-json',
  '--verbose',
  '--dangerously-skip-permissions',
  '-p', '-',
], claudeCodeParseOutput);