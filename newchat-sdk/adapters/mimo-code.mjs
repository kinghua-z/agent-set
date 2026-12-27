/**
 * MiMo Code Adapter
 *
 * MiMo Code is a terminal AI coding agent from Xiaomi (based on OpenCode).
 * Uses `mimo run` for one-shot non-interactive execution.
 * Output is plain text; we extract structured replies via the shared helper.
 */

import { startAdapter, extractStructuredReplies } from './base.mjs';

function mimoParseOutput(stdout) {
  const replies = extractStructuredReplies(stdout);
  if (replies.length > 0) return replies;

  const stripped = stdout.trim();
  if (stripped) {
    const fallback = extractStructuredReplies(stripped);
    if (fallback.length > 0) return fallback;
    return [{ content: stripped, content_type: 'text' }];
  }
  return [];
}

// MiMo Code reads prompt from stdin via shell wrapper: $(cat)
// --yolo：自动批准工作区外的文件访问等权限申请，避免 headless 卡在确认提示
startAdapter('sh', ['-c', 'mimo run --yolo "$(cat)"'], mimoParseOutput);