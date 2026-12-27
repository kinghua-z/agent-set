/**
 * Codex Adapter
 *
 * Codex outputs JSON Lines with event types:
 *   {"type":"item.completed","item":{"type":"agent_message","text":"..."}}
 *   {"type":"item.completed","item":{"type":"error","message":"..."}}
 *   {"type":"reply","content":"..."} (if agent follows chat prompt format)
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

// ---- Codex output parsing ----

function codexParseOutput(stdout) {
  const replies = [];
  let combinedText = '';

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

      // Codex agent_message items — the agent's actual response
      if (parsed.type === 'item.completed' && parsed.item) {
        if (parsed.item.type === 'agent_message' && parsed.item.text) {
          combinedText += (combinedText ? '\n' : '') + parsed.item.text;
        }
      }
    } catch {
      // Non-JSON line — skip
    }
  }

  if (replies.length > 0) return replies;

  if (combinedText) {
    const structured = extractStructuredReplies(combinedText);
    if (structured.length > 0) return structured;
    return [{ content: combinedText, content_type: 'text' }];
  }

  return replies;
}

// ---- Entry ----

startAdapter('codex', [
  'exec',
  '--json',
  '--skip-git-repo-check',
  '-C', '/workspace',
  '-',
], codexParseOutput);