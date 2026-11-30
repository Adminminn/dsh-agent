/**
 * 运行时作用域：把配置、模型客户端、工具注册表、会话、系统提示词
 * 聚合到一处，传给 agent 与工具执行上下文。
 */
export class Scope {
  constructor({ config, llm, registry, session, systemPrompt }) {
    this.config = config;
    this.llm = llm;
    this.registry = registry;
    this.session = session;
    this.systemPrompt = systemPrompt;
  }
}
