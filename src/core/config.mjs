/** 从环境变量读取运行配置，默认对齐 DeepSeek 官方接口。 */
export function loadConfig(env = process.env) {
  return {
    apiKey:
      env.DSH_API_KEY || env.OPENAI_API_KEY || env.DEEPSEEK_API_KEY || '',
    baseUrl: (env.DSH_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, ''),
    model: env.DSH_MODEL || 'deepseek-chat',
    maxToolRounds: Number(env.DSH_MAX_TOOL_ROUNDS) || 6,
  };
}
