import crypto from 'node:crypto';

/** 生成会话 UUID。 */
export function newSessionId() {
  return crypto.randomUUID();
}

/** 从 UUID 取前 16 位十六进制，作为会话目录的一级短名。 */
export function shortId(uuid) {
  return uuid.replace(/-/g, '').slice(0, 16);
}
