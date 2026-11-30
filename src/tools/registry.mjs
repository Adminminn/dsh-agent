/**
 * 工具注册表：负责工具的登记、schema 导出与统一调度。
 * 对应 dsh 里的工具执行器：模型返回 tool_calls 后，由这里按名分发、
 * 保留调用顺序，并把异常收敛成错误文本回灌给模型。
 */
export class ToolRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this.tools = new Map();
  }

  /**
   * 注册一个工具。
   * @param {{name:string, description:string, parameters:object, handler:Function}} tool
   */
  register(tool) {
    this.tools.set(tool.name, tool);
  }

  names() {
    return [...this.tools.keys()];
  }

  /** 导出 OpenAI 兼容的 tools schema，供模型做工具选择。 */
  schemas() {
    return [...this.tools.values()].map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
  }

  /**
   * 执行指定工具。
   * @param {string} name
   * @param {object} args
   * @param {object} ctx 运行上下文（session、配置等）
   * @returns {Promise<string>} 工具结果文本
   */
  async execute(name, args, ctx) {
    const tool = this.tools.get(name);
    if (!tool) {
      return JSON.stringify({ error: `未知工具: ${name}` });
    }
    try {
      const result = await tool.handler(args ?? {}, ctx);
      return typeof result === 'string' ? result : JSON.stringify(result);
    } catch (err) {
      return JSON.stringify({
        error: `${name} 执行失败: ${err && err.message ? err.message : String(err)}`,
      });
    }
  }
}
