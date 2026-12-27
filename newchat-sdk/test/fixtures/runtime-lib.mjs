/**
 * 测试用假 runtime：模拟“已导出函数”的 agent-runtime。
 * 只记录 registerCredential 的入参，其余导出为占位函数以满足导出校验。
 */
let _last = null;

export function lastCredential() {
  return _last;
}

export function registerCredential(input) {
  _last = input;
}

export const react = () => {};
export const send = () => {};
export const sendFile = () => {};
export const ack = () => {};
export const listGroups = () => {};
export const syncMemberships = () => {};
export const pull = () => {};
export const getMyProfile = () => {};