/**
 * Agent 聚合句柄：对外暴露一轮对话入口，内部委托给 agent-loop。
 */
export class Agent {
  constructor({ loop }) {
    this.loop = loop;
  }

  /**
   * 发起一轮对话。
   * @param {string} text
   * @param {AbortSignal} [signal]
   * @returns {Promise<string>}
   */
  chat(text, signal) {
    return this.loop.run(text, signal);
  }
}
