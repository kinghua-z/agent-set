/**
 * Hermes Agent Adapter
 *
 * Hermes is an open-source self-evolving AI agent from Nous Research.
 * Uses `hermes chat -q -Q --yolo` for non-interactive one-shot execution.
 * Output is plain text with model response.
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

// hermes 偶尔会在 stdout 打印安全扫描器提示，需要从回复里剔除
const NOISE_LINE = /tirith security scanner enabled but not available/i;

function hermesParseOutput(stdout) {
  const clean = stdout
    .split('\n')
    .filter((line) => !NOISE_LINE.test(line))
    .join('\n')
    .trim();

  const replies = extractStructuredReplies(clean);
  if (replies.length > 0) return replies;

  if (clean) {
    const fallback = extractStructuredReplies(clean);
    if (fallback.length > 0) return fallback;
    return [{ content: clean, content_type: 'text' }];
  }
  return [];
}

// Hermes reads prompt from stdin via shell wrapper: $(cat)
// -q: question/prompt, -Q: quiet mode (script-friendly), --yolo: skip approval
startAdapter('sh', ['-c', 'hermes chat -q "$(cat)" -Q --yolo'], hermesParseOutput);