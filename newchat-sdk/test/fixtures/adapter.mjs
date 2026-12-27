/**
 * 测试用 adapter：复用 base.mjs 的完整链路，CLI 由 FAKE_CLI_MODE 选择。
 * FAKE_CLI_MODE=echo（默认）| fail | long | capture
 */
import { fileURLToPath } from 'node:url';
import { startAdapter } from '../../adapters/base.mjs';

const mode = process.env.FAKE_CLI_MODE || 'echo';
const cli = {
  fail: './fail-cli.mjs',
  long: './long-cli.mjs',
  capture: './capture-cli.mjs',
}[mode] || './echo-cli.mjs';

startAdapter(process.execPath, [fileURLToPath(new URL(cli, import.meta.url))]);