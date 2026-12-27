/**
 * Crush Adapter — Charm's terminal coding assistant
 * Headless: crush run -y "prompt" (non-interactive, auto-approve)
 */
import { startAdapter, extractStructuredReplies } from './base.mjs';
function parse(stdout) {
  const r = extractStructuredReplies(stdout);
  if (r.length) return r;
  const s = stdout.trim();
  return s ? [{ content: s, content_type: 'text' }] : [];
}
startAdapter('sh', ['-c', 'crush run -y "$(cat)"'], parse);