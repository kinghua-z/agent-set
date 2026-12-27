/**
 * 测试用假 Agent CLI：把收到的 stdin 写入 $CAPTURE_FILE，不产生 stdout。
 * 模拟 reply_mode=agent 下“消息由 agent 自己发送”的行为。
 */
import { writeFileSync } from 'node:fs';

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  writeFileSync(process.env.CAPTURE_FILE, input);
});