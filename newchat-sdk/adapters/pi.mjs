/**
 * Pi Adapter — minimal terminal coding harness
 * Headless: pi --print "prompt" (non-interactive mode)
 */
import { startAdapter, extractStructuredReplies } from './base.mjs';
function parse(stdout) {
  const r = extractStructuredReplies(stdout);
  if (r.length) return r;
  const s = stdout.trim();
  return s ? [{ content: s, content_type: 'text' }] : [];
}
// 模型不在此硬编码：由 ~/.pi/agent/settings.json 的 defaultProvider/defaultModel 决定
// （provision/pi.sh 用 llm-config 解析后渲染）
startAdapter('sh', ['-c', 'pi --print "$(cat)"'], parse);