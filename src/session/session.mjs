import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { newSessionId, shortId } from './id.mjs';

/**
 * 会话：同时维护两份记录——
 *  - messages：发给模型的 OpenAI 风格消息历史；
 *  - events  ：逐条追加到 session.jsonl 的持久化事件。
 *
 * 目录结构对齐 dsh：<DSH_HOME>/sessions/<short16>/<uuid>/session.jsonl
 */
export class Session {
  constructor({ sessionId, home } = {}) {
    this.id = sessionId || newSessionId();
    this.home =
      home || process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
    this.dir = path.join(this.home, 'sessions', shortId(this.id), this.id);
    this.file = path.join(this.dir, 'session.jsonl');
    /** @type {Array<object>} OpenAI 消息历史 */
    this.messages = [];
    /** @type {Array<object>} 落盘事件 */
    this.events = [];
  }

  get logPath() {
    return this.file;
  }

  async _persist(record) {
    this.events.push(record);
    await fs.mkdir(this.dir, { recursive: true });
    await fs.appendFile(this.file, JSON.stringify(record) + '\n', 'utf-8');
  }

  /** 记录一条用户消息，同时进入模型历史。 */
  async recordUser(text) {
    this.messages.push({ role: 'user', content: text });
    await this._persist({ type: 'user', ts: Date.now(), text });
  }

  /** 记录模型返回的 assistant 消息（可能带 tool_calls）。 */
  async recordAssistant(assistantMessage) {
    this.messages.push(assistantMessage);
    await this._persist({
      type: 'assistant',
      ts: Date.now(),
      message: assistantMessage,
    });
  }

  /** 记录一次工具执行结果，回灌给模型。 */
  async recordTool(toolCallId, name, content) {
    this.messages.push({
      role: 'tool',
      tool_call_id: toolCallId,
      name,
      content,
    });
    await this._persist({
      type: 'tool',
      ts: Date.now(),
      toolCallId,
      name,
      content,
    });
  }

  /** 当前模型可见历史。 */
  history() {
    return this.messages;
  }
}
