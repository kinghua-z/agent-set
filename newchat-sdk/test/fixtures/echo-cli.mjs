/**
 * 测试用假 Agent CLI：把收到的 stdin 原样作为 reply 输出。
 * 用于验证 adapter 是"透明管道"（不改写 context/messages）。
 */
let input = '';

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  process.stdout.write(
    JSON.stringify({ type: 'reply', content: input, content_type: 'text' }) + '\n'
  );
});