/**
 * 大模型客户端：走 OpenAI 兼容的 /chat/completions 接口。
 * DeepSeek 官方、OpenRouter、DashScope 兼容模式都遵循同一协议，
 * 仅 baseUrl / model / apiKey 不同，由 config 注入。
 */
export class LlmClient {
  constructor(config) {
    this.config = config;
  }

  get ready() {
    return Boolean(this.config.apiKey);
  }

  /**
   * 发起一轮对话请求。
   * @param {{messages:object[], tools?:object[], signal?:AbortSignal}} params
   * @returns {Promise<{message:object, finishReason:string}>}
   */
  async chat({ messages, tools, signal }) {
    const { apiKey, baseUrl, model } = this.config;
    if (!apiKey) {
      throw new Error(
        '未配置 API Key：请在 .env 或环境变量中设置 DSH_API_KEY 后再发起对话。',
      );
    }

    const body = {
      model,
      messages,
      temperature: 0.7,
    };
    if (tools && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(
        `模型接口 HTTP ${response.status}: ${text.slice(0, 300)}`,
      );
    }

    const data = await response.json();
    const choice = data.choices && data.choices[0];
    if (!choice || !choice.message) {
      throw new Error('模型返回为空，未解析到 choices[0].message。');
    }
    return {
      message: choice.message,
      finishReason: choice.finish_reason || 'stop',
    };
  }
}
