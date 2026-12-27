/**
 * 测试用假 runtime：仅实现 `groups --agent-id`，供 reply_mode=agent 解析群 id。
 */
if (process.argv[2] === 'groups') {
  process.stdout.write(
    JSON.stringify({ groups: [{ group_id: 'grp-test', name: '测试群', state: 'active' }] }),
  );
}