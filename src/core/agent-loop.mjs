import { truncate } from '../utils/format.mjs';

/**
 * 核心 agent 循环（对应 dsh 的 agent-loop）：
 * 组装「系统提示词 + 会话历史 + 工具 schema」→ 请求模型 →
 * 若模型要求调用工具，顺序执行并把结果回灌 → 再次请求，直到给出最终回答。
 *
 * 自身不直接打印界面，轨迹通过 hooks 回调交给 CLI 渲染。
 */
export class AgentLoop {
  constructor({ llm, registry, session, config, systemPrompt, hooks = {} }) {
    this.llm = llm;
    this.registry = registry;
    this.session = session;
    this.config = config;
    this.systemPrompt = systemPrompt;
    this.hooks = hooks;
  }

  /**
   * 处理一轮用户输入。
   * @param {string} userText
   * @param {AbortSignal} [signal]
   * @returns {Promise<string>} 最终回答文本
   */
  async run(userText, signal) {
    await this.session.recordUser(userText);
    const maxRounds = this.config.maxToolRounds;

    for (let round = 0; round <= maxRounds; round++) {
      const messages = [
        { role: 'system', content: this.systemPrompt },
        ...this.session.history(),
      ];

      const { message, finishReason } = await this.llm.chat({
        messages,
        tools: this.registry.schemas(),
        signal,
      });
      await this.session.recordAssistant(message);

      const toolCalls = message.tool_calls || [];
      const wantsTools =
        finishReason === 'tool_calls' && toolCalls.length > 0;

      if (!wantsTools) {
        const text = message.content || '';
        this.hooks.onFinal?.(text);
        return text;
      }

      // 已达工具轮次上限：不再继续派发工具，直接收尾。
      if (round === maxRounds) {
        const text =
          message.content || '已达到工具调用轮次上限，停止继续调用工具。';
        this.hooks.onFinal?.(text);
        return text;
      }

      for (const call of toolCalls) {
        const name = call.function?.name;
        let args = {};
        try {
          args = JSON.parse(call.function?.arguments || '{}');
        } catch {
          args = {};
        }

        this.hooks.onToolStart?.({ id: call.id, name, args });
        const started = performance.now();
        const content = await this.registry.execute(name, args, {
          session: this.session,
        });
        const ms = performance.now() - started;

        await this.session.recordTool(call.id, name, truncate(content, 8000));
        this.hooks.onToolEnd?.({
          id: call.id,
          name,
          ms,
          content: truncate(content, 1000),
        });
      }
    }

    return '';
  }
}
