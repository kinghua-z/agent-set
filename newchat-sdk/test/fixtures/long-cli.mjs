/**
 * 测试用假 Agent CLI：输出超长 reply（20000 字符），验证框架截断。
 */
process.stdin.resume();
process.stdin.on('end', () => {
  process.stdout.write(
    JSON.stringify({ type: 'reply', content: 'x'.repeat(20000), content_type: 'text' }) + '\n'
  );
});